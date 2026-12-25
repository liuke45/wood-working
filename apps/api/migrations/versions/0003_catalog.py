"""Add the public material and workshop tool catalog."""

from collections.abc import Sequence
from uuid import uuid4

import sqlalchemy as sa
from alembic import op

revision: str = "0003_catalog"
down_revision: str | None = "0002_auth_sessions"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

MATERIALS = [
    (
        "white-oak",
        "白橡木",
        "Quercus alba",
        "#dbb883",
        "早材孔明显，径切面常见宽木射线。",
        "餐桌、边几、柜门。表面纹理鲜明，适合开放式涂装。",
        "木质较硬，拧入螺钉前先钻导孔。潮湿时接触普通铁件容易留下黑斑。",
        9800,
    ),
    (
        "black-walnut",
        "黑胡桃木",
        "Juglans nigra",
        "#97684a",
        "心材多为巧克力棕色，边材浅，拼板色差明显。",
        "床头柜、抽屉面板、桌面。深浅相间的板材可用作拼花。",
        "先排板再编号，检查边材位置。遇到交错纹理宜减小刨削量。",
        16800,
    ),
    (
        "cherry",
        "北美樱桃木",
        "Prunus serotina",
        "#d99465",
        "纹理细密，浅红棕色会随光照逐渐加深。",
        "边几、小柜、木盒。适合希望颜色随使用变化的家具。",
        "染色可能不均。用同一批余料试涂，比较干燥后的颜色。",
        10800,
    ),
    (
        "ash",
        "白蜡木",
        "Fraxinus americana",
        "#e5cda5",
        "早晚材对比大，浅色底上有醒目的长纹。",
        "椅背、桌腿、长凳。挑选直纹料时容易看清纤维走向。",
        "检查构件边缘是否有明显斜纹。想要平滑漆面时，先试填孔。",
        8500,
    ),
    (
        "beech",
        "欧洲山毛榉",
        "Fagus sylvatica",
        "#e1b488",
        "俗称榉木，细小散孔，表面常见短细斑点。",
        "木凳、工具柄、弯曲构件。细密纹理适合小圆角。",
        "湿度改变时尺寸变化较明显，宽板连接要预留横纹伸缩空间。",
        6500,
    ),
    (
        "pine",
        "欧洲赤松",
        "Pinus sylvestris",
        "#edc88c",
        "早晚材软硬有别，常见节疤与树脂。",
        "练习件、轻型置物架、收纳盒。软材易留下压痕。",
        "避开榫头附近的松动节疤。夹紧时加垫块，减少局部压痕。",
        3600,
    ),
]
TOOLS = [
    (
        "try-square",
        "角尺",
        "测量与定位",
        "检查基准面和划线是否成直角。",
        "把角尺贴紧基准边，先划一条短线再延长，避免以斜边作为基准。",
        10,
    ),
    (
        "hand-plane",
        "木刨",
        "刨削",
        "顺纹削除薄木屑，校正平面和边缘。",
        "先调小刨削量，沿纹理方向推刨，末端减轻压力以免啃角。",
        20,
    ),
    (
        "hand-saw",
        "木锯",
        "切割",
        "沿划线切断木料或开出榫肩。",
        "锯齿先轻触划线，确认起锯位置后保持锯条垂直。",
        30,
    ),
    (
        "chisel",
        "木凿",
        "凿削",
        "清理卯眼、修整榫肩和边角。",
        "先从边缘向中间分次取料，凿口始终朝向已确认的废料区。",
        40,
    ),
    (
        "mallet",
        "木槌",
        "敲击",
        "配合木凿和榫卯试装，减少对工具的损伤。",
        "轻敲多次并观察缝隙，避免用连续重击替代尺寸检查。",
        50,
    ),
]


def upgrade() -> None:
    op.create_table(
        "materials",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("scientific_name", sa.String(length=160), nullable=False),
        sa.Column("color", sa.String(length=20), nullable=False),
        sa.Column("grain", sa.Text(), nullable=False),
        sa.Column("uses", sa.Text(), nullable=False),
        sa.Column("tips", sa.Text(), nullable=False),
        sa.Column("price_per_m3", sa.Integer(), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_materials_slug", "materials", ["slug"], unique=True)
    op.create_table(
        "workshop_tools",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("practice", sa.Text(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_workshop_tools_slug", "workshop_tools", ["slug"], unique=True)
    materials = sa.table(
        "materials",
        *[
            sa.column(name)
            for name in (
                "id",
                "slug",
                "name",
                "scientific_name",
                "color",
                "grain",
                "uses",
                "tips",
                "price_per_m3",
                "source_url",
            )
        ],
    )
    op.bulk_insert(
        materials,
        [
            dict(
                id=str(uuid4()),
                slug=s,
                name=n,
                scientific_name=sc,
                color=c,
                grain=g,
                uses=u,
                tips=t,
                price_per_m3=p,
                source_url="https://www.wood-database.com/",
            )
            for s, n, sc, c, g, u, t, p in MATERIALS
        ],
    )
    tools = sa.table(
        "workshop_tools",
        *[
            sa.column(name)
            for name in ("id", "slug", "name", "category", "description", "practice", "sort_order")
        ],
    )
    op.bulk_insert(
        tools,
        [
            dict(
                id=str(uuid4()), slug=s, name=n, category=c, description=d, practice=p, sort_order=o
            )
            for s, n, c, d, p, o in TOOLS
        ],
    )


def downgrade() -> None:
    op.drop_index("ix_workshop_tools_slug", table_name="workshop_tools")
    op.drop_table("workshop_tools")
    op.drop_index("ix_materials_slug", table_name="materials")
    op.drop_table("materials")
