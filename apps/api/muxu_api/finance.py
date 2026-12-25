from datetime import date, datetime
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update

from muxu_api import outlays, payments
from muxu_api.models import Order, User

DEFAULT = "默认账户"


class Change(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    revision: int = Field(strict=True, ge=0)
    action: Literal["账户", "归属", "应付日", "退款", "冲销"]
    target: str = Field(default="", max_length=100)
    account: str = Field(default=DEFAULT, min_length=1, max_length=40)
    amount: int = Field(default=0, strict=True, ge=-2000000000, le=2000000000)
    day: date | None = None
    note: str = Field(default="", max_length=200)


def snapshot(session, owner, change=None, month=None):
    query = select(User).where(User.id == owner).execution_options(populate_existing=True)
    user = session.scalar(query.with_for_update() if change else query)
    version = user.finance_version
    state = user.finance or {}
    history = state.get("history", [])
    if change:
        if change.revision != version:
            raise HTTPException(409, "对账记录已更新，请刷新")
        history = [
            *history,
            change.model_dump(mode="json") | {"at": datetime.now(payments.ZONE).isoformat()},
        ]
    opening = {DEFAULT: 0}
    assigned = {}
    dates = {}
    reversed_ids = set()
    rows = {}
    due = []
    book = outlays.book(session, owner, raw=True)
    today = book["today"]
    batches = {str(b["id"]): b for b in book["batches"]}
    for r in book["history"]:
        rows[str(r["id"])] = dict(
            day=r["day"].isoformat(),
            amount=-r["amount"],
            kind=r["category"],
            batch=str(r["move_id"] or ""),
            note=r["note"],
        )
    orders = list(session.scalars(select(Order).where(Order.owner_id == owner)))
    for order in orders:
        for e in (order.ledger or {}).get("events", []):
            if e["amount"]:
                rows[f"{order.id}:{e['revision']}"] = dict(
                    day=e["day"],
                    amount=e["amount"] * (-1 if e["kind"] == "退款" else 1),
                    kind=e["kind"],
                    batch="",
                    note=e.get("note", ""),
                )
    for h in history:
        action, key, name, amount, day = (
            h[k] for k in ("action", "target", "account", "amount", "day")
        )
        if action == "账户":
            opening[name] = amount
        elif action == "应付日":
            if key not in batches:
                raise HTTPException(404, "采购不存在")
            dates[key] = day
        elif action == "退款":
            if (
                key not in batches
                or name not in opening
                or not day
                or day > today.isoformat()
                or amount <= 0
            ):
                raise HTTPException(422, "请核对退款日期、账户和金额")
            ref = "refund:" + str(h["revision"])
            rows[ref] = dict(day=day, kind="供应商退款", amount=amount, batch=key, note=h["note"])
            assigned[ref] = name
        elif action == "归属":
            if key not in rows or name not in opening:
                raise HTTPException(404, "流水或账户不存在")
            assigned[key] = name
        else:
            if key not in rows or key in reversed_ids or not h["note"]:
                raise HTTPException(409, "请核对流水和冲销原因")
            reversed_ids.add(key)
    balances = opening.copy()
    start = opening.copy()
    end = opening.copy()
    refunds = 0
    paid = {}
    for key, r in sorted(
        rows.items(), key=lambda pair: (pair[1]["day"], pair[1]["kind"] == "供应商退款")
    ):
        name = assigned.get(key, DEFAULT)
        r.update(account=name, id=key, void=key in reversed_ids)
        if r["void"]:
            continue
        amount = r["amount"]
        balances[name] += amount
        if month:
            if r["day"][:7] < month:
                start[name] += amount
            if r["day"][:7] <= month:
                end[name] += amount
            if r["day"][:7] == month and r["kind"] == "供应商退款":
                refunds += amount
        k = r["batch"]
        if k:
            paid[k] = paid.get(k, 0) - amount
            if not 0 <= paid[k] <= batches[k]["total"]:
                raise HTTPException(409, "更正后采购实付越界，请核对退款和付款日期")

    def remind(label, amount, day):
        if amount > 0 and day:
            due.append(
                dict(
                    label=label, amount=amount, day=day, days=(date.fromisoformat(day) - today).days
                )
            )

    for k, b in batches.items():
        b.update(due=dates.get(k), paid=paid.get(k, 0))
        if b["total"] is not None:
            remind("应付 " + b["supplier"] + " #" + k, b["total"] - b["paid"], b["due"])
    for order in orders:
        data = payments.ledger(session, owner, order.id, voids=reversed_ids)
        remind("应收 " + str(order.id), data["balance"], data["due"])
    if change:
        result = session.execute(
            update(User)
            .where(User.id == owner, User.finance_version == version)
            .values(
                finance={"history": history, "voids": list(reversed_ids)},
                finance_version=version + 1,
            )
        )
        if result.rowcount != 1:
            raise HTTPException(409, "请刷新对账记录")
        session.commit()
        version += 1
    return dict(
        revision=version,
        today=today,
        accounts=[
            dict(name=n, opening=v, balance=balances[n], start=start[n], end=end[n])
            for n, v in opening.items()
        ],
        rows=sorted(rows.values(), key=lambda r: r["day"], reverse=True),
        batches=list(batches.values()),
        due=sorted(due, key=lambda d: d["days"]),
        history=history,
        refunds=refunds,
    )


def report(session, owner, month):
    view = snapshot(session, owner, month=month)
    flow = dict(
        incoming=0,
        outgoing=0,
        purchases=0,
        expenses=0,
        categories={},
        refunds=view["refunds"],
        accounts=view["accounts"],
    )
    for r in view["rows"]:
        if r["void"] or r["day"][:7] != month:
            continue
        n = r["amount"]
        if r["batch"]:
            if n < 0:
                flow["purchases"] -= n
        elif ":" in r["id"]:
            if n > 0:
                flow["incoming"] += n
            else:
                flow["outgoing"] -= n
        else:
            flow["expenses"] -= n
            groups = flow["categories"]
            groups[r["kind"]] = groups.get(r["kind"], 0) - n
    flow["net"] = flow["incoming"] - flow["outgoing"]
    flow["net_flow"] = flow["net"] + flow["refunds"] - flow["purchases"] - flow["expenses"]
    return flow
