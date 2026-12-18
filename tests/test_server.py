"""Unit tests for server/engines.py and FastAPI job queue endpoints."""
from __future__ import annotations

import tempfile
import time
import unittest
from pathlib import Path

from server.engines import engine_registry, execute_dlog_job, runtime_capabilities


class TestServerEngines(unittest.TestCase):
    def test_capabilities_and_registry(self) -> None:
        caps = runtime_capabilities()
        self.assertIn("python_version", caps)
        reg = engine_registry()
        for key in ("trial", "bsgs", "pollard_rho", "pollard_kangaroo", "pohlig_hellman", "index_calculus", "ecdlp_rho", "anomalous_smart", "q_shor_2d", "q_regev_2d"):
            self.assertIn(key, reg)

    def test_execute_jobs_across_engines(self) -> None:
        r1 = execute_dlog_job({"algorithm": "pollard_rho", "p": "805187", "g": "2", "h": "394413", "order": "805186"})
        self.assertEqual(r1["status"], "complete")
        self.assertTrue(r1["verified"])

        r2 = execute_dlog_job({"algorithm": "pohlig_hellman", "p": "9288760545485721301", "g": "2", "h": "758242516421104835"})
        self.assertEqual(r2["status"], "complete")
        self.assertTrue(r2["verified"])

        r3 = execute_dlog_job({
            "algorithm": "anomalous_smart",
            "p": "619",
            "curve": {"a": 182, "b": 553, "px": 2, "py": 118, "qx": 523, "qy": 52, "order": 619},
        })
        self.assertEqual(r3["status"], "complete")
        self.assertEqual(r3["x"], "471")

        r4 = execute_dlog_job({"algorithm": "q_shor_2d", "p": "29", "g": "2", "h": "13", "order": "28", "backend": "python-stdlib"})
        self.assertEqual(r4["status"], "complete")
        self.assertEqual(r4["x"], "18")

    def test_fastapi_guest_trial_flow_if_installed(self) -> None:
        try:
            from chatlogin import PasswordBackend, Principal, Role, hash_password
            from fastapi.testclient import TestClient
            from server.app import CANONICAL_HOST, create_app
        except ImportError:
            self.skipTest("fastapi/chatlogin installed on Recall venv; skipping HTTP TestClient locally")
            return

        backend = PasswordBackend({"op@example.com": (Principal("op", "op@example.com", Role.USER), hash_password("test-pass-123"))})
        with tempfile.TemporaryDirectory() as tmp:
            app = create_app(home=Path(tmp), backend=backend)
            with TestClient(app, base_url=f"https://{CANONICAL_HOST}") as client:
                caps = client.get("/capabilities")
                self.assertEqual(caps.status_code, 200)
                created = client.post("/guest/jobs", json={"algorithm": "bsgs", "p": "805187", "g": "2", "h": "394413"})
                self.assertEqual(created.status_code, 201)
                body = created.json()
                job_id = body["job"]["id"]
                tok = body["guest_token"]
                for _ in range(30):
                    polled = client.get(f"/guest/jobs/{job_id}", headers={"X-Guest-Token": tok}).json()["job"]
                    if polled["status"] in ("complete", "failed", "partial"):
                        break
                    time.sleep(0.05)
                self.assertEqual(polled["status"], "complete")
                self.assertTrue(polled["result"]["verified"])


if __name__ == "__main__":
    unittest.main()
