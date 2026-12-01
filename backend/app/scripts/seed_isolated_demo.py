"""Seed the guarded demo DB after the setup script has supplied demo-only config."""

import json
import os
from pathlib import Path
import sys

from app.scripts.demo_safety import DEMO_DATABASE_RELATIVE_PATH, DEMO_MARKER, validate_demo_marker, validate_demo_target


BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DATABASE_PATH = BACKEND_DIR / DEMO_DATABASE_RELATIVE_PATH
MARKER_PATH = DATABASE_PATH.parent / "demo-marker.json"
SECRETS_PATH = DATABASE_PATH.parent / "demo-local-secrets.json"


def main() -> int:
    if os.environ.get("NORTHSTAR_ISOLATED_DEMO") != "1":
        raise RuntimeError("Demo seeding is available only through prepare_demo_environment.")
    if os.environ.get("DEMO_SEED", "true").lower() != "false":
        raise RuntimeError("Startup demo seeding must be disabled for the isolated demo command.")
    configured_path = os.environ.get("NORTHSTAR_CONFIGURED_SQLITE_PATH", "")
    if configured_path and Path(configured_path).resolve() == DATABASE_PATH.resolve():
        raise RuntimeError("The isolated demo database matches the configured application database.")
    target = validate_demo_target(PROJECT_ROOT, BACKEND_DIR, DATABASE_PATH, "sqlite:///./travelrule.db")
    validate_demo_marker(MARKER_PATH, PROJECT_ROOT, target)
    if not SECRETS_PATH.is_file():
        raise RuntimeError("Local demo credentials are missing; run prepare_demo_environment.")
    credentials = json.loads(SECRETS_PATH.read_text(encoding="utf-8"))
    if credentials.get("format") != DEMO_MARKER or Path(credentials.get("database_path", "")).resolve() != target:
        raise RuntimeError("Local demo credentials do not match the isolated database.")

    from fastapi.testclient import TestClient
    from app.main import app
    from app.scripts.seed_demo import seed_demo

    with TestClient(app) as client:
        results = seed_demo(
            client,
            credentials["admin_email"], credentials["admin_password"],
            credentials["alpha_email"], credentials["alpha_password"],
            credentials["beta_email"], credentials["beta_password"],
        )
    print("Verified isolated demo scenarios:")
    for outcome, result in results.items():
        if outcome == "validation_failure":
            print(f"  {outcome}: HTTP {result['http_status']}; persisted={result['persisted']}")
        else:
            print(f"  {outcome}: {result['status']} ({result['request_id']})")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, RuntimeError, OSError, json.JSONDecodeError) as exc:
        print(f"Isolated demo seed stopped safely: {exc}", file=sys.stderr)
        raise SystemExit(1)
