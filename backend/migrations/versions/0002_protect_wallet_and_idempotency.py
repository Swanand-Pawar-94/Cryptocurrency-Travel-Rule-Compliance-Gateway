"""Protect legacy wallet fields and bind idempotency content."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from app.security import encrypt, decrypt

revision="0002_secure_request_fields"
down_revision="0001_initial"
branch_labels=None
depends_on=None

def upgrade():
    inspector=inspect(op.get_bind())
    columns={c["name"] for c in inspector.get_columns("compliance_requests")}
    if "idempotency_digest" not in columns:
        op.add_column("compliance_requests",sa.Column("idempotency_digest",sa.String(64),nullable=True))
    bind=op.get_bind()
    if "wallet_address" in columns:
        for row in bind.execute(sa.text("SELECT id, wallet_address FROM compliance_requests")):
            try: decrypt(row.wallet_address)
            except Exception:
                bind.execute(sa.text("UPDATE compliance_requests SET wallet_address=:value WHERE id=:id"),{"value":encrypt({"wallet_address":row.wallet_address}),"id":row.id})
    # The first demo release persisted message envelopes as JSON in plaintext.
    if "exchange_messages" in inspect(bind).get_table_names():
        messages=sa.Table("exchange_messages",sa.MetaData(),autoload_with=bind)
        for row in bind.execute(sa.text("SELECT id, payload FROM exchange_messages")):
            payload=row.payload
            if isinstance(payload,str): payload=__import__("json").loads(payload)
            if isinstance(payload,dict) and "envelope" in payload:
                encrypted={"encrypted_envelope":encrypt(payload["envelope"])}
                bind.execute(sa.update(messages).where(messages.c.id==row.id).values(payload=encrypted))
    # Keep message, status, and risk records from outliving their request.
    for table in ("exchange_messages","compliance_status_history","risk_assessments"):
        fks=inspect(bind).get_foreign_keys(table)
        if not any(fk.get("constrained_columns")==["request_id"] and fk.get("referred_table")=="compliance_requests" for fk in fks):
            with op.batch_alter_table(table) as batch:
                batch.create_foreign_key(f"fk_{table}_request_id", "compliance_requests", ["request_id"], ["request_id"], ondelete="CASCADE")

def downgrade():
    # Wallet values cannot safely be restored to plaintext as part of downgrade.
    if "idempotency_digest" in {c["name"] for c in inspect(op.get_bind()).get_columns("compliance_requests")}:
        op.drop_column("compliance_requests","idempotency_digest")
