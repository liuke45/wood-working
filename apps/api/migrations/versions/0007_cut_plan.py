"""订单排料方案"""

import sqlalchemy as sa
from alembic import op

revision = "0007_cut_plan"
down_revision = "0006_order_bill"


def upgrade():
    op.add_column("orders", sa.Column("cut_plan", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("orders", "cut_plan")
