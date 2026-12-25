import { useRef, useState } from "react";
import { muxuApi } from "./api-client";
export type Book = {
  today: string;
  batches: {
    id: number;
    name: string;
    batch: string | null;
    supplier: string;
    total: number | null;
    paid: number;
  }[];
  history: {
    id: string;
    category: string;
    day: string;
    move_id: number | null;
    amount: number;
    note: string;
  }[];
};
const yuan = (n: number) => "¥" + (n / 100).toFixed(2);
export function Outlays({ token }: { token: string }) {
  const [book, set] = useState<Book>();
  const [busy, wait] = useState(false);
  const [info, message] = useState("");
  const [kind, choose] = useState("采购付款");
  const key = useRef("");
  async function load(form?: HTMLFormElement) {
    if (busy) return;
    wait(true);
    message("");
    try {
      let payload;
      if (form) {
        const d = new FormData(form);
        key.current ||= crypto.randomUUID();
        payload = {
          id: key.current,
          category: kind,
          move_id: kind === "采购付款" ? Number(d.get("batch")) : null,
          day: d.get("day"),
          amount: Math.round(Number(d.get("amount")) * 100),
          note: d.get("note"),
        };
      }
      const next = await muxuApi.outlays(token, payload);
      set(next);
      if (form || next.history.some((r) => r.id === key.current)) {
        key.current = "";
        message("支出已登记");
        choose("采购付款");
      }
    } catch (e) {
      message(e instanceof Error ? e.message : "请刷新核对支出流水");
    } finally {
      wait(false);
    }
  }
  const batches = book?.batches ?? [];
  const open = batches.filter((b) => b.total !== null && b.total > b.paid);
  const suppliers = new Map<string, number>();
  for (const b of open)
    suppliers.set(
      b.supplier,
      (suppliers.get(b.supplier) ?? 0) + b.total! - b.paid,
    );
  return (
    <details
      className="production outlays"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>采购付款与经营支出</summary>
      <p>
        仅登记已付款项。采购按入库流水核销，缺少进价的批次暂不计入应付。历史已付款项请补录。
      </p>
      <button disabled={busy} onClick={() => void load()}>
        刷新支出流水
      </button>
      <p role="status">{busy ? "读取中…" : info}</p>
      {book && (
        <>
          <b>
            采购未付 {yuan(open.reduce((n, b) => n + b.total! - b.paid, 0))} ·{" "}
            {open.length} 笔
          </b>
          {Array.from(suppliers, ([name, n]) => (
            <p key={name}>
              {name} · 应付 {yuan(n)}
            </p>
          ))}
          <details>
            <summary>供应商与采购明细</summary>
            {batches.map((b) => (
              <p key={b.id}>
                {b.supplier} · {b.name} · 批次 {b.batch ?? "未填"} · 流水 {b.id}{" "}
                ·{" "}
                {b.total === null
                  ? "缺少进价"
                  : "已付 " +
                    yuan(b.paid) +
                    " · 未付 " +
                    yuan(b.total - b.paid)}
              </p>
            ))}
          </details>
          <form
            key={book.history.length}
            onSubmit={(e) => {
              e.preventDefault();
              void load(e.currentTarget);
            }}
          >
            <label>
              支出类别
              <select value={kind} onChange={(e) => choose(e.target.value)}>
                {["采购付款", "房租", "水电", "设备维护", "物流", "其他"].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </label>
            {kind === "采购付款" && (
              <label>
                待付批次
                <select required name="batch" defaultValue="">
                  <option value="">
                    {open.length ? "选择采购流水" : "暂无待付款批次"}
                  </option>
                  {open.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.supplier} · {b.batch} · {b.name} · #{b.id} ·{" "}
                      {yuan(b.total! - b.paid)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              付款日期
              <input
                required
                type="date"
                name="day"
                defaultValue={book.today}
                max={book.today}
              />
            </label>
            <label>
              支出金额（元）
              <input
                required
                type="number"
                name="amount"
                step="0.01"
                min="0.01"
                max="20000000"
              />
            </label>
            <label>
              支出备注
              <input name="note" maxLength={300} />
            </label>
            <button disabled={busy || (kind === "采购付款" && !open.length)}>
              登记支出
            </button>
          </form>
          <details>
            <summary>支出流水 · {book.history.length} 笔</summary>
            {book.history.map((r) => (
              <p key={r.id}>
                {r.day} · {r.category} {r.move_id ? "#" + r.move_id : ""} ·{" "}
                {yuan(r.amount)} {r.note}
              </p>
            ))}
          </details>
        </>
      )}
    </details>
  );
}
