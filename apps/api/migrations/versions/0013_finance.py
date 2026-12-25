"""资金对账与更正记录"""

import sqlalchemy as sa
from alembic import op

revision = "0013_finance"
down_revision = "0012_outlays"


def upgrade():
    op.add_column("users", sa.Column("finance", sa.JSON(), nullable=True))
    op.add_column(
        "users", sa.Column("finance_version", sa.Integer(), nullable=False, server_default="0")
    )


def downgrade():
    op.drop_column("users", "finance_version")
    op.drop_column("users", "finance")
