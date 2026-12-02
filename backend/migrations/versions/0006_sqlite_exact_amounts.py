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
        bind.execute(_amount_backfill_statement(bind.dialect.name))


def _amount_backfill_statement(dialect_name):
    """Copy legacy amounts without converting PostgreSQL NUMERIC through text/float."""
    legacy_type = sa.Numeric(24, 10)
    exact_type = sa.String(35) if dialect_name == "sqlite" else sa.Numeric(24, 10)
    requests = sa.table(
        "compliance_requests",
        sa.column("amount", legacy_type),
        sa.column("amount_exact", exact_type),
    )
    amount_exact = requests.c.amount_exact
    amount = requests.c.amount

    # SQLite needs a text cast to retain its exact-decimal storage strategy.
    # PostgreSQL casts only to exact NUMERIC, never through floating point/text.
    copied_amount = (
        sa.cast(amount, sa.String(35))
        if dialect_name == "sqlite"
        else sa.cast(amount, sa.Numeric(24, 10))
    )
    zero = "0" if dialect_name == "sqlite" else 0

    # A missing/null/zero exact amount is the legacy migration's unset value.
    # Leave NULL legacy amounts alone, and never replace an already populated
    # non-zero exact amount. Travel Rule request amounts are positive by schema.
    return sa.update(requests).where(
        amount.is_not(None),
        sa.or_(amount_exact.is_(None), amount_exact == sa.literal(zero, type_=exact_type)),
    ).values(amount_exact=copied_amount)


def downgrade():
    raise RuntimeError("Downgrade is blocked because converting exact decimal amounts back can silently lose precision.")
