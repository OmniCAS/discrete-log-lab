"""Classical, Elliptic-Curve, and Dual-Stack (CuPy GPU + Julia 32T SIMD) 2D-Shor Quantum Engines."""
from __future__ import annotations

import importlib.metadata
import importlib.util
import json
import math
import os
from pathlib import Path
import platform
import shutil
import subprocess
import time
from typing import Any

from dloglab import (
    WeierstrassCurve,
    bsgs_dlog,
    ec_bsgs_dlog,
    ec_pollard_rho_dlog,
    index_calculus_dlog,
    multiplicative_order,
    pohlig_hellman_dlog,
    pollard_kangaroo_dlog,
    pollard_rho_dlog,
    regev_2d_dlog,
    shor_2d_dlog,
    smart_anomalous_dlog,
    trial_dlog,
    verify_dlog,
)
from dloglab.quantum import _recover_x_from_2d_peak

HERE = Path(__file__).resolve().parent
JULIA_SCRIPT = HERE / "julia_dlog_quantum.jl"


def _pkg_version(dist_name: str, mod_name: str) -> str | None:
    try:
        if importlib.util.find_spec(mod_name) is None:
            return None
        return importlib.metadata.version(dist_name)
    except Exception:
        return "installed"


def find_julia_binary() -> str | None:
    for cand in (
        os.environ.get("JULIA_BIN", ""),
        str(Path.home() / ".chatarch/julia/bin/julia"),
        str(Path.home() / ".juliaup/bin/julia"),
        shutil.which("julia") or "",
    ):
        if cand and Path(cand).is_file() and os.access(cand, os.X_OK):
            return cand
    return None


def runtime_capabilities() -> dict[str, Any]:
    cupy_ver = _pkg_version("cupy-cuda12x", "cupy") or _pkg_version("cupy", "cupy")
    numpy_ver = _pkg_version("numpy", "numpy")
    julia_bin = find_julia_binary()
    return {
        "python_version": platform.python_version(),
        "cupy_gpu": cupy_ver is not None,
        "cupy_version": cupy_ver,
        "numpy_cpu": numpy_ver is not None,
        "numpy_version": numpy_ver,
        "julia_simd": julia_bin is not None and JULIA_SCRIPT.is_file(),
        "julia_bin": bool(julia_bin),
        "cpu_threads": os.cpu_count() or 1,
    }


def _next_pow2(val: int, *, minimum: int = 8, maximum: int = 1024) -> int:
    q = 1 << max(3, (max(2, val) - 1).bit_length())
    if q < val:
        q <<= 1
    return max(minimum, min(maximum, q))


def _run_cupy_or_numpy_shor_2d(
    g: int,
    h: int,
    p: int,
    ord_g: int,
    Q: int,
    shots: int,
    seed: int,
    *,
    use_gpu: bool,
) -> dict[str, Any]:
    t0 = time.perf_counter()
    xp = None
    backend_label = "numpy-cpu"
    if use_gpu:
        import cupy as cp  # type: ignore
        xp = cp
        backend_label = "cupy-gpu"
    else:
        import numpy as np  # type: ignore
        xp = np

    import numpy as np  # type: ignore

    # Precompute powers on CPU (Q <= 2048 -> microseconds), then transfer & execute Q x Q 2D-FFT on GPU/SIMD!
    g_pows = np.empty(Q, dtype=np.int64)
    h_pows = np.empty(Q, dtype=np.int64)
    g_pows[0] = 1
    h_pows[0] = 1
    for i in range(1, Q):
        g_pows[i] = (int(g_pows[i - 1]) * g) % p
        h_pows[i] = (int(h_pows[i - 1]) * h) % p

    g_dev = xp.asarray(g_pows)
    h_dev = xp.asarray(h_pows)
    # Outer modular product table (Q, Q): (g^u * h^v) mod p directly on GPU!
    coset_table = (g_dev[:, None] * h_dev[None, :]) % p

    rng = np.random.default_rng(seed)
    recovered_x: int | None = None
    top_peaks: list[dict[str, Any]] = []
    measured_val = 1

    for _ in range(max(1, shots)):
        u0 = int(rng.integers(0, Q))
        v0 = int(rng.integers(0, Q))
        measured_val = int((int(g_pows[u0]) * int(h_pows[v0])) % p)
        mask = (coset_table == measured_val).astype(xp.complex64)
        count = float(xp.sum(mask.real).item())
        state = mask * (1.0 / math.sqrt(max(1.0, count)))
        freq = xp.fft.fft2(state, norm="ortho")
        probs = xp.abs(freq) ** 2

        flat_probs = probs.ravel()
        k_top = min(24, flat_probs.size)
        if use_gpu:
            top_idx = xp.asnumpy(xp.argpartition(flat_probs, -k_top)[-k_top:])
            top_vals = xp.asnumpy(flat_probs[top_idx])
        else:
            top_idx = np.argpartition(flat_probs, -k_top)[-k_top:]
            top_vals = flat_probs[top_idx]

        order_idx = np.argsort(-top_vals)
        if not top_peaks:
            for rank_i in order_idx[:8]:
                idx_flat = int(top_idx[rank_i])
                k1, k2 = divmod(idx_flat, Q)
                top_peaks.append({"k1": k1, "k2": k2, "probability": round(float(top_vals[rank_i]), 6)})

        for rank_i in order_idx:
            idx_flat = int(top_idx[rank_i])
            k1, k2 = divmod(idx_flat, Q)
            cand = _recover_x_from_2d_peak(k1, k2, Q, ord_g, g, h, p)
            if cand is not None:
                recovered_x = cand
                break
        if recovered_x is not None:
            break

    elapsed = time.perf_counter() - t0
    ctrl_qubits = 2 * (Q - 1).bit_length()
    return {
        "algorithm": "q_shor_2d",
        "status": "complete" if recovered_x is not None else "partial",
        "x": str(recovered_x) if recovered_x is not None else None,
        "verified": verify_dlog(g, h, p, recovered_x),
        "operations": int(Q * Q * max(1, int(math.log2(max(2, Q))))),
        "wall_seconds": round(elapsed, 6),
        "metadata": {
            "backend": backend_label,
            "Q": Q,
            "order": ord_g,
            "control_qubits": ctrl_qubits,
            "target_qubits": p.bit_length(),
            "total_qubits": ctrl_qubits + p.bit_length(),
            "state_amplitudes": Q * Q,
            "measured_coset_value": measured_val,
            "top_peaks": top_peaks,
        },
    }


def _run_julia_shor_2d(g: int, h: int, p: int, ord_g: int, Q: int, seed: int) -> dict[str, Any]:
    t0 = time.perf_counter()
    julia_bin = find_julia_binary()
    if not julia_bin or not JULIA_SCRIPT.is_file():
        raise RuntimeError("Julia SIMD runtime is not installed on this host")
    env = os.environ.copy()
    env.setdefault("JULIA_NUM_THREADS", str(min(32, os.cpu_count() or 8)))
    proc = subprocess.run(
        [julia_bin, "--startup-file=no", "-O2", str(JULIA_SCRIPT), str(g), str(h), str(p), str(ord_g), str(Q), str(seed)],
        env=env,
        capture_output=True,
        text=True,
        timeout=15.0,
        check=True,
    )
    payload = json.loads(proc.stdout.strip().splitlines()[-1])
    recovered_x: int | None = None
    top_peaks: list[dict[str, Any]] = []
    for k1, k2, pr in payload.get("peaks", []):
        if len(top_peaks) < 8:
            top_peaks.append({"k1": int(k1), "k2": int(k2), "probability": round(float(pr), 6)})
        if recovered_x is None:
            cand = _recover_x_from_2d_peak(int(k1), int(k2), Q, ord_g, g, h, p)
            if cand is not None:
                recovered_x = cand

    elapsed = time.perf_counter() - t0
    ctrl_qubits = 2 * (Q - 1).bit_length()
    return {
        "algorithm": "q_shor_2d",
        "status": "complete" if recovered_x is not None else "partial",
        "x": str(recovered_x) if recovered_x is not None else None,
        "verified": verify_dlog(g, h, p, recovered_x),
        "operations": int(Q * Q * max(1, int(math.log2(max(2, Q))))),
        "wall_seconds": round(elapsed, 6),
        "metadata": {
            "backend": "julia-simd",
            "julia_threads": payload.get("threads", 1),
            "julia_kernel_seconds": round(float(payload.get("julia_seconds", elapsed)), 6),
            "Q": Q,
            "order": ord_g,
            "control_qubits": ctrl_qubits,
            "target_qubits": p.bit_length(),
            "total_qubits": ctrl_qubits + p.bit_length(),
            "state_amplitudes": Q * Q,
            "measured_coset_value": payload.get("measured_coset"),
            "top_peaks": top_peaks,
        },
    }


def engine_registry() -> dict[str, dict[str, Any]]:
    caps = runtime_capabilities()
    return {
        "pollard_rho": {"label": "Pollard rho (F_p*)", "available": True, "quantum": False},
        "pollard_kangaroo": {"label": "Pollard Kangaroo (Bounded Interval)", "available": True, "quantum": False},
        "bsgs": {"label": "Shanks Baby-Step Giant-Step", "available": True, "quantum": False},
        "pohlig_hellman": {"label": "Pohlig-Hellman Subgroup Decomposition", "available": True, "quantum": False},
        "index_calculus": {"label": "Prime-Field Index Calculus", "available": True, "quantum": False},
        "trial": {"label": "Trial Multiplication", "available": True, "quantum": False},
        "ecdlp_rho": {"label": "Elliptic-Curve Pollard rho (ECDLP)", "available": True, "quantum": False},
        "anomalous_smart": {"label": "Smart p-adic Anomalous Curve Attack", "available": True, "quantum": False},
        "q_shor_2d": {
            "label": "Shor 2D-QFT Hidden Subgroup (GPU / Julia SIMD / CPU)",
            "available": True,
            "quantum": True,
            "backends": {
                "cupy-gpu": caps["cupy_gpu"],
                "julia-simd": caps["julia_simd"],
                "numpy-cpu": caps["numpy_cpu"],
                "python-stdlib": True,
            },
        },
        "q_regev_2d": {"label": "Regev Dual-Phase 2D Lattice Reduction", "available": True, "quantum": True},
    }


def execute_dlog_job(payload: dict[str, Any]) -> dict[str, Any]:
    algo = str(payload.get("algorithm", "pollard_rho")).strip()
    p = int(str(payload["p"]).strip())
    if p < 3:
        raise ValueError("Modulus p must be >= 3")
    params = dict(payload.get("algorithm_params") or {})
    if isinstance(payload.get("curve"), dict):
        params.update(payload["curve"])
    for key in ("backend", "low", "high", "bound", "q_grid", "shots", "a", "b", "px", "py", "qx", "qy", "order"):
        if key in payload and payload[key] is not None and key not in params:
            params[key] = payload[key]
    seed = int(payload.get("seed") or 42)
    max_ops = int((payload.get("limits") or {}).get("operations") or 12_000_000)

    if algo in ("ecdlp_rho", "ec_bsgs", "anomalous_smart"):
        a = int(params.get("a", 2))
        b = int(params.get("b", 3))
        px, py = int(params["px"]), int(params["py"])
        qx, qy = int(params["qx"]), int(params["qy"])
        ord_ec = int(params.get("order") or p)
        curve = WeierstrassCurve(p=p, a=a, b=b, order=ord_ec)
        if algo == "anomalous_smart":
            return smart_anomalous_dlog(curve, (px, py), (qx, qy))
        if algo == "ec_bsgs":
            return ec_bsgs_dlog(curve, (px, py), (qx, qy), order=ord_ec, max_steps=max_ops)
        return ec_pollard_rho_dlog(curve, (px, py), (qx, qy), order=ord_ec, max_steps=max_ops, seed=seed)

    g = int(str(payload["g"]).strip())
    h = int(str(payload["h"]).strip())
    order_raw = payload.get("order")
    order = int(str(order_raw)) if order_raw not in (None, "", 0, "0") else None

    if algo == "trial":
        return trial_dlog(g, h, p, order=order, max_steps=min(max_ops, 2_000_000)).to_dict()
    if algo == "bsgs":
        return bsgs_dlog(g, h, p, order=order, max_steps=min(max_ops, 5_000_000)).to_dict()
    if algo == "pollard_rho":
        return pollard_rho_dlog(g, h, p, order=order, max_steps=max_ops, seed=seed).to_dict()
    if algo == "pollard_kangaroo":
        low = int(params.get("low", 0))
        high = int(params["high"]) if params.get("high") not in (None, "") else (p - 2)
        return pollard_kangaroo_dlog(g, h, p, low=low, high=high, max_steps=max_ops).to_dict()
    if algo == "pohlig_hellman":
        return pohlig_hellman_dlog(g, h, p, max_steps=max_ops).to_dict()
    if algo == "index_calculus":
        bound = int(params["bound"]) if params.get("bound") else None
        return index_calculus_dlog(g, h, p, order=order, bound=bound, max_trials=min(max_ops, 300_000)).to_dict()
    if algo == "q_shor_2d":
        if p > 65537:
            raise ValueError("2D-Shor full statevector simulation requires modulus p <= 65537 (Q x Q grid up to 2048^2)")
        ord_g = order or multiplicative_order(g, p)
        backend = str(params.get("backend", "auto"))
        shots = min(max(int(params.get("shots", 6)), 1), 16)
        caps = runtime_capabilities()
        max_q = 2048 if backend in ("auto", "cupy-gpu", "julia-simd", "numpy-cpu") else 256
        Q = int(params["q_grid"]) if params.get("q_grid") else _next_pow2(ord_g, minimum=8, maximum=max_q)
        Q = 1 << max(3, min(11, (Q - 1).bit_length()))
        if backend == "cupy-gpu" or (backend == "auto" and caps["cupy_gpu"]):
            return _run_cupy_or_numpy_shor_2d(g, h, p, ord_g, Q, shots, seed, use_gpu=True)
        if backend == "julia-simd" or (backend == "auto" and caps["julia_simd"]):
            return _run_julia_shor_2d(g, h, p, ord_g, min(Q, 1024), seed)
        if backend == "numpy-cpu" or (backend == "auto" and caps["numpy_cpu"]):
            return _run_cupy_or_numpy_shor_2d(g, h, p, ord_g, min(Q, 1024), shots, seed, use_gpu=False)
        return shor_2d_dlog(g, h, p, order=ord_g, q_grid=min(Q, 256), shots=shots, seed=seed)
    if algo == "q_regev_2d":
        return regev_2d_dlog(g, h, p, order=order, samples=int(params.get("samples", 6)), seed=seed)

    raise ValueError(f"Unsupported discrete logarithm algorithm: {algo}")
