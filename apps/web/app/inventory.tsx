import css from "./desk.module.css";
import { Purchase } from "./monthly";
import { Remnants } from "./remnants";
import { BoardOptions, boardSize } from "./board-options";
import { orderBillV1 } from "./order-bom-v1";
import { plan } from "./stock-plan";
import type { ApiInquiry } from "./api-client";
import { useEffect, useState } from "react";
import { muxuApi, type StockItem, type ApiOrder } from "./api-client";
const labels = {
  receive: "采购入库",
  reserve: "预留",
  release: "释放",
  issue: "领料",
  split: "原板已裁切",
  return: "余料退库",
};
export function Inventory({
  onPlan,
  inquiries,
  token,
  orders,
}: {
  token: string;
  onPlan: (order: ApiOrder) => void;
  orders: ApiOrder[];
  inquiries: ApiInquiry[];
}) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<StockItem[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const confirmed = orders.filter((o) => o.status === "confirmed");
  useEffect(() => {
    let active = true;
    muxuApi
      .stock(token)
      .then((data) => {
        if (active) {
          setItems(data);
          setReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setReady(false);
          setMessage("库存读取失败，请刷新重试");
        }
      });
    return () => {
      active = false;
    };
  }, [token, orders]);
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    const data = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    if (data.action !== "receive") {
      delete data.unit_price;
      delete data.supplier;
      delete data.batch;
    }
    const unitPrice = data.unit_price;
    delete data.unit_price;
    const pieces =
      data.action === "split"
        ? Array.from(form.querySelectorAll("fieldset"), (_, i) => {
            const [x, y, length, width] = [0, 1, 2, 3].map((j) => {
              const k = "rest" + i + "_" + j;
              const value = Number(data[k]);
              delete data[k];
              return value;
            });
            return { x, y, length, width };
          })
        : undefined;
    setBusy(true);
    try {
      setItems(
        await muxuApi.stockMove(token, {
          ...data,
          ...(unitPrice
            ? { unit_price: Math.round(Number(unitPrice) * 100) }
            : {}),
          ...(pieces ? { pieces } : {}),
          quantity: Number(data.quantity),
          minimum: Number(data.minimum ?? 0),
        }),
      );
      form.reset();
      setMessage("库存已更新");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "库存更新失败");
      await muxuApi
        .stock(token)
        .then(setItems)
        .catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="inventory" aria-label="材料库存">
      <h4>材料库存 · {items.length}</h4>
      <p>
        按实际规格登记。确认订单可预留，默认开工时全部领用。选择“制作中（分批领料）”后逐次登记，待交付或取消时释放未领部分。取消只释放未领用的材料。可再次使用的余料按原规格、原单位退库。
      </p>
      {confirmed.map((order) => {
        const design = inquiries.find(
          (q) => q.id === order.inquiry_id,
        )?.project_data;
        return (
          <details className="stock-plan" key={order.id}>
            <summary>用料建议 · 订单 {order.id.slice(0, 8)}</summary>
            {!design ? (
              <p>未读取到关联咨询，请核对订单。</p>
            ) : !ready ? (
              <p>等待库存数据</p>
            ) : (
              <>
                <p>
                  按咨询时的设计计算。木材按木种、长×宽×厚和件数匹配，五金按名称和单位匹配。整板另行核算，请先复核加工余量与榫头尺寸。
                </p>
                <BoardOptions
                  key={order.id}
                  order={order}
                  busy={busy}
                  apply={async (payload) => {
                    setBusy(true);
                    try {
                      setItems(await muxuApi.applyPlan(token, payload));
                      const updated = (await muxuApi.orders(token)).find(
                        (o) => o.id === order.id,
                      );
                      if (!updated?.cut_plan) throw Error("请刷新订单核对方案");
                      onPlan(updated);
                      return updated.cut_plan;
                    } finally {
                      setBusy(false);
                    }
                  }}
                  items={items}
                  bill={order.bill ?? orderBillV1(design)}
                  id={order.id}
                />
                {plan(design, order.id, items, order.bill ?? undefined).map(
                  (row) => (
                    <div
                      className={`stock-need ${css.stockRow}`}
                      data-short={row.shortage > 0}
                      key={row.name}
                    >
                      <div className={css.need}>
                        <b>
                          <i
                            style={{
                              backgroundImage: `url(/mu-v2/${design.species}.webp)`,
                            }}
                          />
                          {row.label} · {row.name}
                        </b>
                        <span>
                          需要{" "}
                          <em>
                            {row.quantity} {row.unit}
                          </em>
                        </span>
                        <span>
                          本单已留 <em>{row.held}</em>
                        </span>
                        <span>
                          可用 <em>{row.available}</em>
                        </span>
                        <span>
                          缺口{" "}
                          <em>
                            {row.shortage > 0
                              ? `缺 ${row.shortage} ${row.unit}`
                              : row.held >= row.quantity
                                ? "已备齐"
                                : "库存充足"}
                          </em>
                        </span>
                      </div>
                      {row.picks.map(({ item, quantity }) => (
                        <form
                          key={item.id}
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submit(e.currentTarget);
                          }}
                        >
                          <input type="hidden" name="action" value="reserve" />
                          <input
                            type="hidden"
                            name="order_id"
                            value={order.id}
                          />
                          <input type="hidden" name="item_id" value={item.id} />
                          <input
                            type="hidden"
                            name="quantity"
                            value={quantity}
                          />
                          <button disabled={busy} title={item.name}>
                            预留 {quantity} {row.unit}
                          </button>
                        </form>
                      ))}
                    </div>
                  ),
                )}{" "}
              </>
            )}
          </details>
        );
      })}
      <details>
        <summary>新增材料并入库</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <input type="hidden" name="action" value="receive" />
          <Purchase />
          <label>
            类别
            <select name="kind">
              <option>木材</option>
              <option>五金</option>
            </select>
          </label>
          <label>
            名称与规格
            <input
              required
              name="name"
              maxLength={80}
              placeholder="白蜡木板 18 mm"
            />
          </label>
          <label>
            单位
            <input
              required
              maxLength={8}
              name="unit"
              placeholder="张、件、米"
            />
          </label>
          <label>
            首次入库
            <input name="quantity" type="number" min="1" required />
          </label>
          <label>
            补货提醒线
            <input
              type="number"
              name="minimum"
              defaultValue={0}
              min="0"
              required
            />
          </label>
          <button disabled={busy}>登记入库</button>
        </form>
      </details>
      <p role="status">{message}</p>
      {items.map((item) => (
        <article key={item.id} className="business-record">
          <b>
            {item.kind} · {item.name}
          </b>
          <p>
            在库 {item.balance} · 预留 {item.held} · 可用 {item.available}{" "}
            {item.unit}
          </p>
          {item.available <= item.minimum && (
            <strong>
              建议补货 · 可用量已到提醒线 {item.minimum} {item.unit}
            </strong>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
          >
            <input type="hidden" name="item_id" value={item.id} />
            <label>
              库存操作
              <select name="action">
                <option value="receive">采购入库</option>
                <option disabled={!confirmed.length} value="reserve">
                  订单预留
                </option>
                <option disabled={!item.held} value="release">
                  释放预留
                </option>
              </select>
            </label>
            <details className="purchase-extra">
              <summary>采购信息（仅入库）</summary>
              <Purchase />
            </details>
            <label>
              关联订单
              <select name="order_id">
                <option value="">采购入库无需订单</option>
                {confirmed.map((o) => (
                  <option key={o.id} value={o.id}>
                    订单 {o.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              数量（{item.unit}）
              <input name="quantity" type="number" min={1} required />
            </label>
            <button disabled={busy}>登记变动</button>
          </form>
          {orders
            .filter((o) => o.status === "in_production")
            .map((order) => {
              const left = item.entries.reduce(
                (sum, e) =>
                  e.order_id !== order.id
                    ? sum
                    : sum +
                      (e.action === "reserve"
                        ? e.quantity
                        : e.action === "release" || e.action === "issue"
                          ? -e.quantity
                          : 0),
                0,
              );
              return left > 0 ? (
                <form
                  key={order.id + ":issue"}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit(e.currentTarget);
                  }}
                >
                  <input type="hidden" name="action" value="issue" />
                  <input type="hidden" name="order_id" value={order.id} />
                  <input type="hidden" name="item_id" value={item.id} />
                  <label>
                    订单 {order.id.slice(0, 8)} · 可领 {left} {item.unit}
                    <input
                      required
                      name="quantity"
                      type="number"
                      min={1}
                      max={left}
                    />
                  </label>
                  <button disabled={busy}>登记领料</button>
                </form>
              ) : null;
            })}
          {boardSize(item) &&
            orders.map((order) => {
              const count = item.entries
                .filter((e) => e.order_id === order.id)
                .reduce(
                  (n, e) =>
                    n +
                    (e.action === "issue"
                      ? e.quantity
                      : e.action === "return" || e.action === "split"
                        ? -e.quantity
                        : 0),
                  0,
                );
              if (count < 1) return null;
              const size = boardSize(item)!;
              return (
                <Remnants
                  key={order.id + ":split"}
                  order={order.id}
                  id={item.id}
                  length={size.length}
                  width={size.width}
                  busy={busy}
                  submit={submit}
                />
              );
            })}
          {orders.map((order) => {
            const remaining = item.entries
              .filter((e) => e.order_id === order.id)
              .reduce(
                (sum, e) =>
                  sum +
                  (e.action === "issue"
                    ? e.quantity
                    : e.action === "return" || e.action === "split"
                      ? -e.quantity
                      : 0),
                0,
              );
            return remaining > 0 ? (
              <form
                key={order.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(e.currentTarget);
                }}
              >
                <input type="hidden" name="action" value="return" />
                <input type="hidden" name="item_id" value={item.id} />
                <input type="hidden" name="order_id" value={order.id} />
                <label>
                  订单 {order.id.slice(0, 8)} · 可退 {remaining} {item.unit}
                  <input
                    required
                    name="quantity"
                    type="number"
                    min={1}
                    max={remaining}
                  />
                </label>
                <button disabled={busy}>余料退库</button>
              </form>
            ) : null;
          })}
          <details>
            <summary>库存流水 · {item.entries.length}</summary>
            {item.entries.map((e, i) => (
              <p key={i}>
                {e.purchase && (
                  <span>
                    {e.purchase.supplier || "未填供应商"} · 批次{" "}
                    {e.purchase.batch} ·{" "}
                    {e.purchase.unit_price == null
                      ? "未填价"
                      : "¥" + (e.purchase.unit_price / 100).toFixed(2)}{" "}
                    ·{" "}
                  </span>
                )}
                {labels[e.action]} {e.quantity} {item.unit}{" "}
                {e.order_id && "· 订单 " + e.order_id.slice(0, 8)} ·{" "}
                {new Date(e.created_at).toLocaleString()}
              </p>
            ))}
          </details>
        </article>
      ))}{" "}
    </section>
  );
}
