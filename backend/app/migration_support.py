"""Database-specific safeguards shared by Alembic's online environment."""
import sqlalchemy as sa


MIGRATION_LOCK_NAMESPACE = 0x4E535452  # ASCII "NSTR"
MIGRATION_LOCK_ID = 1


def acquire_migration_lock(connection) -> None:
    """Serialize PostgreSQL upgrade transactions; SQLite remains unchanged."""
    if connection.dialect.name == "postgresql":
        connection.execute(
            sa.text("SELECT pg_advisory_xact_lock(:namespace, :lock_id)"),
            {"namespace": MIGRATION_LOCK_NAMESPACE, "lock_id": MIGRATION_LOCK_ID},
        )
