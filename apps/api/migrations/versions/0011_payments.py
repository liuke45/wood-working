"""订单收付账本"""

import sqlalchemy as sa
from alembic import op

revision = "0011_payments"
down_revision = "0010_purchase"


def upgrade():
    op.add_column("orders", sa.Column("ledger", sa.JSON(), nullable=True))
    op.add_column(
        "orders", sa.Column("ledger_version", sa.Integer(), nullable=False, server_default="0")
    )


def downgrade():
    op.drop_column("orders", "ledger_version")
    op.drop_column("orders", "ledger")
