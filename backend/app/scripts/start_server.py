"""Upgrade the configured database, verify its schema, then start Uvicorn."""
import os
import subprocess
import sys


def initialize_migration_metadata() -> None:
    from app.db import engine
    from app.migration_support import initialize_alembic_version_table

    initialize_alembic_version_table(engine)


def run_migrations() -> int:
    try:
        initialize_migration_metadata()
    except Exception:
        print(
            "ERROR: Alembic version-table initialization failed; refusing to start Uvicorn.",
            file=sys.stderr,
        )
        return 1

    command = [sys.executable, "-m", "alembic", "upgrade", "head"]
    try:
        return subprocess.run(command, check=False).returncode
    except OSError:
        print("ERROR: Could not execute Alembic; refusing to start Uvicorn.", file=sys.stderr)
        return 1


def verify_schema() -> None:
    # Import all model declarations before comparing metadata with the database.
    from sqlalchemy import inspect
    from app.db import Base, engine
    from app import models  # noqa: F401

    expected = set(Base.metadata.tables)
    present = set(inspect(engine).get_table_names())
    missing = sorted(expected - present)
    if missing:
        raise RuntimeError("Required tables missing after migration: " + ", ".join(missing))


def main(*, migrate=None, schema_check=None, replace_process=None) -> None:
    migrate = migrate or run_migrations
    schema_check = schema_check or verify_schema
    replace_process = replace_process or os.execv

    migration_status = migrate()
    if migration_status != 0:
        print(
            f"ERROR: Alembic upgrade head failed (exit {migration_status}); refusing to start Uvicorn.",
            file=sys.stderr,
        )
        raise SystemExit(migration_status if migration_status > 0 else 1)

    try:
        schema_check()
    except Exception:
        print(
            "ERROR: Database schema verification failed after migration; refusing to start Uvicorn.",
            file=sys.stderr,
        )
        raise

    port = os.environ.get("PORT", "10000")
    try:
        port_number = int(port)
    except ValueError:
        print("ERROR: PORT must be an integer; refusing to start Uvicorn.", file=sys.stderr)
        raise SystemExit(1)
    if not 1 <= port_number <= 65535:
        print("ERROR: PORT is outside the valid TCP range; refusing to start Uvicorn.", file=sys.stderr)
        raise SystemExit(1)

    command = [
        sys.executable,
        "-m",
        "uvicorn",
        "app.main:app",
        "--host",
        "0.0.0.0",
        "--port",
        str(port_number),
    ]
    replace_process(sys.executable, command)


if __name__ == "__main__":
    main()
