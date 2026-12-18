"""Exact number-theoretic primitives for Discrete Logarithm & Diffie-Hellman algorithms."""
from __future__ import annotations

import math
import random

SMALL_PRIMES: tuple[int, ...] = (
    2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
    73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151,
    157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233,
    239, 241, 251,
)

# Deterministic Miller-Rabin bases covering all 64-bit integers (Jim Sinclair / Pomerance-Selfridge-Wagstaff).
_MR64_BASES: tuple[int, ...] = (2, 325, 9375, 28178, 450775, 9780504, 1795265022)


def is_prime(n: int) -> bool:
    if n < 2:
        return False
    for p in SMALL_PRIMES:
        if n == p:
            return True
        if n % p == 0:
            return False
    d = n - 1
    s = (d & -d).bit_length() - 1
    d >>= s
    bases = _MR64_BASES if n < (1 << 64) else (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)
    for a in bases:
        a_mod = a % n
        if a_mod == 0:
            continue
        x = pow(a_mod, d, n)
        if x == 1 or x == n - 1:
            continue
        for _ in range(s - 1):
            x = (x * x) % n
            if x == n - 1:
                break
        else:
            return False
    return True


def primes_up_to(bound: int) -> list[int]:
    if bound < 2:
        return []
    sieve = bytearray(b"\x01") * (bound + 1)
    sieve[0] = sieve[1] = 0
    for i in range(2, math.isqrt(bound) + 1):
        if sieve[i]:
            sieve[i * i : bound + 1 : i] = b"\x00" * (((bound - i * i) // i) + 1)
    return [i for i, v in enumerate(sieve) if v]


def _brent_rho_factor(n: int, seed: int = 1) -> int:
    if n % 2 == 0:
        return 2
    y = 2
    c = seed % (n - 1) + 1
    m = 128
    g = r = q = 1
    x = ys = 2
    while g == 1:
        x = y
        for _ in range(r):
            y = (y * y + c) % n
        k = 0
        while k < r and g == 1:
            ys = y
            lim = min(m, r - k)
            for _ in range(lim):
                y = (y * y + c) % n
                q = (q * abs(x - y)) % n
            g = math.gcd(q, n)
            k += m
        r <<= 1
    if g == n:
        while True:
            ys = (ys * ys + c) % n
            g = math.gcd(abs(x - ys), n)
            if g > 1:
                break
    return g


def factor_integer(n: int) -> dict[int, int]:
    """Exact prime factorization of positive integer n (optimized up to 64+ bits)."""
    if n <= 0:
        raise ValueError("n must be positive")
    out: dict[int, int] = {}
    for p in SMALL_PRIMES:
        if p * p > n:
            break
        while n % p == 0:
            out[p] = out.get(p, 0) + 1
            n //= p
    stack = [n] if n > 1 else []
    seed = 1
    while stack:
        cur = stack.pop()
        if cur == 1:
            continue
        if is_prime(cur):
            out[cur] = out.get(cur, 0) + 1
            continue
        root = math.isqrt(cur)
        if root * root == cur:
            stack.append(root)
            stack.append(root)
            continue
        d = cur
        while d == cur:
            d = _brent_rho_factor(cur, seed)
            seed += 1
        stack.append(d)
        stack.append(cur // d)
    return dict(sorted(out.items()))


def multiplicative_order(g: int, p: int, group_order_factors: dict[int, int] | None = None) -> int:
    """Exact multiplicative order of g modulo prime p."""
    g %= p
    if g <= 0 or math.gcd(g, p) != 1:
        raise ValueError("Element g must be coprime to p")
    factors = group_order_factors or factor_integer(p - 1)
    order = 1
    for q, e in factors.items():
        order *= q**e
    for q, e in factors.items():
        for _ in range(e):
            if pow(g, order // q, p) == 1:
                order //= q
            else:
                break
    return order


def primitive_root(p: int, factors: dict[int, int] | None = None) -> int:
    if p == 2:
        return 1
    fac = factors or factor_integer(p - 1)
    phi = p - 1
    for g in range(2, p):
        if all(pow(g, phi // q, p) != 1 for q in fac):
            return g
    raise RuntimeError(f"No primitive root found modulo {p}")


def crt_list(remainders: list[int], moduli: list[int]) -> tuple[int, int]:
    """Combine x ≡ r_i (mod m_i) for pairwise coprime moduli -> (x, M)."""
    x = 0
    M = 1
    for r, m in zip(remainders, moduli):
        if M == 1:
            x = r % m
            M = m
            continue
        g = math.gcd(M, m)
        if (r - x) % g != 0:
            raise ValueError("Inconsistent CRT system")
        m_sub = m // g
        inv = pow(M // g, -1, m_sub)
        step = ((r - x) // g * inv) % m_sub
        x += M * step
        M *= m_sub
        x %= M
    return x, M


def solve_linear_congruence(a: int, b: int, m: int) -> list[int]:
    """Return all solutions x in [0, m) to a * x ≡ b (mod m), provided gcd(a, m) <= 4096."""
    a %= m
    b %= m
    g = math.gcd(a, m)
    if b % g != 0:
        return []
    if g > 4096:
        return []
    a1 = a // g
    b1 = b // g
    m1 = m // g
    x0 = (b1 * pow(a1, -1, m1)) % m1
    return [(x0 + k * m1) % m for k in range(g)]


def rational_reconstruct_2d(w: int, p: int) -> tuple[tuple[int, int], tuple[int, int]]:
    """Gauss 2D lattice reduction on L = {(u, v) : u ≡ w * v (mod p)}.

    Returns two short linearly independent vectors (u0, v0), (u1, v1) with
    u_i ≡ w * v_i (mod p) and ||(u0, v0)|| ~ sqrt(p).
    """
    w %= p
    if w == 0:
        return (0, 1), (p, 0)
    u0, v0 = p, 0
    u1, v1 = w, 1
    while True:
        n0 = u0 * u0 + v0 * v0
        n1 = u1 * u1 + v1 * v1
        if n1 < n0:
            u0, v0, u1, v1 = u1, v1, u0, v0
            n0, n1 = n1, n0
        dot = u0 * u1 + v0 * v1
        if n0 == 0:
            break
        q = round(dot / n0)
        if q == 0:
            break
        u1 -= q * u0
        v1 -= q * v0
    return (u0, v0), (u1, v1)


def generate_safe_prime(bits: int, seed: int) -> tuple[int, int, int]:
    """Deterministically generate a safe prime p = 2q + 1 of exact bit length and generator g of F_p*."""
    rng = random.Random(seed)
    low = 1 << (bits - 2)
    high = (1 << (bits - 1)) - 1
    while True:
        q = rng.randrange(low, high) | 1
        if q % 3 == 1:  # then 2q + 1 is divisible by 3 (unless q == 1)
            continue
        p = 2 * q + 1
        if p.bit_length() != bits:
            continue
        if is_prime(q) and is_prime(p):
            g = primitive_root(p, {2: 1, q: 1})
            return p, q, g
