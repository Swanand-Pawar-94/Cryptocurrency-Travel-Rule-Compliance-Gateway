"""Persist transfer networks and explainable compliance findings."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "0004_network_and_findings"
down_revision = "0003_request_scope_indexes"
branch_labels = None
depends_on = None


def upgrade():
    bind = op.get_bind()
    inspector = inspect(bind)
    if "network" not in {column["name"] for column in inspector.get_columns("compliance_requests")}:
        op.add_column("compliance_requests", sa.Column("network", sa.String(32), nullable=False, server_default="UNSPECIFIED"))

    if "compliance_findings" not in set(inspector.get_table_names()):
        op.create_table(
            "compliance_findings",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("request_id", sa.String(36), sa.ForeignKey("compliance_requests.request_id", ondelete="CASCADE"), nullable=False),
            sa.Column("finding_type", sa.String(48), nullable=False),
            sa.Column("severity", sa.String(16), nullable=False),
            sa.Column("title", sa.String(120), nullable=False),
            sa.Column("description", sa.String(500), nullable=False),
            sa.Column("reason", sa.String(500), nullable=False),
            sa.Column("resolution_state", sa.String(16), nullable=False, server_default="OPEN"),
            sa.Column("resolution_note", sa.String(500), nullable=True),
            sa.Column("resolved_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.CheckConstraint("severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", name="ck_compliance_findings_severity"),
            sa.CheckConstraint("resolution_state IN ('OPEN', 'RESOLVED')", name="ck_compliance_findings_resolution_state"),
        )
    inspector = inspect(bind)
    indexes = {item["name"] for item in inspector.get_indexes("compliance_findings")}
    for name, columns in (
        ("ix_compliance_findings_request_id", ["request_id"]),
        ("ix_compliance_findings_finding_type", ["finding_type"]),
        ("ix_compliance_findings_severity", ["severity"]),
        ("ix_compliance_findings_resolution_state", ["resolution_state"]),
        ("ix_findings_state_severity_created", ["resolution_state", "severity", "created_at"]),
        ("ix_findings_request_state", ["request_id", "resolution_state"]),
    ):
        if name not in indexes:
            op.create_index(name, "compliance_findings", columns)


def downgrade():
    op.drop_table("compliance_findings")
    with op.batch_alter_table("compliance_requests") as batch:
        batch.drop_column("network")
