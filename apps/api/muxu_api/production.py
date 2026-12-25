from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import select

from muxu_api.models import Order


def track(session, owner, order_id, payload):
    order = session.scalar(
        select(Order).where(Order.id == order_id, Order.owner_id == owner).with_for_update()
    )
    if not order:
        raise HTTPException(404, "未找到订单")
    state = order.work or dict(done=0, entries=[], checked=False)
    entry = payload.entry
    if not entry:
        if payload.status == "ready" and order.work and not state["checked"]:
            raise HTTPException(409, "请完成九道工序和交付检查")
        return
    if order.status != "in_production" or payload.status != "in_production" or payload.batch_issue:
        raise HTTPException(409, "仅制作中可登记工序")
    done = state["done"]
    if entry.revision != len(state["entries"]):
        raise HTTPException(409, "工序已更新，请刷新订单")
    checked = False
    if entry.action == "redo":
        if entry.step >= done or not entry.note.strip():
            raise HTTPException(422, "请选择已完成工序并填写返工原因")
        done = entry.step
    elif entry.action == "check":
        if done != 9 or entry.step != 8 or state["checked"] or len(set(entry.checks)) != 3:
            raise HTTPException(409, "请完成工序并核对全部交付项")
        checked = True
    else:
        if entry.step != done:
            raise HTTPException(409, "请按工序顺序登记")
        if entry.action == "log" and not entry.minutes and not entry.note.strip():
            raise HTTPException(422, "请填写工时或加工记录")
        if entry.action == "finish":
            done += 1
    record = entry.model_dump() | dict(at=datetime.now(UTC).isoformat())
    order.work = dict(done=done, checked=checked, entries=[*state["entries"], record])
    session.commit()
    session.refresh(order)
    return order
