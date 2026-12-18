"""Same-origin ChatLogin, SQLite job queue, and 5-second guest trial API for Discrete Logarithm Lab."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
import json
import os
from pathlib import Path
import secrets
import shlex
import sqlite3
import threading
import time
from typing import Any
import uuid

from chatlogin import PasswordBackend, Principal, Role, SessionManager, SQLiteSessionStore, hash_password
from chatlogin.fastapi import CookieSettings, FastAPIAuth
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from . import __version__
from .engines import engine_registry, execute_dlog_job, runtime_capabilities

ORIGIN = os.environ.get("DLOG_ORIGIN", "https://dlog.lookeng.cn")
CANONICAL_HOST = ORIGIN.removeprefix("https://").removeprefix("http://").rstrip("/")


def _private_dir(path: Path) -> Path:
    path.mkdir(parents=True, mode=0o700, exist_ok=True)
    path.chmod(0o700)
    return path


def load_existing_backend(profile: Path | None = None, *, chatarch_home: Path | None = None) -> PasswordBackend:
    home = Path(chatarch_home or os.environ.get("CHATARCH_HOME", "~/.chatarch")).expanduser()
    prof = Path(profile or home / "envs/ChatSite/main.env")
    wanted = {"CHATSITE_WEB_ADMIN_EMAIL", "CHATSITE_WEB_ADMIN_PASSWORD_FILE"}
    try:
        values: dict[str, str] = {}
        for line in prof.read_text().splitlines():
            key, sep, raw = line.strip().removeprefix("export ").partition("=")
            if sep and key.strip() in wanted:
                pieces = shlex.split(raw, comments=True, posix=True)
                if len(pieces) != 1:
                    raise ValueError("Invalid reference")
                values[key.strip()] = pieces[0]
        if set(values) != wanted:
            raise ValueError("Missing identity references")
        ref = values["CHATSITE_WEB_ADMIN_PASSWORD_FILE"]
        for k, v in (("CHATARCH_HOME", str(home)), ("HOME", str(Path.home()))):
            ref = ref.replace("${" + k + "}", v).replace("$" + k, v)
        pw_file = Path(ref).expanduser()
        if not pw_file.is_absolute():
            pw_file = prof.parent / pw_file
        if not pw_file.resolve().is_relative_to(home.resolve()):
            raise ValueError("Reference outside ChatArch home")
        pw = pw_file.read_bytes().rstrip(b"\r\n")
        if not pw or any(b in pw for b in (b"\0", b"\r", b"\n")):
            raise ValueError("Invalid credential formatting")
        username = values["CHATSITE_WEB_ADMIN_EMAIL"]
        return PasswordBackend({username: (Principal("dlog-operator", username, Role.USER), hash_password(pw.decode()))})
    except Exception:
        raise RuntimeError("Existing website authentication references are unavailable") from None


class DLogJobStore:
    def __init__(self, runtime_dir: Path):
        self.runtime_dir = _private_dir(runtime_dir)
        self.db_path = self.runtime_dir / "jobs.sqlite3"
        self._lock = threading.Lock()
        self._pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="dlog-worker")
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS jobs (
                    id TEXT PRIMARY KEY,
                    owner TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    payload_json TEXT NOT NULL,
                    result_json TEXT,
                    error TEXT
                )
                """
            )
        self.db_path.chmod(0o600)

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(str(self.db_path), timeout=10.0)

    def close(self) -> None:
        self._pool.shutdown(wait=False)

    def create(self, owner: str, payload: dict[str, Any]) -> dict[str, Any]:
        algo = str(payload.get("algorithm", "pollard_rho")).strip()
        if algo not in engine_registry():
            raise ValueError(f"Unsupported algorithm: {algo}")
        p_raw = str(payload.get("p", "")).strip()
        if not p_raw.isdigit() or len(p_raw) > 300 or int(p_raw) < 3:
            raise ValueError("Modulus p must be a positive integer >= 3 (up to 300 digits)")
        if algo not in ("ecdlp_rho", "ec_bsgs", "anomalous_smart"):
            for key in ("g", "h"):
                v = str(payload.get(key, "")).strip()
                if not v.isdigit() or len(v) > 300:
                    raise ValueError(f"Parameter {key} must be a non-negative integer")

        job_id = uuid.uuid4().hex[:16]
        now = time.time()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO jobs (id, owner, status, created_at, payload_json) VALUES (?, ?, ?, ?, ?)",
                (job_id, owner, "queued", now, json.dumps(payload)),
            )
        self._pool.submit(self._run_job, job_id, payload)
        return self.get(owner, job_id)

    def _run_job(self, job_id: str, payload: dict[str, Any]) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("UPDATE jobs SET status = 'running' WHERE id = ?", (job_id,))
        try:
            res = execute_dlog_job(payload)
            st = "complete" if res.get("status") == "complete" and res.get("verified") else "partial"
            with self._lock, self._connect() as conn:
                conn.execute(
                    "UPDATE jobs SET status = ?, result_json = ? WHERE id = ?",
                    (st, json.dumps(res), job_id),
                )
        except Exception as exc:
            with self._lock, self._connect() as conn:
                conn.execute(
                    "UPDATE jobs SET status = 'failed', error = ? WHERE id = ?",
                    (str(exc)[:400], job_id),
                )

    def get(self, owner: str, job_id: str) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, status, created_at, payload_json, result_json, error FROM jobs WHERE id = ? AND owner = ?",
                (job_id, owner),
            ).fetchone()
        if row is None:
            raise KeyError(job_id)
        return {
            "id": row[0],
            "status": row[1],
            "created_at": row[2],
            "input": json.loads(row[3]),
            "result": json.loads(row[4]) if row[4] else None,
            "error": row[5],
        }

    def list_for(self, owner: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, status, created_at, payload_json, result_json, error FROM jobs WHERE owner = ? ORDER BY created_at DESC LIMIT 25",
                (owner,),
            ).fetchall()
        return [
            {
                "id": r[0],
                "status": r[1],
                "created_at": r[2],
                "input": json.loads(r[3]),
                "result": json.loads(r[4]) if r[4] else None,
                "error": r[5],
            }
            for r in rows
        ]


def create_app(*, home: Path | None = None, sessions_home: Path | None = None, backend: PasswordBackend | None = None) -> FastAPI:
    runtime = Path(home or os.environ.get("DLOG_HOME", "~/.chatarch/dlog")).expanduser()
    sess_dir = Path(sessions_home or (runtime / "sessions")).expanduser()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        actual_backend = backend if backend is not None else load_existing_backend()
        s_dir = _private_dir(sess_dir)
        store = SQLiteSessionStore(s_dir / "sessions.sqlite3", max_sessions=128)
        manager = SessionManager(store, instance="dlog-compute", ttl=8 * 3600)
        auth = FastAPIAuth(
            actual_backend,
            manager,
            origin=ORIGIN,
            prefix="/auth",
            ui=None,
            allow_native=False,
            cookie=CookieSettings(
                name="__Host-dlog_compute_session",
                path="/",
                max_age=8 * 3600,
                secure=True,
                http_only=True,
                same_site="lax",
            ),
        )
        app.state.auth = auth
        app.include_router(auth.router)
        app.state.jobs = DLogJobStore(runtime)
        try:
            yield
        finally:
            app.state.jobs.close()

    app = FastAPI(title="Discrete Logarithm Native API", version=__version__, docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

    @app.middleware("http")
    async def canonical_host(request: Request, call_next):
        if request.headers.getlist("host") not in ([CANONICAL_HOST], [f"{CANONICAL_HOST}:443"]):
            return JSONResponse({"detail": "Invalid Host header"}, status_code=400, headers={"Cache-Control": "no-store"})
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    async def current(request: Request):
        return await request.app.state.auth.current_user(request)

    async def writing(request: Request):
        return await request.app.state.auth.csrf_user(request)

    @app.get("/capabilities")
    def capabilities():
        return {"version": __version__, "capabilities": runtime_capabilities(), "engines": engine_registry()}

    @app.get("/status")
    def status(user=Depends(current)):
        return {
            "authenticated": True,
            "version": __version__,
            "capabilities": runtime_capabilities(),
            "supported_engines": engine_registry(),
        }

    @app.get("/jobs")
    def list_jobs(request: Request, user=Depends(current)):
        return {"jobs": request.app.state.jobs.list_for(user.user_id)}

    @app.post("/jobs", status_code=201)
    async def create_job(request: Request, user=Depends(writing)):
        try:
            payload = await request.json()
            return {"job": request.app.state.jobs.create(user.user_id, payload)}
        except ValueError as err:
            raise HTTPException(422, str(err)) from None

    @app.get("/jobs/{job_id}")
    def get_job(job_id: str, request: Request, user=Depends(current)):
        try:
            return {"job": request.app.state.jobs.get(user.user_id, job_id)}
        except KeyError:
            raise HTTPException(404, "Job not found") from None

    # --- Bounded 5-second anonymous guest trials ---
    GUEST_MAX_SECONDS = 5.0
    GUEST_MAX_OPS = 2_500_000
    GUEST_COOLDOWN = 2.0
    guest_last: dict[str, float] = {}
    guest_tokens: dict[str, tuple[str, str]] = {}

    @app.post("/guest/jobs", status_code=201)
    async def guest_create(request: Request):
        now = time.monotonic()
        ip = request.client.host if request.client else "unknown"
        if now - guest_last.get(ip, 0.0) < GUEST_COOLDOWN:
            raise HTTPException(429, "访客体验冷却中，请稍候 2 秒再试或登录解锁完整算力。")
        try:
            payload = await request.json()
            p_str = str(payload.get("p", "")).strip()
            if not p_str.isdigit() or len(p_str) > 40:
                raise ValueError("访客模式支持不超过 40 位十进制素数模数（完整位数请登录后运行）。")
            clamped = dict(payload)
            clamped["limits"] = {"seconds": GUEST_MAX_SECONDS, "operations": GUEST_MAX_OPS}
            gtok = secrets.token_urlsafe(24)
            guid = "guest:" + secrets.token_hex(8)
            job = request.app.state.jobs.create(guid, clamped)
            guest_last[ip] = now
            guest_tokens[job["id"]] = (guid, gtok)
            if len(guest_tokens) > 256:
                guest_tokens.pop(next(iter(guest_tokens)))
            return {"job": job, "guest_token": gtok, "guest_limits": {"seconds": GUEST_MAX_SECONDS, "operations": GUEST_MAX_OPS}}
        except ValueError as err:
            raise HTTPException(422, str(err)) from None

    @app.get("/guest/jobs/{job_id}")
    def guest_get(job_id: str, request: Request):
        tok = request.headers.get("x-guest-token", "")
        rec = guest_tokens.get(job_id)
        if not rec or not tok or not secrets.compare_digest(rec[1], tok):
            raise HTTPException(401, "Invalid or missing guest token")
        try:
            return {"job": request.app.state.jobs.get(rec[0], job_id)}
        except KeyError:
            raise HTTPException(404, "Job not found") from None

    return app
