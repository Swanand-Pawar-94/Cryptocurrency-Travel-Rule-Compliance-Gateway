from types import SimpleNamespace

import sqlalchemy as sa
from sqlalchemy import String, create_engine, inspect, text

from app import migration_support


class FakeInspector:
    def __init__(self, exists, column_type=None):
        self.exists = exists
        self.column_type = column_type

    def has_table(self, table_name):
        assert table_name == "alembic_version"
        return self.exists

    def get_columns(self, table_name):
        assert table_name == "alembic_version"
        return [{"name": "version_num", "type": self.column_type}]


class FakePostgresConnection:
    dialect = SimpleNamespace(name="postgresql")

    def __init__(self):
        self.statements = []

    def execute(self, statement):
        self.statements.append(str(statement))


def test_sqlite_preflight_creates_empty_version_table_with_128_character_column():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        migration_support.ensure_alembic_version_table(connection)
        version_column = next(
            column
            for column in inspect(connection).get_columns("alembic_version")
            if column["name"] == "version_num"
        )
        assert version_column["type"].length == 128
        assert connection.execute(text("SELECT COUNT(*) FROM alembic_version")).scalar_one() == 0
    engine.dispose()


def test_sqlite_preflight_preserves_existing_revision_and_accepts_long_ids():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        connection.execute(text(
            "CREATE TABLE alembic_version (version_num VARCHAR(32) NOT NULL PRIMARY KEY)"
        ))
        connection.execute(text(
            "INSERT INTO alembic_version (version_num) VALUES (:revision)"
        ), {"revision": "0006_sqlite_exact_amounts"})
        migration_support.ensure_alembic_version_table(connection)

        assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one() == "0006_sqlite_exact_amounts"
        long_revision = "r" * 128
        connection.execute(text(
            "INSERT INTO alembic_version (version_num) VALUES (:revision)"
        ), {"revision": long_revision})
        assert long_revision in connection.execute(
            text("SELECT version_num FROM alembic_version ORDER BY version_num")
        ).scalars().all()
    engine.dispose()


def test_postgres_preflight_widens_existing_version_column(monkeypatch):
    connection = FakePostgresConnection()
    inspector = FakeInspector(True, String(32))
    monkeypatch.setattr(sa, "inspect", lambda _connection: inspector)

    migration_support.ensure_alembic_version_table(connection)

    assert connection.statements == [
        "ALTER TABLE alembic_version ALTER COLUMN version_num TYPE VARCHAR(128)"
    ]


def test_postgres_preflight_creates_missing_version_table_without_stamping(monkeypatch):
    connection = FakePostgresConnection()
    monkeypatch.setattr(sa, "inspect", lambda _connection: FakeInspector(False))

    migration_support.ensure_alembic_version_table(connection)

    assert len(connection.statements) == 1
    assert "CREATE TABLE IF NOT EXISTS alembic_version" in connection.statements[0]
    assert "version_num VARCHAR(128) NOT NULL" in connection.statements[0]
    assert "PRIMARY KEY (version_num)" in connection.statements[0]
    assert "INSERT" not in connection.statements[0].upper()
    assert "UPDATE" not in connection.statements[0].upper()


def test_postgres_preflight_leaves_sufficient_column_width_unchanged(monkeypatch):
    connection = FakePostgresConnection()
    monkeypatch.setattr(sa, "inspect", lambda _connection: FakeInspector(True, String(256)))

    migration_support.ensure_alembic_version_table(connection)

    assert connection.statements == []
