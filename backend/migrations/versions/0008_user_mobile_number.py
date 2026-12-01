"""Add optional mobile number to user accounts."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "0008_user_mobile_number"
down_revision = "0007_unique_sender_transaction_reference"
branch_labels = None
depends_on = None


def upgrade():
    columns = {column["name"] for column in inspect(op.get_bind()).get_columns("users")}
    if "mobile_number" not in columns:
        op.add_column("users", sa.Column("mobile_number", sa.String(length=16), nullable=True))


def downgrade():
    columns = {column["name"] for column in inspect(op.get_bind()).get_columns("users")}
    if "mobile_number" in columns:
        op.drop_column("users", "mobile_number")
