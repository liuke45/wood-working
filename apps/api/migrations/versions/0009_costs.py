"""订单核算单价"""

import sqlalchemy as sa
from alembic import op

revision = "0009_costs"
down_revision = "0008_work"


def upgrade():
    op.add_column("orders", sa.Column("costs", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("orders", "costs")
