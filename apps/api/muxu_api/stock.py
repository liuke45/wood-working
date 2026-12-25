import re
import unicodedata
from collections import defaultdict
from typing import Literal
from uuid import UUID, uuid4

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from muxu_api.models import Order, StockItem, StockMove


class Remnant(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    length: int = Field(gt=0)
    width: int = Field(gt=0)


class Cut(Remnant):
    name: str = Field(min_length=1, max_length=80)


class Sheet(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_id: UUID
    cuts: list[Cut] = Field(min_length=1, max_length=100)
    defect: Remnant | None = None


class Movement(BaseModel):
    supplier: str = Field(default="", max_length=80)
    batch: str = Field(default="", max_length=64)
    unit_price: int | None = Field(default=None, strict=True, ge=0, le=100000000)
    sheets: list[Sheet] | None = Field(default=None, min_length=1, max_length=100)
    revision: int | None = Field(default=None, ge=0)
    pieces: list[Remnant] | None = Field(default=None, min_length=1, max_length=32)
    rest_length: int | None = Field(default=None, gt=0, le=99999)
    rest_width: int | None = Field(default=None, gt=0, le=99999)
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    action: Literal[
        "save_plan", "reserve_plan", "receive", "reserve", "release", "return", "issue", "split"
    ]
    quantity: int = Field(strict=True, gt=0, le=100000000)
    order_id: UUID | Literal[""] | None = None
    item_id: UUID | None = None
    name: str = Field(default="", max_length=80)
    unit: str = Field(default="", max_length=8)
    kind: Literal["木材", "五金"] = "木材"
    minimum: int = Field(default=0, ge=0, le=100000000)


def held(rows):
    return sum(
        r.quantity if r.action == "reserve" else -r.quantity
        for r in rows
        if r.action in {"reserve", "release", "issue"}
    )


def snapshot(session: Session, owner: UUID):
    result = []
    grouped = defaultdict(list)
    for row in session.scalars(
        select(StockMove)
        .join(StockItem)
        .where(StockItem.owner_id == owner)
        .order_by(StockMove.id.desc())
    ):
        grouped[row.item_id].append(row)
    for item in session.scalars(
        select(StockItem).where(StockItem.owner_id == owner).order_by(StockItem.name)
    ):
        rows = grouped[item.id]
        balance = sum(
            r.quantity if r.action in {"receive", "return"} else -r.quantity
            for r in rows
            if r.action in {"receive", "issue", "return"}
        )
        reserved = held(rows)
        result.append(
            dict(
                id=item.id,
                name=item.name,
                unit=item.unit,
                kind=item.kind,
                minimum=item.minimum,
                balance=balance,
                held=reserved,
                available=balance - reserved,
                entries=[
                    dict(
                        action=r.action,
                        order_id=r.order_id,
                        quantity=r.quantity,
                        purchase=r.purchase,
                        created_at=r.created_at,
                    )
                    for r in rows
                ],
            )
        )
    return result


def record(session: Session, owner: UUID, data: Movement):
    if data.action != "receive" and (data.supplier or data.batch or data.unit_price is not None):
        raise HTTPException(422, "采购信息仅用于入库")
    if data.action in {"save_plan", "reserve_plan"}:
        return process_plan(session, owner, data)
    if data.action == "receive":
        if data.order_id:
            raise HTTPException(422, "采购入库无需关联订单")
    else:
        if not data.order_id:
            raise HTTPException(422, "请选择关联订单")
        order = session.scalar(
            select(Order)
            .where(Order.owner_id == owner, Order.id == data.order_id)
            .with_for_update()
        )
        if not order:
            raise HTTPException(404, "未找到订单")
        if data.action == "issue" and order.status != "in_production":
            raise HTTPException(409, "只可为制作中的订单领料")
        if data.action in {"reserve", "release"} and order.status != "confirmed":
            raise HTTPException(409, "只有已确认且未开工的订单可以调整预留")
    if not data.item_id:
        if data.action != "receive" or not data.name or not data.unit:
            raise HTTPException(422, "请填写材料名称、规格与单位")
        item = StockItem(
            id=uuid4(),
            owner_id=owner,
            name=data.name,
            unit=data.unit,
            kind=data.kind,
            minimum=data.minimum,
        )
        session.add(item)
        session.flush()
    else:
        item = session.scalar(
            select(StockItem)
            .where(StockItem.owner_id == owner, StockItem.id == data.item_id)
            .with_for_update()
        )
        if not item:
            raise HTTPException(404, "未找到材料")
        if data.action == "reserve":
            current = next(r for r in snapshot(session, owner) if r["id"] == item.id)
            if data.quantity > current["available"]:
                raise HTTPException(409, "可用库存不足")
        if data.action in {"return", "split"}:
            rows = session.scalars(
                select(StockMove).where(
                    StockMove.item_id == item.id,
                    StockMove.order_id == data.order_id,
                    StockMove.action.in_(["issue", "return", "split"]),
                )
            )
            remaining = sum(r.quantity if r.action == "issue" else -r.quantity for r in rows)
            if data.quantity > remaining:
                raise HTTPException(409, "退库数量超过该订单尚未退回的领料量")
            if data.action == "split":
                normalized = "".join(unicodedata.normalize("NFKC", item.name).split())
                match = re.fullmatch(
                    r"([^0-9]+)([1-9]\d{0,4})[x×*]([1-9]\d{0,4})[x×*]([1-9]\d{0,3})(?:mm|毫米)",
                    normalized,
                    re.I,
                )
                if not match or item.kind != "木材" or item.unit != "张" or data.quantity != 1:
                    raise HTTPException(422, "请选择一张已领用的标准板材")
                length, width = int(match[2]), int(match[3])
                pieces = data.pieces
                if pieces is None:
                    if not data.rest_length or not data.rest_width:
                        raise HTTPException(422, "请填写余料尺寸")
                    pieces = [Remnant(x=0, y=0, length=data.rest_length, width=data.rest_width)]
                elif data.rest_length is not None or data.rest_width is not None:
                    raise HTTPException(422, "余料尺寸重复提交")
                for i, p in enumerate(pieces):
                    if p.x + p.length > length or p.y + p.width > width:
                        raise HTTPException(422, f"余料 {i + 1} 超出原板")
                    for j, q in enumerate(pieces[:i]):
                        if (
                            p.x < q.x + q.length
                            and q.x < p.x + p.length
                            and p.y < q.y + q.width
                            and q.y < p.y + p.width
                        ):
                            raise HTTPException(422, f"余料 {i + 1} 与 {j + 1} 重叠")
                if sum(p.length * p.width for p in pieces) >= length * width:
                    raise HTTPException(422, "余料总面积应小于原板")
                groups = defaultdict(int)
                for p in pieces:
                    groups[p.length, p.width] += 1
                for (x, y), quantity in groups.items():
                    name = f"{match[1]} {x}×{y}×{match[4]} mm"
                    if len(name) > 80:
                        raise HTTPException(422, "余料规格名称过长")
                    rest = StockItem(
                        id=uuid4(), owner_id=owner, name=name, kind="木材", unit="张", minimum=0
                    )
                    session.add(rest)
                    session.flush()
                    session.add(
                        StockMove(
                            item_id=rest.id,
                            order_id=data.order_id,
                            action="receive",
                            quantity=quantity,
                        )
                    )
        if data.action in {"release", "issue"}:
            rows = session.scalars(
                select(StockMove).where(
                    StockMove.item_id == item.id, StockMove.order_id == data.order_id
                )
            )
            if data.quantity > held(rows):
                raise HTTPException(409, "超过该订单预留量")
    session.add(
        StockMove(
            item_id=item.id,
            order_id=data.order_id or None,
            action=data.action,
            purchase=dict(
                supplier=data.supplier, batch=data.batch or str(uuid4()), unit_price=data.unit_price
            )
            if data.action == "receive"
            else None,
            quantity=data.quantity,
        )
    )
    session.commit()
    return snapshot(session, owner)


def settle(session: Session, order: Order, target: str):
    if target not in {"cancelled", "in_production", "ready"}:
        return
    groups = defaultdict(list)
    for row in session.scalars(
        select(StockMove)
        .join(StockItem)
        .where(StockItem.owner_id == order.owner_id, StockMove.order_id == order.id)
    ):
        groups[row.item_id].append(row)
    for item_id, rows in groups.items():
        if quantity := held(rows):
            session.add(
                StockMove(
                    item_id=item_id,
                    order_id=order.id,
                    quantity=quantity,
                    action="issue" if target == "in_production" else "release",
                )
            )


def process_plan(session, owner, data):
    order = session.scalar(
        select(Order).where(Order.id == data.order_id, Order.owner_id == owner).with_for_update()
    )
    if not order:
        raise HTTPException(404, "未找到订单")
    if order.status != "confirmed" or not order.bill:
        raise HTTPException(409, "仅已确认且有建单清单的订单可操作")
    current = order.cut_plan or {}
    version = current.get("revision", 0)
    if data.revision != version:
        raise HTTPException(409, "方案版本已变化，请刷新订单")
    saving = data.action == "save_plan"
    if not saving and (not current or data.sheets is not None):
        raise HTTPException(409, "请先保存方案")
    sheets = data.sheets if saving else [Sheet.model_validate(row) for row in current["sheets"]]
    if not sheets:
        raise HTTPException(422, "缺少排料明细")
    ids = {sheet.item_id for sheet in sheets}
    items = {
        i.id: i
        for i in session.scalars(
            select(StockItem)
            .where(StockItem.owner_id == owner, StockItem.id.in_(ids))
            .order_by(StockItem.id)
            .with_for_update()
        )
    }
    if len(items) != len(ids):
        raise HTTPException(404, "未找到库存板材")
    needed = {
        f"{name} {i + 1}": (x, y, t) for name, n, x, y, t in order.bill["parts"] for i in range(n)
    }
    counts = defaultdict(int)
    for sheet in sheets:
        item = items[sheet.item_id]
        size = re.fullmatch(
            r"([^0-9]+)([1-9]\d{0,4})[x×*]([1-9]\d{0,4})[x×*]([1-9]\d{0,3})(?:mm|毫米)",
            "".join(unicodedata.normalize("NFKC", item.name).split()),
            re.I,
        )
        if not size or size[1] != order.bill["wood"] or item.unit != "张" or item.kind != "木材":
            raise HTTPException(422, "板材规格不匹配")
        placed = []
        if sheet.defect:
            d = sheet.defect
            if d.x + d.length > int(size[2]) or d.y + d.width > int(size[3]):
                raise HTTPException(422, "缺陷越界")
            placed.append(d)
        for p in sheet.cuts:
            if needed.pop(p.name, None) != (p.length, p.width, int(size[4])):
                raise HTTPException(422, "零件重复或与清单不符")
            if p.x + p.length > int(size[2]) or p.y + p.width > int(size[3]):
                raise HTTPException(422, "零件越界")
            if any(
                p.x < q.x + q.length + 3
                and q.x < p.x + p.length + 3
                and p.y < q.y + q.width + 3
                and q.y < p.y + p.width + 3
                for q in placed
            ):
                raise HTTPException(422, "排料重叠或锯缝不足")
            placed.append(p)
        counts[item.id] += 1
    if saving:
        order.cut_plan = dict(
            revision=version + 1,
            sheets=[sheet.model_dump(mode="json") for sheet in sheets],
            missing=list(needed),
        )
    else:
        for key, n in counts.items():
            rows = list(session.scalars(select(StockMove).where(StockMove.item_id == key)))
            delta = n - held([r for r in rows if r.order_id == order.id])
            available = sum(
                r.quantity if r.action in {"receive", "return"} else -r.quantity
                for r in rows
                if r.action in {"receive", "return", "issue"}
            ) - held(rows)
            if delta > available:
                raise HTTPException(409, "板材不足，本次未预留")
            if delta > 0:
                session.add(
                    StockMove(item_id=key, order_id=order.id, action="reserve", quantity=delta)
                )
    session.commit()
    return snapshot(session, owner)
