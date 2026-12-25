"""建单时从所属咨询的参数生成 v1 零件清单。"""

WOODS = ("白橡木", "黑胡桃木", "北美樱桃木", "白蜡木", "欧洲山毛榉", "欧洲赤松")
KINDS = ("side-table", "bedside", "coffee-table", "plant-stand", "desk", "bookcase")


def freeze(data: dict) -> dict:
    kind = data.get("kind") or KINDS[data["index"]]
    w, d, h, s = (data[k] for k in ("w", "d", "h", "shelves"))
    book = kind == "bookcase"
    desk = kind == "desk"
    frame = 34 if book else 54 if kind == "coffee-table" else 44
    leg = 38 if desk else 32
    parts = [["顶板" if book else "桌面" if desk else "面板", 1, w, d, 24]]
    if not book:
        parts.append(["腿", 4, h - 24, leg, leg])
    parts.extend([["长围板", 2, w - 104, frame, 17], ["短围板", 2, d - 104, frame, 17]])
    if s:
        parts.extend([["层板", s, w - 54, d - 106, 18], ["托枨", 2 * s, d - 104, 28, 20]])
    if book:
        parts.append(["侧板", 2, h - 24, d - 24, 24])
    if desk and s:
        parts.append(["置物板支架", 2, d - 80, 24, 24])
    hardware = {
        3: dict(name="拆装角码", quantity=8, unit="套", cost=144),
        2: dict(name="浮动榫片", quantity=8, unit="枚", cost=16),
    }
    return dict(
        version=1, wood=WOODS[data["species"]], parts=parts, hardware=hardware.get(data["joint"])
    )
