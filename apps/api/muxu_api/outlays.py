from datetime import date, datetime
from typing import Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from muxu_api.models import Outlay, StockItem, StockMove
from muxu_api.payments import ZONE


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: UUID
    day: date
    category: Literal["采购付款", "房租", "水电", "设备维护", "物流", "其他"]
    amount: int = Field(strict=True, gt=0, le=2000000000)
    move_id: int | None = Field(default=None, strict=True, gt=0)
    note: str = Field(default="", max_length=300)


def book(session, owner, data=None, *, raw=False):
    from muxu_api.finance import snapshot
    from muxu_api.models import User

    if data:
        session.scalar(select(User.id).where(User.id == owner).with_for_update())
    today = datetime.now(ZONE).date()
    purchases = (
        select(StockMove, StockItem)
        .join(StockItem)
        .where(
            StockItem.owner_id == owner, StockMove.action == "receive", StockMove.order_id.is_(None)
        )
    )
    rows = select(Outlay).where(Outlay.owner_id == owner)
    if data:
        if data.day > today or (data.category == "采购付款") != (data.move_id is not None):
            raise HTTPException(422, "请核对付款日期和采购批次")
        if data.move_id:
            move = session.scalar(purchases.where(StockMove.id == data.move_id).with_for_update())
            if not move:
                raise HTTPException(404, "未找到采购流水")
            price = (move.purchase or {}).get("unit_price")
            if price is None:
                raise HTTPException(409, "缺少进价或超过未付金额")
        session.add(Outlay(owner_id=owner, **data.model_dump()))
        try:
            session.flush()
            snapshot(session, owner)
            session.commit()
        except IntegrityError as exc:
            session.rollback()
            raise HTTPException(409, "请刷新核对重复流水") from exc
    history = list(session.scalars(rows.order_by(Outlay.day.desc(), Outlay.id)))
    if not raw:
        view = snapshot(session, owner)
        return dict(
            today=today,
            batches=view["batches"],
            history=[
                dict(
                    id=r["id"],
                    day=r["day"],
                    amount=-r["amount"],
                    category=r["kind"],
                    note=r["note"],
                    move_id=int(r["batch"]) if r["batch"] else None,
                )
                for r in view["rows"]
                if not r["void"] and (r["batch"] or ":" not in r["id"])
            ],
        )
    totals = {}
    for r in history:
        totals[r.move_id] = totals.get(r.move_id, 0) + r.amount
    batches = []
    for move, item in session.execute(purchases.order_by(StockMove.id.desc())):
        info = move.purchase or {}
        price = info.get("unit_price")
        batches.append(
            dict(
                id=move.id,
                name=item.name,
                batch=info.get("batch"),
                supplier=info.get("supplier") or "未填供应商",
                total=None if price is None else price * move.quantity,
                paid=totals.get(move.id, 0),
            )
        )
    return dict(
        batches=batches,
        today=today,
        history=[
            dict(
                id=r.id,
                day=r.day,
                amount=r.amount,
                category=r.category,
                note=r.note,
                move_id=r.move_id,
            )
            for r in history
        ],
    )
