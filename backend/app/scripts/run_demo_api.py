"""Run the isolated local demo API on port 8001 without touching configured services."""

import json
import os
from pathlib import Path
import sys

from dotenv import dotenv_values
from sqlalchemy.engine import make_url

from app.scripts.demo_safety import DEMO_DATABASE_RELATIVE_PATH, DEMO_MARKER, sqlite_database_path, validate_demo_marker


BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DATABASE_PATH = BACKEND_DIR / DEMO_DATABASE_RELATIVE_PATH
MARKER_PATH = DATABASE_PATH.parent / "demo-marker.json"
SECRETS_PATH = DATABASE_PATH.parent / "demo-local-secrets.json"


def main() -> int:
    if not DATABASE_PATH.is_file():
        raise RuntimeError("The isolated demo database is missing; run prepare_demo_environment first.")
    validate_demo_marker(MARKER_PATH, PROJECT_ROOT, DATABASE_PATH)
    credentials = json.loads(SECRETS_PATH.read_text(encoding="utf-8"))
    if credentials.get("format") != DEMO_MARKER or Path(credentials.get("database_path", "")).resolve() != DATABASE_PATH.resolve():
        raise RuntimeError("Local demo credentials do not match the isolated database.")

    configured_url = os.environ.get("DATABASE_URL") or dotenv_values(BACKEND_DIR / ".env").get("DATABASE_URL") or "sqlite:///./travelrule.db"
    configured_path = sqlite_database_path(configured_url, BACKEND_DIR)
    if configured_path is not None and configured_path == DATABASE_PATH.resolve():
        raise RuntimeError("The demo database must remain distinct from the configured database.")
    demo_url = "sqlite:///" + DATABASE_PATH.resolve().as_posix()
    if make_url(demo_url).database is None:
        raise RuntimeError("Could not resolve the isolated demo database path.")

    os.environ.update({
        "APP_ENV": "development",
        "DATABASE_URL": demo_url,
        "JWT_SECRET": credentials["jwt_secret"],
        "ENCRYPTION_KEY": credentials["encryption_key"],
        "BOOTSTRAP_ADMIN_EMAIL": credentials["admin_email"],
        "BOOTSTRAP_ADMIN_PASSWORD": credentials["admin_password"],
        "DEMO_SEED": "false",
        "REVIEW_THRESHOLD_AMOUNT": "10000",
        "CORS_ORIGINS": "http://127.0.0.1:5176,http://localhost:5176",
    })

    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8001, reload=False, log_level="info")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (RuntimeError, OSError, json.JSONDecodeError) as exc:
        print(f"Demo API stopped safely: {exc}", file=sys.stderr)
        raise SystemExit(1)
