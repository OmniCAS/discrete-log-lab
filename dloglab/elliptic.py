"""Elliptic-curve Discrete Logarithm (ECDLP), Smart p-adic anomalous attack, and MOV embedding checks."""
from __future__ import annotations

from dataclasses import dataclass
import math
import time
from typing import Any, Optional, Tuple

from .number_theory import multiplicative_order, solve_linear_congruence

Point = Optional[Tuple[int, int]]  # None represents the point at infinity O


@dataclass(frozen=True)
class WeierstrassCurve:
    """Short Weierstrass curve y^2 = x^3 + a*x + b over F_p (p > 3)."""

    p: int
    a: int
    b: int
    order: int | None = None

    def __post_init__(self) -> None:
        disc = (4 * pow(self.a, 3, self.p) + 27 * pow(self.b, 2, self.p)) % self.p
        if disc == 0:
            raise ValueError("Singular elliptic curve (4a^3 + 27b^2 ≡ 0 mod p)")

    def contains(self, pt: Point) -> bool:
        if pt is None:
            return True
        x, y = pt
        return (y * y - (x * x * x + self.a * x + self.b)) % self.p == 0

    def neg(self, pt: Point) -> Point:
        if pt is None:
            return None
        return (pt[0] % self.p, (-pt[1]) % self.p)

    def add(self, p1: Point, p2: Point) -> Point:
        if p1 is None:
            return p2
        if p2 is None:
            return p1
        p = self.p
        x1, y1 = p1
        x2, y2 = p2
        if x1 == x2:
            if (y1 + y2) % p == 0:
                return None
            lam = ((3 * x1 * x1 + self.a) * pow(2 * y1, -1, p)) % p
        else:
            lam = ((y2 - y1) * pow((x2 - x1) % p, -1, p)) % p
        x3 = (lam * lam - x1 - x2) % p
        y3 = (lam * (x1 - x3) - y1) % p
        return (x3, y3)

    def mul(self, k: int, pt: Point) -> Point:
        if pt is None or k == 0:
            return None
        if k < 0:
            pt = self.neg(pt)
            k = -k
        res: Point = None
        addend = pt
        while k > 0:
            if k & 1:
                res = self.add(res, addend)
            addend = self.add(addend, addend)
            k >>= 1
        return res


def ec_bsgs_dlog(curve: WeierstrassCurve, P: Point, Q: Point, *, order: int, max_steps: int = 2_000_000) -> dict[str, Any]:
    """Deterministic Shanks BSGS for Q = [k]P on E(F_p)."""
    t0 = time.perf_counter()
    if not curve.contains(P) or not curve.contains(Q):
        raise ValueError("Points must lie on the curve")
    m = math.isqrt(order) + 1
    if 2 * m > max_steps:
        return {"algorithm": "ec-bsgs", "status": "partial", "x": None, "verified": False, "operations": 0, "wall_seconds": time.perf_counter() - t0}

    table: dict[Point, int] = {}
    cur: Point = None
    ops = 0
    for j in range(m):
        if cur not in table:
            table[cur] = j
        cur = curve.add(cur, P)
        ops += 1

    step = curve.neg(curve.mul(m, P))
    gamma = Q
    for i in range(m + 1):
        ops += 1
        if gamma in table:
            k = (i * m + table[gamma]) % order
            ok = curve.mul(k, P) == Q
            if ok:
                return {
                    "algorithm": "ec-bsgs",
                    "status": "complete",
                    "x": str(k),
                    "verified": True,
                    "operations": ops,
                    "wall_seconds": round(time.perf_counter() - t0, 6),
                    "metadata": {"m": m, "giant_index": i, "baby_index": table[gamma]},
                }
        gamma = curve.add(gamma, step)
    return {"algorithm": "ec-bsgs", "status": "impossible", "x": None, "verified": False, "operations": ops, "wall_seconds": round(time.perf_counter() - t0, 6)}


def ec_pollard_rho_dlog(curve: WeierstrassCurve, P: Point, Q: Point, *, order: int, max_steps: int = 4_000_000, seed: int = 1) -> dict[str, Any]:
    """Pollard rho ECDLP solver for Q = [k]P on E(F_p)."""
    t0 = time.perf_counter()
    if Q is None:
        return {"algorithm": "ecdlp-rho", "status": "complete", "x": "0", "verified": True, "operations": 1, "wall_seconds": round(time.perf_counter() - t0, 6)}
    if Q == P:
        return {"algorithm": "ecdlp-rho", "status": "complete", "x": "1", "verified": True, "operations": 1, "wall_seconds": round(time.perf_counter() - t0, 6)}

    ops = 0
    for attempt in range(20):
        a0 = (seed * 1103515245 + attempt * 12345 + 1) % order
        b0 = (attempt * 2654435761 + seed * 7) % order
        R0 = curve.add(curve.mul(a0, P), curve.mul(b0, Q))

        def step(R: Point, a: int, b: int) -> tuple[Point, int, int]:
            bucket = 0 if R is None else (R[0] % 3)
            if bucket == 0:
                return curve.add(R, Q), a, (b + 1) % order
            if bucket == 1:
                return curve.add(R, R), (2 * a) % order, (2 * b) % order
            return curve.add(R, P), (a + 1) % order, b

        tR, ta, tb = R0, a0, b0
        hR, ha, hb = step(R0, a0, b0)
        ops += 1
        while tR != hR and ops < max_steps:
            tR, ta, tb = step(tR, ta, tb)
            hR, ha, hb = step(*step(hR, ha, hb))
            ops += 3
        if ops >= max_steps:
            break
        lhs = (tb - hb) % order
        rhs = (ha - ta) % order
        if lhs == 0:
            continue
        for cand in solve_linear_congruence(lhs, rhs, order):
            ops += 1
            if curve.mul(cand, P) == Q:
                return {
                    "algorithm": "ecdlp-rho",
                    "status": "complete",
                    "x": str(cand),
                    "verified": True,
                    "operations": ops,
                    "wall_seconds": round(time.perf_counter() - t0, 6),
                    "metadata": {"attempts": attempt + 1},
                }
    return {"algorithm": "ecdlp-rho", "status": "partial", "x": None, "verified": False, "operations": ops, "wall_seconds": round(time.perf_counter() - t0, 6)}


def _proj_add_mod_p2(P1: tuple[int, int, int], P2: tuple[int, int, int], a: int, b: int, p2: int) -> tuple[int, int, int]:
    """Renes-Costello-Batina (2016) complete division-free projective addition on Y^2 Z = X^3 + a X Z^2 + b Z^3 mod p^2."""
    X1, Y1, Z1 = P1
    X2, Y2, Z2 = P2
    b3 = (3 * b) % p2
    t0 = (X1 * Y2 + X2 * Y1) % p2
    t1 = (Y1 * Y2) % p2
    t2 = (X1 * Z2 + X2 * Z1) % p2
    t3 = (Z1 * Z2) % p2
    t4 = (Y1 * Z2 + Y2 * Z1) % p2
    t5 = (X1 * X2) % p2
    u1 = (t1 - a * t2 - b3 * t3) % p2
    u2 = (t1 + a * t2 + b3 * t3) % p2
    u3 = (a * t5 + b3 * t2 - a * a * t3) % p2
    u4 = (3 * t5 + a * t3) % p2
    X3 = (t0 * u1 - t4 * u3) % p2
    Y3 = (u4 * u3 + u2 * u1) % p2
    Z3 = (t4 * u2 + t0 * u4) % p2
    return (X3, Y3, Z3)


def _proj_mul_mod_p2(k: int, pt: tuple[int, int, int], a: int, b: int, p2: int) -> tuple[int, int, int]:
    res = (0, 1, 0)
    addend = pt
    ops = 0
    while k > 0:
        if k & 1:
            res = _proj_add_mod_p2(res, addend, a, b, p2)
            ops += 1
        addend = _proj_add_mod_p2(addend, addend, a, b, p2)
        ops += 1
        k >>= 1
    return res


def _hensel_lift_point(curve: WeierstrassCurve, pt: tuple[int, int]) -> tuple[tuple[int, int, int], int, int]:
    """Lift P = (x0, y0) on E(F_p) to E_tilde(Z/p^2 Z) with same (a, b_tilde) or lifted y."""
    p = curve.p
    p2 = p * p
    x0, y0 = pt
    # Lift y0 -> y1 = y0 + t*p mod p^2 so y1^2 ≡ x0^3 + a*x0 + b (mod p^2) if y0 != 0 mod p
    rhs = (pow(x0, 3, p2) + curve.a * x0 + curve.b) % p2
    deficit = ((rhs - y0 * y0) % p2) // p
    t = (deficit * pow(2 * y0, -1, p)) % p
    y1 = (y0 + t * p) % p2
    return (x0 % p2, y1, 1), curve.a % p2, curve.b % p2


def smart_anomalous_dlog(curve: WeierstrassCurve, P: Point, Q: Point) -> dict[str, Any]:
    """Smart-Satoh-Araki polynomial-time O(log^3 p) p-adic formal-group logarithm on anomalous curves (#E(F_p) == p)."""
    t0 = time.perf_counter()
    p = curve.p
    p2 = p * p
    if Q is None:
        return {"algorithm": "anomalous-smart", "status": "complete", "x": "0", "verified": True, "operations": 1, "wall_seconds": round(time.perf_counter() - t0, 6)}
    if P is None or not curve.contains(P) or not curve.contains(Q):
        raise ValueError("Invalid curve points")
    if curve.mul(p, P) is not None or curve.mul(p, Q) is not None:
        raise ValueError("Curve is not anomalous (#E(F_p) must equal p so [p]P = O on E(F_p))")

    P_lift, a2, b2 = _hensel_lift_point(curve, P)
    Q_lift, _, _ = _hensel_lift_point(curve, Q)

    pP = _proj_mul_mod_p2(p, P_lift, a2, b2, p2)
    pQ = _proj_mul_mod_p2(p, Q_lift, a2, b2, p2)
    ops = 2 * p.bit_length()

    # Formal group parameter at O=(0:1:0) is t = -X/Y mod p^2; for R in ker(mod p), X = u*p mod p^2, Y != 0 mod p
    if pP[0] % p != 0 or pP[1] % p == 0:
        raise RuntimeError("Unexpected projective reduction for [p]P")
    log_P = (-((pP[0] // p) * pow(pP[1] % p, -1, p))) % p
    log_Q = (-((pQ[0] // p) * pow(pQ[1] % p, -1, p))) % p

    if log_P == 0:
        # Rare canonical lift case: shift b -> b + p on Z/p^2 Z so E_tilde is non-canonical!
        b2_alt = (curve.b + p) % p2
        P_alt = (P[0] % p2, (P[1] + (((pow(P[0], 3, p2) + a2 * P[0] + b2_alt - P[1] * P[1]) % p2) // p * pow(2 * P[1], -1, p) % p) * p) % p2, 1)
        Q_alt = (Q[0] % p2, (Q[1] + (((pow(Q[0], 3, p2) + a2 * Q[0] + b2_alt - Q[1] * Q[1]) % p2) // p * pow(2 * Q[1], -1, p) % p) * p) % p2, 1)
        pP = _proj_mul_mod_p2(p, P_alt, a2, b2_alt, p2)
        pQ = _proj_mul_mod_p2(p, Q_alt, a2, b2_alt, p2)
        ops += 2 * p.bit_length()
        log_P = (-((pP[0] // p) * pow(pP[1] % p, -1, p))) % p
        log_Q = (-((pQ[0] // p) * pow(pQ[1] % p, -1, p))) % p

    k = (log_Q * pow(log_P, -1, p)) % p
    ok = curve.mul(k, P) == Q
    return {
        "algorithm": "anomalous-smart",
        "status": "complete" if ok else "impossible",
        "x": str(k) if ok else None,
        "verified": ok,
        "operations": ops,
        "wall_seconds": round(time.perf_counter() - t0, 6),
        "metadata": {
            "p_adic_log_P": str(log_P),
            "p_adic_log_Q": str(log_Q),
            "bits": p.bit_length(),
        },
    }


def mov_embedding_degree(p: int, subgroup_order: int, max_k: int = 64) -> dict[str, Any]:
    """Compute the MOV / Frey-Ruck pairing embedding degree k = ord_{subgroup_order}(p)."""
    if math.gcd(p, subgroup_order) != 1:
        return {"embedding_degree": None, "vulnerable": True, "reason": "anomalous_or_non_coprime"}
    cur = p % subgroup_order
    for k in range(1, max_k + 1):
        if cur == 1:
            return {
                "embedding_degree": k,
                "extension_bits": k * p.bit_length(),
                "vulnerable": k <= 12,
                "reduction_target": f"F_(p^{k})^* ({k * p.bit_length()} bits)",
            }
        cur = (cur * p) % subgroup_order
    return {"embedding_degree": f">{max_k}", "vulnerable": False, "reduction_target": "Pairing reduction infeasible (large k)"}
