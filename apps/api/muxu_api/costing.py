from typing import Annotated
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select

from muxu_api.models import Order, StockItem, StockMove

Money = Annotated[int, Field(strict=True, ge=0, le=100000000)]


class Rates(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: int = Field(ge=0)
    prices: dict[UUID, Money]
    hourly: Money
    finishing: Money
    shipping: Money
    extra: Money
    credit: Money
    manual_minutes: int = Field(strict=True, ge=0, le=1000000)


def report(session, owner, order_id, rates=None, *, monthly=False):
    order = (
        order_id
        if monthly
        else session.scalar(
            select(Order).where(Order.owner_id == owner, Order.id == order_id).with_for_update()
        )
    )
    if not order:
        raise HTTPException(404, "订单不存在")
    lines = {}
    for item, move in session.execute(
        select(StockItem, StockMove)
        .join(StockMove)
        .where(
            StockItem.owner_id == owner,
            StockMove.order_id == order.id,
            StockMove.action.in_(["issue", "return", "split"]),
        )
        .order_by(StockItem.id)
    ):
        row = lines.setdefault(
            str(item.id),
            dict(
                id=str(item.id), name=item.name, unit=item.unit, issue=0, **{"return": 0}, split=0
            ),
        )
        row[move.action] += move.quantity
    # 以每次领料之前的累计采购均价为参考，后续补货不追溯调价。
    if lines:
        history = session.scalars(
            select(StockMove)
            .join(StockItem)
            .where(StockItem.owner_id == owner, StockMove.item_id.in_([UUID(k) for k in lines]))
            .order_by(StockMove.id)
        )
        totals = {}
        for move in history:
            key = str(move.item_id)
            stats = totals.setdefault(key, [0, 0, 0, 0, False])
            if move.action == "receive":
                price = (move.purchase or {}).get("unit_price")
                if price is None:
                    stats[4] = True
                else:
                    stats[0] += move.quantity * price
                    stats[1] += move.quantity
            elif move.action == "issue" and move.order_id == order.id:
                if stats[4] or not stats[1]:
                    lines[key]["manual"] = True
                else:
                    stats[2] += ((stats[0] * 2 + stats[1]) // (2 * stats[1])) * move.quantity
                    stats[3] += move.quantity
        for key, row in lines.items():
            _, _, amount, count, _ = totals[key]
            row["suggested"] = (
                (amount * 2 + count) // (2 * count) if count and not row.get("manual") else None
            )
    for row in lines.values():
        row["net"] = row["issue"] - row["return"]
    saved = order.costs or {"revision": 0, "prices": {}}
    if rates:
        if rates.revision != saved["revision"]:
            raise HTTPException(409, "核算已更新，请重新读取")
        saved = rates.model_dump(mode="json")
        if set(saved["prices"]) != set(lines):
            raise HTTPException(409, "材料明细变化，请重新读取")
        saved["revision"] += 1
    entries = (order.work or {}).get("entries", [])
    minutes = sum(e["minutes"] for e in entries)
    q = order.inquiry.quote
    revenue = getattr(order, "total", getattr(q, "total", None))
    budget = (
        sum(
            getattr(q, k)
            for k in (
                "material_cost",
                "hardware_cost",
                "labor_cost",
                "finishing_cost",
                "shipping_cost",
            )
        )
        * 100
        if q
        else None
    )
    result = dict(
        lines=list(lines.values()),
        rates=saved,
        minutes=minutes,
        redos=sum(e["action"] == "redo" for e in entries),
        budget=budget,
        revenue=None if revenue is None or order.status == "cancelled" else revenue * 100,
        summary=None,
    )
    if saved["revision"] and set(saved["prices"]) == set(lines):
        materials = sum(row["net"] * saved["prices"][key] for key, row in lines.items())
        labor = ((minutes + saved["manual_minutes"]) * saved["hourly"] + 30) // 60
        if saved["credit"] > sum(row["split"] * saved["prices"][key] for key, row in lines.items()):
            raise HTTPException(422, "余料抵扣不能超过已裁切原板成本")
        total = (
            materials
            + labor
            + saved["shipping"]
            + saved["finishing"]
            + saved["extra"]
            - saved["credit"]
        )
        result["summary"] = dict(
            materials=materials,
            labor=labor,
            total=total,
            profit=None if result["revenue"] is None else result["revenue"] - total,
            variance=None if budget is None else total - budget,
        )
    if rates:
        order.costs = saved
        session.commit()
    return result


def month_report(session, owner, month):
    from datetime import UTC, timedelta, timezone

    from sqlalchemy.orm import selectinload

    zone = timezone(timedelta(hours=8))
    result = dict(
        orders=0, revenue=0, costed=0, profit=0, minutes=0, reworked=0, materials=0, usage={}
    )
    orders = session.scalars(
        select(Order)
        .where(Order.owner_id == owner, Order.status == "completed")
        .options(selectinload(Order.events))
    )
    for order in orders:
        if not order.events:
            continue
        dt = order.events[-1].created_at
        if not dt.tzinfo:
            dt = dt.replace(tzinfo=UTC)
        if dt.astimezone(zone).strftime("%Y-%m") != month:
            continue
        data = report(session, owner, order, monthly=True)
        result["orders"] += 1
        result["revenue"] += data["revenue"] or 0
        result["minutes"] += data["minutes"] + data["rates"].get("manual_minutes", 0)
        result["reworked"] += int(data["redos"] > 0)
        for row in data["lines"]:
            unit = row["unit"]
            result["usage"][unit] = result["usage"].get(unit, 0) + row["net"]
        if data["summary"] and data["summary"]["profit"] is not None:
            result["costed"] += 1
            result["profit"] += data["summary"]["profit"]
            result["materials"] += data["summary"]["materials"] - data["rates"]["credit"]
    return result
