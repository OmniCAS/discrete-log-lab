"""Unit tests for Discrete Logarithm & Diffie-Hellman mathematical and quantum engines."""
from __future__ import annotations

import unittest

from dloglab import (
    WeierstrassCurve,
    bsgs_dlog,
    ec_bsgs_dlog,
    ec_pollard_rho_dlog,
    factor_integer,
    generate_safe_prime,
    index_calculus_dlog,
    is_prime,
    mov_embedding_degree,
    multiplicative_order,
    pohlig_hellman_dlog,
    pollard_kangaroo_dlog,
    pollard_rho_dlog,
    primitive_root,
    rational_reconstruct_2d,
    regev_2d_dlog,
    shor_2d_dlog,
    smart_anomalous_dlog,
    trial_dlog,
    verify_dlog,
)


class TestDLogLab(unittest.TestCase):
    def test_number_theory_primitives(self) -> None:
        self.assertTrue(is_prime(104729))
        self.assertFalse(is_prime(104729 * 104743))
        fac = factor_integer(360360)
        self.assertEqual(fac, {2: 3, 3: 2, 5: 1, 7: 1, 11: 1, 13: 1})
        p, q, g = generate_safe_prime(24, 123)
        self.assertEqual(p, 2 * q + 1)
        self.assertEqual(multiplicative_order(g, p), p - 1)
        (u0, v0), (u1, v1) = rational_reconstruct_2d(123456, p)
        self.assertEqual((u0 - 123456 * v0) % p, 0)
        self.assertEqual((u1 - 123456 * v1) % p, 0)

    def test_classical_solvers_agree_and_verify(self) -> None:
        p = 1000003
        g = primitive_root(p)
        x_true = 738491
        h = pow(g, x_true, p)

        for res in (
            trial_dlog(g, h, p, max_steps=1_100_000),
            bsgs_dlog(g, h, p),
            pollard_rho_dlog(g, h, p, seed=5),
            pollard_kangaroo_dlog(g, h, p, low=700_000, high=780_000),
            pohlig_hellman_dlog(g, h, p),
            index_calculus_dlog(g, h, p),
        ):
            self.assertEqual(res.status, "complete", res.algorithm)
            self.assertTrue(res.verified)
            self.assertEqual(res.x, x_true, res.algorithm)
            self.assertTrue(verify_dlog(g, h, p, res.x))

    def test_elliptic_curve_and_smart_anomalous(self) -> None:
        curve = WeierstrassCurve(p=1009, a=2, b=3)
        P = (3, 6)
        ord_p = 1
        cur = P
        while cur is not None:
            cur = curve.add(cur, P)
            ord_p += 1
        target_k = 83 % ord_p
        Q = curve.mul(target_k, P)
        r_bsgs = ec_bsgs_dlog(curve, P, Q, order=ord_p)
        r_rho = ec_pollard_rho_dlog(curve, P, Q, order=ord_p)
        self.assertEqual(int(r_bsgs["x"]), target_k)
        self.assertEqual(int(r_rho["x"]), target_k)

        # Anomalous curve over p = 853 (4*853 = 3412; let's use CM(-11) prime p = 199: 4*199 - 1 = 795 not 11*v^2; v=15 => 11*225+1 = 2476 / 4 = 619 prime!)
        p_anom = 619  # (11 * 15^2 + 1) / 4 = 619!
        c1 = WeierstrassCurve(p=p_anom, a=(-264) % p_anom, b=1694 % p_anom)
        # Twist by non-residue 2 (619 % 8 == 3 => 2 is non-residue!)
        c2 = WeierstrassCurve(p=p_anom, a=(-264 * 4) % p_anom, b=(1694 * 8) % p_anom)
        picked = None
        pt_anom = None
        for c_cand in (c1, c2):
            for x0 in range(1, 80):
                rhs = (pow(x0, 3, p_anom) + c_cand.a * x0 + c_cand.b) % p_anom
                if pow(rhs, (p_anom - 1) // 2, p_anom) == 1:
                    y0 = pow(rhs, (p_anom + 1) // 4, p_anom)
                    if c_cand.mul(p_anom, (x0, y0)) is None:
                        picked = c_cand
                        pt_anom = (x0, y0)
                        break
            if picked is not None:
                break
        self.assertIsNotNone(picked)
        assert picked is not None and pt_anom is not None
        q_anom = picked.mul(471, pt_anom)
        r_smart = smart_anomalous_dlog(picked, pt_anom, q_anom)
        self.assertEqual(r_smart["status"], "complete")
        self.assertEqual(int(r_smart["x"]), 471)

        mov = mov_embedding_degree(1009, 1010 // 2)
        self.assertIn("embedding_degree", mov)

    def test_quantum_2d_shor_and_regev(self) -> None:
        r_shor = shor_2d_dlog(2, 13, 29, shots=8, seed=42)
        self.assertEqual(r_shor["status"], "complete")
        self.assertTrue(r_shor["verified"])
        self.assertEqual(pow(2, int(r_shor["x"]), 29), 13)

        r_regev = regev_2d_dlog(5, 38, 97, samples=6, seed=11)
        self.assertEqual(r_regev["status"], "complete")
        self.assertTrue(r_regev["verified"])
        self.assertEqual(pow(5, int(r_regev["x"]), 97), 38)


if __name__ == "__main__":
    unittest.main()
