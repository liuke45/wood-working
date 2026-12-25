"""订单生产记录"""

import sqlalchemy as sa
from alembic import op

revision = "0008_work"
down_revision = "0007_cut_plan"


def upgrade():
    op.add_column("orders", sa.Column("work", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("orders", "work")
