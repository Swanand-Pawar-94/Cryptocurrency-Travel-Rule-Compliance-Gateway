from logging.config import fileConfig
from alembic import context
from app.config import settings
from app.db import Base, engine
from app import models
from app.migration_support import acquire_migration_lock, ensure_alembic_version_table
config=context.config
config.set_main_option("sqlalchemy.url",settings.database_url.replace("%","%%"))
if config.config_file_name: fileConfig(config.config_file_name)
target_metadata=Base.metadata

def _run_migrations(connection):
    context.configure(connection=connection,target_metadata=target_metadata,compare_type=True)
    with context.begin_transaction():
        # The lock is transaction-scoped and released with this Alembic run.
        acquire_migration_lock(connection)
        # This runs before Alembic reads or updates its revision row. It also
        # covers direct `alembic upgrade` invocations outside the Docker entrypoint.
        ensure_alembic_version_table(connection)
        context.run_migrations()

def run_migrations_offline():
    context.configure(url=settings.database_url,target_metadata=target_metadata,literal_binds=True,compare_type=True)
    with context.begin_transaction(): context.run_migrations()
def run_migrations_online():
    # Tests and tooling may inject an isolated connection so migrations can be
    # replayed against a temporary database without changing application config.
    supplied_connection = config.attributes.get("connection")
    if supplied_connection is not None:
        _run_migrations(supplied_connection)
    else:
        with engine.connect() as connection:
            _run_migrations(connection)
if context.is_offline_mode(): run_migrations_offline()
else: run_migrations_online()
