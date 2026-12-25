"""保留已确认订单明细，旧订单保持空值。"""

import sqlalchemy as sa
from alembic import op

revision = "0006_order_bill"
down_revision = "0005_stock"


def upgrade():
    op.add_column("orders", sa.Column("bill", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("orders", "bill")
