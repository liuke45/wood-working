"""Initial account-owned workspace records."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None
json_type = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("password_hash", sa.String(length=256), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    for table, entity in [
        ("projects", "project"),
        ("journal_entries", "journal"),
        ("inquiries", "inquiry"),
    ]:
        columns = [
            sa.Column("id", sa.Uuid(), nullable=False),
            sa.Column("owner_id", sa.Uuid(), nullable=False),
        ]
        if entity == "project":
            columns.extend(
                [
                    sa.Column("name", sa.String(240), nullable=False),
                    sa.Column("data", json_type, nullable=False),
                    sa.Column("revision", sa.Integer(), nullable=False, server_default="1"),
                ]
            )
        elif entity == "journal":
            columns.append(sa.Column("body", sa.Text(), nullable=False))
        else:
            columns.extend(
                [
                    sa.Column("project_data", json_type, nullable=False),
                    sa.Column("message", sa.Text(), nullable=False, server_default=""),
                    sa.Column("status", sa.String(24), nullable=False, server_default="received"),
                ]
            )
        columns.append(
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.func.now(),
            )
        )
        if entity in {"project", "journal"}:
            columns.append(
                sa.Column(
                    "updated_at",
                    sa.DateTime(timezone=True),
                    nullable=False,
                    server_default=sa.func.now(),
                )
            )
        columns.extend(
            [
                sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
                sa.PrimaryKeyConstraint("id"),
            ]
        )
        op.create_table(table, *columns)
        op.create_index(f"ix_{table}_owner_id", table, ["owner_id"])
    op.create_table(
        "workshop_progress",
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("steps", json_type, nullable=False),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("owner_id"),
    )


def downgrade() -> None:
    op.drop_table("workshop_progress")
    for table in ("inquiries", "journal_entries", "projects"):
        op.drop_index(f"ix_{table}_owner_id", table_name=table)
        op.drop_table(table)
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
