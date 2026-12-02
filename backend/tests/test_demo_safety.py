from pathlib import Path

import pytest
from cryptography.fernet import Fernet
from pydantic import SecretStr, ValidationError

from app.config import Settings
from app.scripts.demo_safety import DEMO_DATABASE_RELATIVE_PATH, validate_demo_marker, validate_demo_target


def test_demo_database_path_is_fixed_and_distinct_from_configured_database(tmp_path):
    project = tmp_path / "project"
    backend = project / "backend"
    backend.mkdir(parents=True)
    target = backend / DEMO_DATABASE_RELATIVE_PATH
    configured = "sqlite:///./travelrule.db"

    assert validate_demo_target(project, backend, target, configured) == target.resolve()
    with pytest.raises(ValueError, match="dedicated isolated"):
        validate_demo_target(project, backend, backend / "travelrule.db", configured)
    with pytest.raises(ValueError, match="Configured application database"):
        validate_demo_target(project, backend, target, "sqlite:///./demo_data/northstar-hackathon/gateway.sqlite3")
    with pytest.raises(ValueError, match="inside this project"):
        validate_demo_target(project, backend, tmp_path / "outside.sqlite3", configured)


def test_existing_demo_database_requires_matching_marker(tmp_path):
    project = tmp_path / "project"
    backend = project / "backend"
    target = backend / DEMO_DATABASE_RELATIVE_PATH
    demo_dir = target.parent
    demo_dir.mkdir(parents=True)
    marker = demo_dir / "demo-marker.json"

    with pytest.raises(ValueError, match="no Northstar demo marker"):
        validate_demo_marker(marker, project, target)

    marker.write_text('{"marker":"unrecognized"}', encoding="utf-8")
    with pytest.raises(ValueError, match="does not match"):
        validate_demo_marker(marker, project, target)


def test_production_configuration_rejects_startup_demo_seeding():
    with pytest.raises(ValidationError, match="DEMO_SEED must be false"):
        Settings(
            app_env="production",
            demo_seed=True,
            jwt_secret="test-only-jwt-signing-secret-at-least-32-bytes",
            encryption_key=Fernet.generate_key().decode(),
        )


def test_demo_provisioning_token_must_be_long_ascii_and_blank_disables_it():
    required = {
        "jwt_secret": "test-only-jwt-signing-secret-at-least-32-bytes",
        "encryption_key": Fernet.generate_key().decode(),
    }
    assert Settings(**required, demo_provisioning_token=SecretStr("")).demo_provisioning_token is None
    assert Settings(**required, demo_provisioning_token=SecretStr("t" * 32)).demo_provisioning_token is not None
    with pytest.raises(ValidationError, match="DEMO_PROVISIONING_TOKEN"):
        Settings(**required, demo_provisioning_token=SecretStr("short"))
    with pytest.raises(ValidationError, match="DEMO_PROVISIONING_TOKEN"):
        Settings(**required, demo_provisioning_token=SecretStr("t" * 257))
    with pytest.raises(ValidationError, match="DEMO_PROVISIONING_TOKEN"):
        Settings(**required, demo_provisioning_token=SecretStr("é" * 32))
