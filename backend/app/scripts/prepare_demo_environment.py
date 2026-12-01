"""Create or safely reuse Northstar's isolated fictional SQLite demo environment.

Run from ``backend`` with ``python -m app.scripts.prepare_demo_environment``.
This command always targets ``backend/demo_data/northstar-hackathon/gateway.sqlite3``;
it refuses the configured database and never resets or deletes existing data.
"""

import json
import os
import secrets
import subprocess
import sys
from pathlib import Path

from cryptography.fernet import Fernet
from sqlalchemy.engine import make_url

from app.scripts.demo_safety import (
    DEMO_DATABASE_RELATIVE_PATH,
    DEMO_MARKER,
    sqlite_database_path,
    validate_demo_marker,
    validate_demo_target,
)


BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
DATABASE_PATH = BACKEND_DIR / DEMO_DATABASE_RELATIVE_PATH
DEMO_DIR = DATABASE_PATH.parent
MARKER_PATH = DEMO_DIR / "demo-marker.json"
SECRETS_PATH = DEMO_DIR / "demo-local-secrets.json"


def _configured_database_url() -> str:
    """Read only DATABASE_URL without printing or loading any secret values."""
    from dotenv import dotenv_values

    env_file = dotenv_values(BACKEND_DIR / ".env")
    return os.environ.get("DATABASE_URL") or env_file.get("DATABASE_URL") or "sqlite:///./travelrule.db"


def _new_credentials() -> dict[str, str]:
    return {
        "format": DEMO_MARKER,
        "database_path": str(DATABASE_PATH.resolve()),
        "admin_email": "admin.demo@example.com",
        "admin_password": secrets.token_urlsafe(24),
        "alpha_email": "alpha.demo@example.com",
        "alpha_password": secrets.token_urlsafe(24),
        "beta_email": "beta.demo@example.com",
        "beta_password": secrets.token_urlsafe(24),
        "jwt_secret": secrets.token_urlsafe(48),
        "encryption_key": Fernet.generate_key().decode("ascii"),
    }


def _write_new_file(path: Path, payload: dict) -> None:
    # Exclusive create avoids replacing a file that appeared between checks.
    with path.open("x", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")


def _load_or_create_local_files() -> dict[str, str]:
    DEMO_DIR.mkdir(parents=True, exist_ok=True)
    if SECRETS_PATH.exists() and not MARKER_PATH.exists():
        raise RuntimeError("Local demo credentials exist without a matching marker; no file or database was changed.")
    if DATABASE_PATH.exists():
        validate_demo_marker(MARKER_PATH, PROJECT_ROOT, DATABASE_PATH)
        if not SECRETS_PATH.exists():
            raise RuntimeError("The demo database exists but its local credentials are missing; it was left unchanged.")
    elif MARKER_PATH.exists():
        validate_demo_marker(MARKER_PATH, PROJECT_ROOT, DATABASE_PATH)
    else:
        _write_new_file(MARKER_PATH, {
            "marker": DEMO_MARKER,
            "project_root": str(PROJECT_ROOT.resolve()),
            "database_path": str(DATABASE_PATH.resolve()),
        })

    if SECRETS_PATH.exists():
        credentials = json.loads(SECRETS_PATH.read_text(encoding="utf-8"))
        if credentials.get("format") != DEMO_MARKER or Path(credentials.get("database_path", "")).resolve() != DATABASE_PATH.resolve():
            raise RuntimeError("Local demo credentials do not match the isolated database; no database was changed.")
    else:
        credentials = _new_credentials()
        try:
            _write_new_file(SECRETS_PATH, credentials)
        except FileExistsError:
            credentials = json.loads(SECRETS_PATH.read_text(encoding="utf-8"))
            if credentials.get("format") != DEMO_MARKER:
                raise RuntimeError("Concurrent demo setup produced an invalid local credential file.")
    return credentials


def _demo_environment(credentials: dict[str, str]) -> dict[str, str]:
    environment = os.environ.copy()
    environment.update({
        "APP_ENV": "development",
        "DATABASE_URL": "sqlite:///" + DATABASE_PATH.resolve().as_posix(),
        "JWT_SECRET": credentials["jwt_secret"],
        "ENCRYPTION_KEY": credentials["encryption_key"],
        "BOOTSTRAP_ADMIN_EMAIL": credentials["admin_email"],
        "BOOTSTRAP_ADMIN_PASSWORD": credentials["admin_password"],
        "DEMO_SEED": "false",
        "REVIEW_THRESHOLD_AMOUNT": "10000",
        "CORS_ORIGINS": "http://127.0.0.1:5176,http://localhost:5176",
        "NORTHSTAR_ISOLATED_DEMO": "1",
    })
    return environment


def main() -> int:
    configured_url = _configured_database_url()
    target = validate_demo_target(PROJECT_ROOT, BACKEND_DIR, DATABASE_PATH, configured_url)
    if sqlite_database_path(configured_url, BACKEND_DIR) == target:
        raise RuntimeError("Refusing to use the configured application database for demo provisioning.")
    credentials = _load_or_create_local_files()
    environment = _demo_environment(credentials)
    configured_path = sqlite_database_path(configured_url, BACKEND_DIR)
    environment["NORTHSTAR_CONFIGURED_SQLITE_PATH"] = str(configured_path) if configured_path else ""

    # Migrations are applied only to the guarded, separately named demo file.
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND_DIR, env=environment, check=True)
    subprocess.run([sys.executable, "-m", "app.scripts.seed_isolated_demo"], cwd=BACKEND_DIR, env=environment, check=True)
    print("Isolated fictional Alpha/Beta demo environment is ready.")
    print("Database: backend/demo_data/northstar-hackathon/gateway.sqlite3")
    print("Local demo login details are stored in the Git-ignored backend/demo_data/northstar-hackathon/demo-local-secrets.json.")
    print("No configured database, account, or service was modified.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, RuntimeError, subprocess.CalledProcessError, OSError, json.JSONDecodeError) as exc:
        print(f"Demo setup stopped safely: {exc}", file=sys.stderr)
        raise SystemExit(1)
