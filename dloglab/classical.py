"""Classical Discrete Logarithm algorithms over F_p* (exact & independently verified)."""
from __future__ import annotations

from dataclasses import dataclass, field
import math
import time
from typing import Any

from .number_theory import (
    crt_list,
    factor_integer,
    multiplicative_order,
    primes_up_to,
    rational_reconstruct_2d,
    solve_linear_congruence,
)


@dataclass
class DLogResult:
    algorithm: str
    status: str  # 'complete' | 'partial' | 'impossible'
    x: int | None
    verified: bool
    operations: int
    wall_seconds: float
    modulus: int
    base: int
    target: int
    order: int | None = None
    trace: list[dict[str, Any]] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "algorithm": self.algorithm,
            "status": self.status,
            "x": str(self.x) if self.x is not None else None,
            "verified": self.verified,
            "operations": self.operations,
            "wall_seconds": round(self.wall_seconds, 6),
            "modulus": str(self.modulus),
            "base": str(self.base),
            "target": str(self.target),
            "order": str(self.order) if self.order is not None else None,
            "trace": self.trace,
            "metadata": self.metadata,
        }


def verify_dlog(g: int, h: int, p: int, x: int | None) -> bool:
    if x is None or x < 0:
        return False
    return pow(g % p, x, p) == (h % p)


def trial_dlog(g: int, h: int, p: int, *, order: int | None = None, max_steps: int = 2_000_000) -> DLogResult:
    t0 = time.perf_counter()
    g %= p
    h %= p
    limit = order if order is not None else (p - 1)
    cur = 1
    ops = 0
    for x in range(min(limit, max_steps + 1)):
        ops += 1
        if cur == h:
            return DLogResult("trial", "complete", x, verify_dlog(g, h, p, x), ops, time.perf_counter() - t0, p, g, h, order)
        cur = (cur * g) % p
    status = "impossible" if max_steps >= limit else "partial"
    return DLogResult("trial", status, None, False, ops, time.perf_counter() - t0, p, g, h, order)


def bsgs_dlog(g: int, h: int, p: int, *, order: int | None = None, max_steps: int = 5_000_000) -> DLogResult:
    """Shanks Baby-Step Giant-Step deterministic O(sqrt(order)) algorithm."""
    t0 = time.perf_counter()
    g %= p
    h %= p
    n = order if order is not None else (p - 1)
    m = math.isqrt(n) + 1
    if 2 * m > max_steps:
        return DLogResult("bsgs", "partial", None, False, 0, time.perf_counter() - t0, p, g, h, n, metadata={"baby_steps_needed": m})

    table: dict[int, int] = {}
    cur = 1
    ops = 0
    for j in range(m):
        if cur not in table:
            table[cur] = j
        cur = (cur * g) % p
        ops += 1

    factor = pow(g, (-m) % (p - 1), p)
    gamma = h
    trace: list[dict[str, Any]] = []
    for i in range(m + 1):
        ops += 1
        if i < 6:
            trace.append({"giant_step": i, "gamma": str(gamma), "hit": gamma in table})
        if gamma in table:
            x = (i * m + table[gamma]) % n
            if verify_dlog(g, h, p, x):
                return DLogResult(
                    "bsgs", "complete", x, True, ops, time.perf_counter() - t0, p, g, h, n,
                    trace=trace, metadata={"m": m, "giant_index": i, "baby_index": table[gamma]},
                )
        gamma = (gamma * factor) % p

    return DLogResult("bsgs", "impossible", None, False, ops, time.perf_counter() - t0, p, g, h, n)


def pollard_rho_dlog(
    g: int,
    h: int,
    p: int,
    *,
    order: int | None = None,
    max_steps: int = 10_000_000,
    seed: int = 1,
) -> DLogResult:
    """Pollard rho in F_p* using 3-partition pseudorandom walk with multi-seed retry."""
    t0 = time.perf_counter()
    g %= p
    h %= p
    if h == 1:
        return DLogResult("pollard-rho", "complete", 0, True, 1, time.perf_counter() - t0, p, g, h, order)
    if h == g:
        return DLogResult("pollard-rho", "complete", 1, True, 1, time.perf_counter() - t0, p, g, h, order)

    n = order if order is not None else multiplicative_order(g, p)
    ops = 0
    trace: list[dict[str, Any]] = []

    for attempt in range(24):
        a0 = ((seed * 1315423911 + attempt * 2654435761) % n)
        b0 = ((attempt * 97531 + seed * 17) % n)
        x_val = (pow(g, a0, p) * pow(h, b0, p)) % p

        def step(xv: int, av: int, bv: int) -> tuple[int, int, int]:
            bucket = xv % 3
            if bucket == 0:
                return (xv * h) % p, av, (bv + 1) % n
            if bucket == 1:
                return (xv * xv) % p, (2 * av) % n, (2 * bv) % n
            return (xv * g) % p, (av + 1) % n, bv

        tx, ta, tb = x_val, a0, b0
        hx, ha, hb = step(x_val, a0, b0)
        ops += 1

        while tx != hx and ops < max_steps:
            tx, ta, tb = step(tx, ta, tb)
            hx, ha, hb = step(*step(hx, ha, hb))
            ops += 3

        if ops >= max_steps:
            break

        # tx == hx => g^ta * h^tb ≡ g^ha * h^hb (mod p) => (tb - hb) * x ≡ (ha - ta) (mod n)
        lhs = (tb - hb) % n
        rhs = (ha - ta) % n
        trace.append({"attempt": attempt, "collision_value": str(tx), "gcd": math.gcd(lhs, n)})
        if lhs == 0:
            continue
        for cand in solve_linear_congruence(lhs, rhs, n):
            ops += 1
            if verify_dlog(g, h, p, cand):
                return DLogResult(
                    "pollard-rho", "complete", cand, True, ops, time.perf_counter() - t0, p, g, h, n,
                    trace=trace, metadata={"attempts": attempt + 1},
                )

    return DLogResult("pollard-rho", "partial", None, False, ops, time.perf_counter() - t0, p, g, h, n, trace=trace)


def pollard_kangaroo_dlog(
    g: int,
    h: int,
    p: int,
    *,
    low: int = 0,
    high: int | None = None,
    max_steps: int = 12_000_000,
) -> DLogResult:
    """Pollard Lambda (Kangaroo) method for x in bounded interval [low, high]."""
    t0 = time.perf_counter()
    g %= p
    h %= p
    if high is None:
        high = p - 2
    if high < low:
        raise ValueError("high must be >= low")
    width = high - low
    if width == 0:
        ok = verify_dlog(g, h, p, low)
        return DLogResult("pollard-kangaroo", "complete" if ok else "impossible", low if ok else None, ok, 1, time.perf_counter() - t0, p, g, h)

    # Calibrated Pollard Kangaroo: powers of 2 (jumps[0] = 1 => gcd == 1!) with mean ~ sqrt(W)/3
    mean_jump = max(1, math.isqrt(width) // 3)
    k = 16
    max_p = max(1, (mean_jump * 4).bit_length() - 1)
    jumps = [1 << ((i * max_p) // (k - 1)) for i in range(k)]
    actual_mean = max(1, sum(jumps) // k)
    jump_muls = [pow(g, j, p) for j in jumps]

    n_tame = max(64, 4 * actual_mean + 2 * math.isqrt(width))
    dp_bits = max(0, min(6, (math.isqrt(width) // 256).bit_length() - 1))
    dp_mask = (1 << dp_bits) - 1

    traps: dict[int, int] = {}
    tame_exp = high
    tame_pos = pow(g, tame_exp, p)
    ops = 1
    for _ in range(n_tame):
        if (tame_pos & dp_mask) == 0:
            traps[tame_pos] = tame_exp
        ti = tame_pos & 15
        tame_exp += jumps[ti]
        tame_pos = (tame_pos * jump_muls[ti]) % p
        ops += 1
    traps[tame_pos] = tame_exp
    max_span = tame_exp - low

    for attempt in range(6):
        if ops >= max_steps:
            break
        wild_off = attempt * (mean_jump // 3 + 1)
        wild_pos = (h * pow(g, wild_off, p)) % p
        while wild_off <= max_span and ops < max_steps:
            ops += 1
            if ((wild_pos & dp_mask) == 0 or wild_pos == tame_pos) and wild_pos in traps:
                raw_diff = traps[wild_pos] - wild_off
                for cand in (raw_diff, raw_diff % (p - 1)):
                    if low <= cand <= high and verify_dlog(g, h, p, cand):
                        return DLogResult(
                            "pollard-kangaroo", "complete", cand, True, ops, time.perf_counter() - t0, p, g, h,
                            metadata={"interval": [str(low), str(high)], "width": str(width), "traps": len(traps), "attempts": attempt + 1},
                        )
            wi = wild_pos & 15
            wild_off += jumps[wi]
            wild_pos = (wild_pos * jump_muls[wi]) % p

    return DLogResult("pollard-kangaroo", "partial", None, False, ops, time.perf_counter() - t0, p, g, h, metadata={"interval": [str(low), str(high)]})


def pohlig_hellman_dlog(
    g: int,
    h: int,
    p: int,
    *,
    order_factors: dict[int, int] | None = None,
    max_steps: int = 10_000_000,
) -> DLogResult:
    """Pohlig-Hellman subgroup decomposition + prime-power digit lifting + CRT."""
    t0 = time.perf_counter()
    g %= p
    h %= p
    full_factors = order_factors or factor_integer(p - 1)
    order = multiplicative_order(g, p, full_factors)
    sub_factors = factor_integer(order)

    remainders: list[int] = []
    moduli: list[int] = []
    trace: list[dict[str, Any]] = []
    ops = 0

    for q, e in sub_factors.items():
        qe = q**e
        g_q = pow(g, order // q, p)
        xk = 0
        gamma = 1
        g_sub = pow(g, order // qe, p)
        h_sub = pow(h, order // qe, p)
        for k in range(e):
            if k > 0:
                gamma = (gamma * pow(g_sub, d_prev * (q ** (k - 1)), p)) % p  # noqa: F821
            inv_gamma = pow(gamma, -1, p)
            hk = pow((h_sub * inv_gamma) % p, q ** (e - 1 - k), p)
            if q <= 4096:
                sub_res = bsgs_dlog(g_q, hk, p, order=q, max_steps=max_steps)
            else:
                sub_res = pollard_rho_dlog(g_q, hk, p, order=q, max_steps=max_steps)
            ops += sub_res.operations
            if sub_res.status != "complete" or sub_res.x is None:
                return DLogResult("pohlig-hellman", "partial", None, False, ops, time.perf_counter() - t0, p, g, h, order, trace=trace)
            d_prev = sub_res.x
            xk += d_prev * (q**k)
        remainders.append(xk % qe)
        moduli.append(qe)
        trace.append({"prime": str(q), "exponent": e, "modulus": str(qe), "residue": str(xk % qe)})

    x, mod_all = crt_list(remainders, moduli)
    x %= order
    ok = verify_dlog(g, h, p, x)
    return DLogResult(
        "pohlig-hellman", "complete" if ok else "impossible", x if ok else None, ok, ops,
        time.perf_counter() - t0, p, g, h, order, trace=trace, metadata={"crt_modulus": str(mod_all)},
    )


def _factor_over_base(val: int, fb: list[int]) -> list[int] | None:
    if val <= 0:
        return None
    exps = [0] * len(fb)
    rem = val
    for i, r in enumerate(fb):
        if r * r > rem and rem > fb[-1]:
            break
        while rem % r == 0:
            exps[i] += 1
            rem //= r
        if rem == 1:
            return exps
    return exps if rem == 1 else None


def _solve_linear_system_prime_power(rows: list[tuple[list[int], int]], num_vars: int, q: int, e: int) -> list[int] | None:
    """Solve overdetermined A * L ≡ b (mod q^e) via p-adic Hensel lifting or mod q^e pivot elimination."""
    mod = q**e
    mat = [[c % mod for c in coeffs] + [rhs % mod] for coeffs, rhs in rows]
    pivots: list[int] = [-1] * num_vars
    r_idx = 0
    m = len(mat)
    for col in range(num_vars):
        piv = -1
        for i in range(r_idx, m):
            if mat[i][col] % q != 0:
                piv = i
                break
        if piv == -1:
            return None
        mat[r_idx], mat[piv] = mat[piv], mat[r_idx]
        inv = pow(mat[r_idx][col], -1, mod)
        row_p = mat[r_idx]
        for j in range(col, num_vars + 1):
            row_p[j] = (row_p[j] * inv) % mod
        for i in range(m):
            if i != r_idx and mat[i][col] != 0:
                fac = mat[i][col]
                row_i = mat[i]
                for j in range(col, num_vars + 1):
                    row_i[j] = (row_i[j] - fac * row_p[j]) % mod
        pivots[col] = r_idx
        r_idx += 1
        if r_idx == m and col < num_vars - 1:
            return None
    return [mat[pivots[c]][num_vars] % mod for c in range(num_vars)]


def solve_relations_mod_order(
    rows: list[tuple[list[int], int]],
    num_vars: int,
    order: int,
    order_factors: dict[int, int] | None = None,
) -> list[int] | None:
    fac = order_factors or factor_integer(order)
    per_mod_solutions: list[list[int]] = []
    moduli: list[int] = []
    for q, e in fac.items():
        sol_qe = _solve_linear_system_prime_power(rows, num_vars, q, e)
        if sol_qe is None:
            return None
        per_mod_solutions.append(sol_qe)
        moduli.append(q**e)
    logs: list[int] = []
    for var_idx in range(num_vars):
        rems = [sol[var_idx] for sol in per_mod_solutions]
        val, _ = crt_list(rems, moduli)
        logs.append(val % order)
    return logs


def index_calculus_dlog(
    g: int,
    h: int,
    p: int,
    *,
    order: int | None = None,
    bound: int | None = None,
    max_trials: int = 250_000,
) -> DLogResult:
    """Prime-field Index Calculus with rational reconstruction g^t ≡ ±u/v (mod p) & mod-order linear algebra."""
    t0 = time.perf_counter()
    g %= p
    h %= p
    if p < 5:
        return trial_dlog(g, h, p, order=order)

    full_fac = factor_integer(p - 1)
    ord_g = order or multiplicative_order(g, p, full_fac)
    if ord_g < p - 1:
        # Index calculus works naturally on a generator of F_p*; fall back cleanly if g generates a tiny proper subgroup
        if ord_g <= 65536:
            return bsgs_dlog(g, h, p, order=ord_g)
        from .number_theory import primitive_root
        gen = primitive_root(p, full_fac)
        r1 = index_calculus_dlog(gen, g, p, order=p - 1, bound=bound, max_trials=max_trials)
        r2 = index_calculus_dlog(gen, h, p, order=p - 1, bound=bound, max_trials=max_trials)
        if r1.status == "complete" and r2.status == "complete" and r1.x and r2.x is not None:
            for cand in solve_linear_congruence(r1.x, r2.x, p - 1):
                if verify_dlog(g, h, p, cand % ord_g):
                    return DLogResult(
                        "index-calculus", "complete", cand % ord_g, True, r1.operations + r2.operations,
                        time.perf_counter() - t0, p, g, h, ord_g, metadata=r2.metadata,
                    )
        return DLogResult("index-calculus", "partial", None, False, r1.operations, time.perf_counter() - t0, p, g, h, ord_g)

    # Smoothness bound L_p[1/2, 1/sqrt(2)] clamped for practical finite sizes
    ln_p = math.log(p)
    ln_ln_p = max(1.0, math.log(ln_p))
    if bound is None:
        raw_b = int(math.exp(0.68 * math.sqrt(ln_p * ln_ln_p)))
        bound = max(19, min(4096, raw_b))

    primes_fb = primes_up_to(bound)
    k = len(primes_fb)
    relations: list[tuple[list[int], int]] = []
    col_hits = [0] * k
    active_cols = 0
    half_order = (p - 1) // 2

    ops = 0
    t_exp = 1
    w = g
    next_solve_at = k + 8
    while ops < max_trials:
        ops += 1
        added = False
        direct = _factor_over_base(w, primes_fb)
        if direct is not None:
            relations.append((direct, t_exp % (p - 1)))
            for idx_c, val_c in enumerate(direct):
                if val_c and col_hits[idx_c] == 0:
                    col_hits[idx_c] = 1
                    active_cols += 1
            added = True
        else:
            (u0, v0), _ = rational_reconstruct_2d(w, p)
            if u0 != 0 and v0 != 0:
                sign_shift = half_order if ((u0 < 0) ^ (v0 < 0)) else 0
                eu = _factor_over_base(abs(u0), primes_fb)
                if eu is not None:
                    ev = _factor_over_base(abs(v0), primes_fb)
                    if ev is not None:
                        diff = [a - b for a, b in zip(eu, ev)]
                        if any(diff):
                            relations.append((diff, (t_exp - sign_shift) % (p - 1)))
                            for idx_c, val_c in enumerate(diff):
                                if val_c and col_hits[idx_c] == 0:
                                    col_hits[idx_c] = 1
                                    active_cols += 1
                            added = True

        step = 1 + ((t_exp * 2654435761 + 17) % max(2, min(p - 2, 997)))
        t_exp = (t_exp + step) % (p - 1)
        if t_exp == 0:
            t_exp = 1
        w = pow(g, t_exp, p)

        if added and active_cols == k and len(relations) >= next_solve_at:
            next_solve_at = len(relations) + 8
            fb_logs = solve_relations_mod_order(relations, k, p - 1, full_fac)
            if fb_logs is not None:
                # Verify factor-base logarithms!
                if all(pow(g, fb_logs[idx], p) == primes_fb[idx] % p for idx in range(min(k, 8))):
                    # Individual logarithm phase: h * g^s ≡ ±u/v (mod p)
                    for s in range(1, max(4096, max_trials // 2)):
                        ops += 1
                        ws = (h * pow(g, s, p)) % p
                        ed = _factor_over_base(ws, primes_fb)
                        if ed is not None:
                            x = (sum(c * lg for c, lg in zip(ed, fb_logs)) - s) % (p - 1)
                            if verify_dlog(g, h, p, x):
                                return DLogResult(
                                    "index-calculus", "complete", x, True, ops, time.perf_counter() - t0, p, g, h, p - 1,
                                    metadata={"bound": bound, "factor_base_size": k, "relations": len(relations), "descent_trials": s},
                                )
                        (u0, v0), _ = rational_reconstruct_2d(ws, p)
                        if u0 != 0 and v0 != 0:
                            eu = _factor_over_base(abs(u0), primes_fb)
                            if eu is not None:
                                ev = _factor_over_base(abs(v0), primes_fb)
                                if ev is not None:
                                    sign_shift = half_order if ((u0 < 0) ^ (v0 < 0)) else 0
                                    x = (
                                        sign_shift
                                        + sum((a - b) * lg for a, b, lg in zip(eu, ev, fb_logs))
                                        - s
                                    ) % (p - 1)
                                    if verify_dlog(g, h, p, x):
                                        return DLogResult(
                                            "index-calculus", "complete", x, True, ops, time.perf_counter() - t0, p, g, h, p - 1,
                                            metadata={"bound": bound, "factor_base_size": k, "relations": len(relations), "descent_trials": s},
                                        )
                    break

    return DLogResult(
        "index-calculus", "partial", None, False, ops, time.perf_counter() - t0, p, g, h, p - 1,
        metadata={"bound": bound, "factor_base_size": k, "relations_collected": len(relations)},
    )
