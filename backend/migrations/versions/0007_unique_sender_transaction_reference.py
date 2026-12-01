"""Prevent duplicate transaction references for one sending VASP."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "0007_unique_sender_transaction_reference"
down_revision = "0006_sqlite_exact_amounts"
branch_labels = None
depends_on = None

INDEX_NAME = "uq_requests_sender_transaction_reference"


def upgrade():
    bind = op.get_bind()
    indexes = {index["name"] for index in inspect(bind).get_indexes("compliance_requests")}
    if INDEX_NAME in indexes:
        return
    duplicate = bind.execute(sa.text(
        "SELECT 1 FROM compliance_requests "
        "GROUP BY sending_vasp_id, transaction_reference HAVING COUNT(*) > 1 LIMIT 1"
    )).first()
    if duplicate:
        raise RuntimeError(
            "Cannot enforce per-sender transaction-reference uniqueness: existing duplicate groups must be reviewed first."
        )
    op.create_index(
        INDEX_NAME,
        "compliance_requests",
        ["sending_vasp_id", "transaction_reference"],
        unique=True,
    )


def downgrade():
    op.drop_index(INDEX_NAME, table_name="compliance_requests")
