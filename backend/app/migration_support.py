"""Database migration safeguards shared by startup and Alembic."""
import sqlalchemy as sa
from sqlalchemy import Column, MetaData, PrimaryKeyConstraint, String, Table


MIGRATION_LOCK_NAMESPACE = 0x4E535452  # ASCII "NSTR"
MIGRATION_LOCK_ID = 1
ALEMBIC_VERSION_TABLE = "alembic_version"
ALEMBIC_VERSION_COLUMN = "version_num"
ALEMBIC_VERSION_LENGTH = 128


def ensure_alembic_version_table(connection) -> None:
    """Ensure Alembic can store long revision IDs without changing history.

    The table is created empty when it does not exist. Existing revision rows
    are never stamped, deleted, or rewritten by this initialization.
    """
    inspector = sa.inspect(connection)
    dialect_name = connection.dialect.name

    if not inspector.has_table(ALEMBIC_VERSION_TABLE):
        if dialect_name == "postgresql":
            connection.execute(sa.text(
                "CREATE TABLE IF NOT EXISTS alembic_version ("
                f"version_num VARCHAR({ALEMBIC_VERSION_LENGTH}) NOT NULL, "
                "CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num))"
            ))
        else:
            version_table = Table(
                ALEMBIC_VERSION_TABLE,
                MetaData(),
                Column(ALEMBIC_VERSION_COLUMN, String(ALEMBIC_VERSION_LENGTH), nullable=False),
                PrimaryKeyConstraint(
                    ALEMBIC_VERSION_COLUMN,
                    name=f"{ALEMBIC_VERSION_TABLE}_pkc",
                ),
            )
            version_table.create(connection, checkfirst=True)
        return

    columns = {
        column["name"]: column
        for column in inspector.get_columns(ALEMBIC_VERSION_TABLE)
    }
    version_column = columns.get(ALEMBIC_VERSION_COLUMN)
    if version_column is None:
        raise RuntimeError("Existing alembic_version table has no version_num column")

    column_type = version_column["type"]
    if not isinstance(column_type, String):
        raise RuntimeError("Existing alembic_version.version_num column is not a string type")

    current_length = column_type.length
    if (
        dialect_name == "postgresql"
        and current_length is not None
        and current_length < ALEMBIC_VERSION_LENGTH
    ):
        connection.execute(sa.text(
            "ALTER TABLE alembic_version "
            f"ALTER COLUMN version_num TYPE VARCHAR({ALEMBIC_VERSION_LENGTH})"
        ))


def initialize_alembic_version_table(engine) -> None:
    """Run the version-table preflight in a serialized transaction."""
    with engine.begin() as connection:
        acquire_migration_lock(connection)
        ensure_alembic_version_table(connection)


def acquire_migration_lock(connection) -> None:
    """Serialize PostgreSQL upgrade transactions; SQLite remains unchanged."""
    if connection.dialect.name == "postgresql":
        connection.execute(
            sa.text("SELECT pg_advisory_xact_lock(:namespace, :lock_id)"),
            {"namespace": MIGRATION_LOCK_NAMESPACE, "lock_id": MIGRATION_LOCK_ID},
        )
