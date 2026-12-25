import { useState } from "react";
import { muxuApi } from "./api-client";

export type Ledger = {
  revision: number;
  total: number;
  received: number;
  refunded: number;
  net: number;
  balance: number;
  overdue: boolean;
  cancelled: boolean;
  today: string;
  due: string | null;
  events: {
    revision: number;
    kind: string;
    day: string | null;
    amount: number;
    note: string;
  }[];
};
const yuan = (n: number) => "¥" + (n / 100).toFixed(2);

export function Payments({ token, id }: { token: string; id: string }) {
  const [data, set] = useState<Ledger>();
  const [busy, wait] = useState(false);
  const [info, message] = useState("");
  async function load(form?: HTMLFormElement) {
    if (busy) return;
    wait(true);
    message("");
    try {
      let entry;
      if (form && data) {
        const d = new FormData(form);
        entry = {
          revision: data.revision,
          kind: d.get("kind"),
          day: d.get("day") || null,
          amount: Math.round(Number(d.get("amount")) * 100),
          note: d.get("note") || "",
        };
      }
      set(await muxuApi.payments(token, id, entry));
      message(form ? "已登记" : "");
    } catch (e) {
      message(e instanceof Error ? e.message : "读取失败，请重试");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="production payments"
      onToggle={(e) => {
        if (e.currentTarget.open && !data) void load();
      }}
    >
      <summary>收款与退款 {data?.overdue ? "· 已逾期" : ""}</summary>
      <p>手工登记实际收退款，金额单位为元。登记不会发起转账。</p>
      <button disabled={busy} onClick={() => void load()}>
        重新读取账本
      </button>
      <p role="status">{busy ? "处理中…" : info}</p>
      {data && (
        <div key={data.revision}>
          <b>
            净收 {yuan(data.net)} ·{" "}
            {data.cancelled
              ? "已取消，请核对留款"
              : "应收余额 " + yuan(data.balance)}
          </b>
          <p>
            报价 {yuan(data.total)} · 收款 {yuan(data.received)} · 退款{" "}
            {yuan(data.refunded)}
          </p>
          {!data.cancelled && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(e.currentTarget);
              }}
            >
              <input type="hidden" name="kind" value="到期日" />
              <label>
                {data.overdue ? "已逾期 · " : ""}约定收款日（留空清除）
                <input type="date" name="day" defaultValue={data.due ?? ""} />
              </label>
              <button disabled={busy}>保存到期日</button>
            </form>
          )}
          {(data.balance > 0 || data.net > 0) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void load(e.currentTarget);
              }}
            >
              <label>
                款项类型
                <select name="kind">
                  {(!data.balance
                    ? ["退款"]
                    : ["定金", "进度款", "尾款", ...(data.net ? ["退款"] : [])]
                  ).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                实际收付日期
                <input
                  name="day"
                  required
                  type="date"
                  defaultValue={data.today}
                  max={data.today}
                />
              </label>
              <label>
                本次金额（元）
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="amount"
                />
              </label>
              <label>
                收付备注
                <input name="note" maxLength={300} />
              </label>
              <button disabled={busy}>登记收付</button>
            </form>
          )}
          {data.events
            .slice()
            .reverse()
            .map((e) => (
              <p key={e.revision}>
                {e.day || "清除"} · {e.kind} {e.amount ? yuan(e.amount) : ""}{" "}
                {e.note}
              </p>
            ))}
        </div>
      )}
    </details>
  );
}
