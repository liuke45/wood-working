"""采购批次与单价"""

import sqlalchemy as sa
from alembic import op

revision = "0010_purchase"
down_revision = "0009_costs"


def upgrade():
    op.add_column("stock_moves", sa.Column("purchase", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("stock_moves", "purchase")
