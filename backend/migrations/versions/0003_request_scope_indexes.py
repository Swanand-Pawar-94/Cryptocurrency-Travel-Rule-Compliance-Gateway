"""Add indexes for sender/receiver scoped request queries."""
from alembic import op
from sqlalchemy import inspect

revision = "0003_request_scope_indexes"
down_revision = "0002_secure_request_fields"
branch_labels = None
depends_on = None

INDEXES = {
    "ix_requests_sender_status_created": ("compliance_requests", ["sending_vasp_id", "status", "created_at"]),
    "ix_requests_receiver_status_created": ("compliance_requests", ["receiving_vasp_id", "status", "created_at"]),
    "ix_status_history_request_created": ("compliance_status_history", ["request_id", "created_at"]),
}


def upgrade():
    inspector = inspect(op.get_bind())
    for name, (table, columns) in INDEXES.items():
        if name not in {item["name"] for item in inspector.get_indexes(table)}:
            op.create_index(name, table, columns)


def downgrade():
    inspector = inspect(op.get_bind())
    for name, (table, _columns) in reversed(list(INDEXES.items())):
        if name in {item["name"] for item in inspector.get_indexes(table)}:
            op.drop_index(name, table_name=table)
