import type { SavedCut } from "./api-client";
import { mixed } from "./mixed";
import { MixedView } from "./mixed-view";
import { useState } from "react";
import type { ApiOrder, StockItem } from "./api-client";
import { layout } from "./cutting";
import { CutPreview } from "./cut-preview";
export function boardSize(item: StockItem) {
  if (item.kind !== "木材" || item.unit !== "张") return null;
  const m = item.name
    .normalize("NFKC")
    .replace(/\s/g, "")
    .match(
      /^([^0-9]+)([1-9]\d{0,4})[x×*]([1-9]\d{0,4})[x×*]([1-9]\d{0,3})(?:mm|毫米)$/i,
    );
  return m
    ? {
        wood: m[1],
        length: Number(m[2]),
        width: Number(m[3]),
        thickness: Number(m[4]),
      }
    : null;
}
export function BoardOptions({
  order,
  busy,
  apply,
  items,
  bill,
  id,
}: {
  order: ApiOrder;
  busy: boolean;
  apply: (payload: object) => Promise<SavedCut | null | undefined>;
  items: StockItem[];
  bill: Omit<NonNullable<ApiOrder["bill"]>, "version">;
  id: string;
}) {
  const [saved, setSaved] = useState(order.cut_plan);
  const [info, message] = useState("");
  const [defects, mark] = useState<
    Record<string, { x: number; y: number; w: number; h: number }>
  >({});
  const [selected, select] = useState("");
  const options = items.flatMap((item) => {
    const size = boardSize(item);
    if (!size || size.wood !== bill.wood) return [];
    const parts = bill.parts.filter((p) => p[4] === size.thickness);
    if (!parts.length) return [];
    const own = item.entries
      .filter((e) => e.order_id === id)
      .reduce(
        (n, e) =>
          n +
          (e.action === "reserve"
            ? e.quantity
            : e.action === "release" || e.action === "issue"
              ? -e.quantity
              : 0),
        0,
      );
    const available = item.available + own;
    const result = layout(
      parts,
      size.length,
      size.width,
      available,
      3,
      0,
      false,
    );
    const area = result.boards.reduce((n, b) => n + b.area, 0);
    return [
      {
        item,
        size,
        available,
        own,
        result,
        util:
          area / (Math.max(1, result.boards.length) * size.width * size.length),
      },
    ];
  });
  options.sort(
    (a, b) =>
      a.size.thickness - b.size.thickness ||
      a.result.oversize.length - b.result.oversize.length ||
      a.result.buy - b.result.buy ||
      b.util - a.util,
  );
  const result = mixed(bill.parts, options, 3, defects);
  async function send(save: boolean) {
    try {
      const next = await apply({
        action: save ? "save_plan" : "reserve_plan",
        quantity: 1,
        order_id: id,
        revision: saved?.revision ?? 0,
        sheets: save
          ? result.sheets.map(({ source, pieces, defect: d }) => ({
              item_id: source.id,
              defect: d ? { x: d.x, y: d.y, length: d.w, width: d.h } : null,
              cuts: pieces.map(({ name, x, y, w, h }) => ({
                name,
                x,
                y,
                length: w,
                width: h,
              })),
            }))
          : undefined,
      });
      setSaved(next);
      message(save ? "方案已保存" : "已按方案补足预留");
    } catch (e) {
      message(e instanceof Error ? e.message : "操作失败，请刷新");
    }
  }
  const active = options.find((o) => o.item.id === selected);
  return (
    <details className="board-options">
      <summary>库存板材对比 · {options.length} 种候选</summary>
      <p>
        按厚度分别比较。顺纹，锯缝 3 mm，单边余量 0
        mm。优先显示超幅件少、增购少、利用率高的规格。各方案单独试算。
      </p>
      {!options.length && (
        <p>
          请按“{bill.wood} 1200×600×{bill.parts[0][4]}{" "}
          mm”登记木材，单位为张，板长沿木纹。
        </p>
      )}
      <details>
        <summary>标记缺陷 · {Object.keys(defects).length} 项</summary>
        <p>
          每条库存记录的所有板共用一个避让区，左上为原点，单位
          mm。不同缺陷请分开登记库存。
        </p>
        {options.map(({ item, size }) => (
          <form
            key={item.id}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const [x, y, w, h] = ["X", "Y", "长", "宽"].map((k) =>
                Number(data.get(k)),
              );
              if (x + w > size.length || y + h > size.width)
                return message("缺陷超出板幅");
              mark({ ...defects, [item.id]: { x, y, w, h } });
              message("混排已重算，请展开查看");
            }}
          >
            <b>{item.name}</b>
            {["X", "Y", "长", "宽"].map((k, i) => (
              <label key={k}>
                {k}
                <input
                  required
                  type="number"
                  min={i < 2 ? 0 : 1}
                  name={k}
                  defaultValue={i < 2 ? 0 : undefined}
                />
              </label>
            ))}
            <button>应用避让</button>
            <button
              type="reset"
              onClick={() => {
                const next = { ...defects };
                delete next[item.id];
                mark(next);
              }}
            >
              清除
            </button>
          </form>
        ))}
      </details>
      <MixedView result={result} id={id} />
      <p role="status">{info}</p>
      {order.bill && (
        <button
          disabled={busy || !result.sheets.length}
          onClick={() => void send(true)}
        >
          保存当前混排{saved ? "（覆盖旧版）" : ""}
        </button>
      )}
      {saved && (
        <div>
          <b>
            已保存第 {saved.revision} 版 · {saved.sheets.length} 张 · 待配{" "}
            {saved.missing.length} 件
          </b>
          <p>仅补足已排板材，已有多余预留需手动释放。</p>
          <button disabled={busy} onClick={() => void send(false)}>
            按已存方案预留
          </button>
        </div>
      )}
      {options.map((o) => (
        <div className="stock-need" key={o.item.id}>
          <div>
            <b>{o.item.name}</b>
            <p>
              可用 {o.item.available} 张 · 本单已留 {o.own} 张
            </p>
            <p>
              用板 {o.result.boards.length} 张 · 增购 {o.result.buy} 张 · 利用率{" "}
              {(100 * o.util).toFixed(1)}%
            </p>
            {o.result.oversize.length > 0 && (
              <strong>
                另有 {o.result.oversize.length} 件超幅，需另选板材
              </strong>
            )}
          </div>
          <button
            type="button"
            onClick={() => select(o.item.id)}
            aria-pressed={selected === o.item.id}
          >
            查看排料
          </button>
        </div>
      ))}
      {active && (
        <CutPreview
          key={active.item.id + ":" + active.available}
          bill={bill}
          id={id}
          initial={{ ...active.size, available: active.available }}
        />
      )}
    </details>
  );
}
