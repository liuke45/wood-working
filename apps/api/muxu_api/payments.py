from datetime import date, datetime, timedelta, timezone
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update

from muxu_api.models import Order, User

ZONE = timezone(timedelta(hours=8))


class Payment(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    revision: int = Field(strict=True, ge=0)
    kind: Literal["定金", "进度款", "尾款", "退款", "到期日"]
    day: date | None
    amount: int = Field(strict=True, ge=0, le=1000000000000)
    note: str = Field(default="", max_length=300)


def ledger(session, owner, order_id, entry=None, *, voids=None):
    if voids is None:
        q = select(User.finance).where(User.id == owner)
        voids = set((session.scalar(q.with_for_update() if entry else q) or {}).get("voids", []))
    query = select(Order).where(Order.id == order_id, Order.owner_id == owner)
    order = session.scalar(query.with_for_update() if entry else query)
    if not order:
        raise HTTPException(404, "未找到订单")
    total = order.inquiry.quote.total * 100
    cancelled = order.status == "cancelled"
    data = order.ledger or {}
    original_events = (order.ledger or {}).get("events", [])
    version = order.ledger_version
    events = data.get("events", [])
    due = data.get("due")
    now = datetime.now(ZONE)
    today = now.date().isoformat()
    if entry:
        if entry.revision != version:
            raise HTTPException(409, "账本已更新，请重新读取")
        if entry.kind == "到期日":
            if cancelled or entry.amount:
                raise HTTPException(422, "无法设置到期日")
            due = entry.day.isoformat() if entry.day else None
        else:
            if not entry.day or entry.day > now.date() or not entry.amount:
                raise HTTPException(422, "请填写有效的实际日期和正金额")
            if cancelled and entry.kind != "退款":
                raise HTTPException(409, "取消订单仅允许退款")
        events = [*events, entry.model_dump(mode="json") | {"recorded_at": now.isoformat()}]
    events = [e for e in events if f"{order.id}:{e['revision']}" not in voids]
    received = refunded = 0
    for row in sorted(events, key=lambda r: r["day"] or ""):
        if row["kind"] == "退款":
            refunded += row["amount"]
        else:
            received += row["amount"]
        if refunded > received:
            raise HTTPException(409, "退款超过当时实收")
        if received - refunded > total:
            raise HTTPException(409, "收款超过订单金额")
    net = received - refunded
    balance = 0 if cancelled else total - net
    if entry:
        result = session.execute(
            update(Order)
            .where(
                Order.id == order.id,
                Order.owner_id == owner,
                Order.status == order.status,
                Order.ledger_version == version,
            )
            .values(
                ledger=dict(
                    events=[
                        *original_events,
                        entry.model_dump(mode="json") | {"recorded_at": now.isoformat()},
                    ],
                    due=due,
                ),
                ledger_version=version + 1,
            )
        )
        if result.rowcount != 1:
            raise HTTPException(409, "订单已变化，请重新读取")
        session.commit()
        version += 1
    return dict(
        total=total,
        received=received,
        refunded=refunded,
        net=net,
        balance=balance,
        revision=version,
        events=events,
        due=due,
        today=today,
        cancelled=cancelled,
        overdue=bool(balance and due and due < today),
    )
