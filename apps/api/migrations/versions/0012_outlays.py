"""采购实付与经营支出"""

import sqlalchemy as sa
from alembic import op

revision = "0012_outlays"
down_revision = "0011_payments"


def upgrade():
    op.create_table(
        "outlays",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "owner_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("move_id", sa.Integer(), sa.ForeignKey("stock_moves.id")),
        sa.Column("category", sa.String(24), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("note", sa.String(300), nullable=False),
    )
    op.create_index("ix_outlays_owner_id", "outlays", ["owner_id"])


def downgrade():
    op.drop_table("outlays")
