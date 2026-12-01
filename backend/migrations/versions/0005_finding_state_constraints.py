"""Constrain allowed compliance finding severities and resolution states."""
from alembic import op
from sqlalchemy import inspect

revision = "0005_finding_state_constraints"
down_revision = "0004_network_and_findings"
branch_labels = None
depends_on = None

CONSTRAINTS = {
    "ck_compliance_findings_severity": "severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')",
    "ck_compliance_findings_resolution_state": "resolution_state IN ('OPEN', 'RESOLVED')",
}


def upgrade():
    bind = op.get_bind()
    existing = {item["name"] for item in inspect(bind).get_check_constraints("compliance_findings")}
    missing = {name: expression for name, expression in CONSTRAINTS.items() if name not in existing}
    if not missing:
        return
    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("compliance_findings", recreate="always") as batch:
            for name, expression in missing.items():
                batch.create_check_constraint(name, expression)
    else:
        for name, expression in missing.items():
            op.create_check_constraint(name, "compliance_findings", expression)


def downgrade():
    bind = op.get_bind()
    existing = {item["name"] for item in inspect(bind).get_check_constraints("compliance_findings")}
    present = [name for name in CONSTRAINTS if name in existing]
    if not present:
        return
    if bind.dialect.name == "sqlite":
        with op.batch_alter_table("compliance_findings", recreate="always") as batch:
            for name in present:
                batch.drop_constraint(name, type_="check")
    else:
        for name in present:
            op.drop_constraint(name, "compliance_findings", type_="check")
