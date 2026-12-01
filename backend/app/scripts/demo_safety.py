"""Filesystem and database guards for the isolated local demo database."""

from pathlib import Path

from sqlalchemy.engine import make_url


DEMO_DATABASE_RELATIVE_PATH = Path("demo_data") / "northstar-hackathon" / "gateway.sqlite3"
DEMO_MARKER = "NORTHSTAR_LOCAL_HACKATHON_DEMO_V1"


def sqlite_database_path(database_url: str, base_dir: Path) -> Path | None:
    parsed = make_url(database_url)
    if not parsed.drivername.startswith("sqlite") or parsed.database in {None, ":memory:"}:
        return None
    path = Path(parsed.database)
    return (path if path.is_absolute() else base_dir / path).resolve()


def validate_demo_target(project_root: Path, backend_dir: Path, target: Path, configured_database_url: str) -> Path:
    """Allow one known demo file and refuse the configured DB or any other path."""
    project_root = project_root.resolve()
    backend_dir = backend_dir.resolve()
    expected = (backend_dir / DEMO_DATABASE_RELATIVE_PATH).resolve()
    resolved_target = target.resolve()
    try:
        resolved_target.relative_to(project_root)
    except ValueError as exc:
        raise ValueError("Demo database must remain inside this project directory.") from exc
    if resolved_target != expected:
        raise ValueError("Demo setup only supports the dedicated isolated demo SQLite file.")
    configured_path = sqlite_database_path(configured_database_url, backend_dir)
    if configured_path is not None and configured_path == resolved_target:
        raise ValueError("Configured application database cannot be used as the demo database.")
    return resolved_target


def validate_demo_marker(marker_path: Path, project_root: Path, database_path: Path) -> None:
    """Refuse to adopt a pre-existing database without our matching marker."""
    if not marker_path.is_file():
        raise ValueError("An existing demo database has no Northstar demo marker; it was left unchanged.")
    import json

    try:
        marker = json.loads(marker_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("Demo marker is unreadable; the existing database was left unchanged.") from exc
    if (
        marker.get("marker") != DEMO_MARKER
        or Path(marker.get("project_root", "")).resolve() != project_root.resolve()
        or Path(marker.get("database_path", "")).resolve() != database_path.resolve()
    ):
        raise ValueError("Demo marker does not match this isolated database; it was left unchanged.")
