from types import SimpleNamespace
from pathlib import Path

import pytest

from app.scripts import start_server


def test_docker_image_defaults_to_production_and_uses_migration_startup():
    dockerfile=Path(__file__).resolve().parents[1]/"Dockerfile"
    source=dockerfile.read_text(encoding="utf-8")
    assert "APP_ENV=production" in source
    assert 'CMD ["python", "-m", "app.scripts.start_server"]' in source


def test_startup_runs_alembic_upgrade_head_command(monkeypatch):
    calls=[]
    monkeypatch.setattr(start_server,"initialize_migration_metadata",lambda: calls.append("initialize"))
    monkeypatch.setattr(
        start_server.subprocess,
        "run",
        lambda command,check: calls.append((command,check)) or SimpleNamespace(returncode=0),
    )

    assert start_server.run_migrations()==0
    assert calls==[
        "initialize",
        ([start_server.sys.executable,"-m","alembic","upgrade","head"],False),
    ]


def test_startup_does_not_run_alembic_if_version_table_initialization_fails(monkeypatch,capsys):
    commands=[]
    monkeypatch.setattr(
        start_server,
        "initialize_migration_metadata",
        lambda: (_ for _ in ()).throw(RuntimeError("database error")),
    )
    monkeypatch.setattr(start_server.subprocess,"run",lambda *args,**kwargs: commands.append(args))

    assert start_server.run_migrations()==1
    assert commands==[]
    assert "version-table initialization failed" in capsys.readouterr().err


def test_startup_does_not_check_schema_or_launch_uvicorn_when_migration_fails(capsys):
    schema_checks=[]
    process_replacements=[]
    with pytest.raises(SystemExit) as stopped:
        start_server.main(
            migrate=lambda: 1,
            schema_check=lambda: schema_checks.append(True),
            replace_process=lambda *args: process_replacements.append(args),
        )

    assert stopped.value.code==1
    assert schema_checks==[]
    assert process_replacements==[]
    assert "refusing to start Uvicorn" in capsys.readouterr().err


def test_startup_verifies_schema_before_execing_uvicorn_with_render_port(monkeypatch):
    events=[]
    monkeypatch.setenv("PORT","18081")
    start_server.main(
        migrate=lambda: events.append("migrate") or 0,
        schema_check=lambda: events.append("schema"),
        replace_process=lambda executable,args: events.append(("exec",executable,args)),
    )

    assert events[0:2]==["migrate","schema"]
    executable,args=events[2][1:]
    assert executable==start_server.sys.executable
    assert args==[
        start_server.sys.executable,"-m","uvicorn","app.main:app",
        "--host","0.0.0.0","--port","18081",
    ]


def test_startup_refuses_to_launch_when_migration_did_not_create_required_tables():
    process_replacements=[]
    def schema_check():
        raise RuntimeError("Required tables missing after migration: roles")

    with pytest.raises(RuntimeError,match="roles"):
        start_server.main(
            migrate=lambda: 0,
            schema_check=schema_check,
            replace_process=lambda *args: process_replacements.append(args),
        )

    assert process_replacements==[]
