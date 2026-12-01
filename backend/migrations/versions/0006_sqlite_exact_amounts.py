"""Store SQLite exchange amounts as exact decimal text.

PostgreSQL continues to use NUMERIC(24, 10). SQLite's NUMERIC affinity can
silently coerce large decimals to binary floating point, so local SQLite
databases use a text column through the ExactDecimal SQLAlchemy type.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "0006_sqlite_exact_amounts"
down_revision = "0005_finding_state_constraints"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    columns = {column["name"]: column for column in inspect(bind).get_columns("compliance_requests")}
    if "amount_exact" not in columns:
        exact_type = sa.String(length=35) if bind.dialect.name == "sqlite" else sa.Numeric(24, 10)
        op.add_column("compliance_requests", sa.Column("amount_exact", exact_type, nullable=False, server_default="0"))
    if "amount" in columns:
        bind.execute(sa.text("UPDATE compliance_requests SET amount_exact = CAST(amount AS TEXT) WHERE amount_exact = '0'"))


def downgrade():
    raise RuntimeError("Downgrade is blocked because converting exact decimal amounts back can silently lose precision.")
