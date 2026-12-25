import { useState } from "react";
import { muxuApi } from "./api-client";
export type Monthly = {
  month: string;
  cash?: {
    refunds: number;
    accounts: import("./finance").Account[];
    incoming: number;
    outgoing: number;
    net: number;
    net_flow: number;
    purchases: number;
    expenses: number;
    categories: Record<string, number>;
  };
  orders: number;
  revenue: number;
  costed: number;
  profit: number;
  minutes: number;
  reworked: number;
  materials: number;
  usage: Record<string, number>;
};
export function MonthlyReport({ token }: { token: string }) {
  const [monthDefault] = useState(() =>
    new Date(Date.now() + 28800000).toISOString().slice(0, 7),
  );
  const [data, set] = useState<Monthly>();
  const [busy, wait] = useState(false);
  const [error, notify] = useState("");
  return (
    <details className="production monthly-report">
      <summary>经营月报</summary>
      <p>
        按北京时间完工月份统计，收入按锁定报价计算。工时和耗材随补录、退库更新。毛利和材料金额仅统计已核算订单。
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const month = String(new FormData(e.currentTarget).get("month"));
          wait(true);
          notify("");
          set(undefined);
          try {
            set(await muxuApi.monthly(token, month));
          } catch {
            notify("读取失败，请重试");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          统计月份
          <input
            type="month"
            name="month"
            required
            disabled={busy}
            defaultValue={monthDefault}
            onChange={() => set(undefined)}
          />
        </label>
        <button disabled={busy}>{busy ? "读取中…" : "查看月报"}</button>
      </form>
      <div role="status">
        {data?.cash?.accounts && (
          <>
            <p>供应商退款 ¥{(data.cash.refunds / 100).toFixed(2)}</p>
            {data.cash.accounts.map((a) => (
              <p key={a.name}>
                {a.name} · 月初 ¥{(a.start / 100).toFixed(2)} · 月末 ¥
                {(a.end / 100).toFixed(2)}
              </p>
            ))}
            <button type="button" onClick={() => download(data)}>
              导出月报 CSV
            </button>
          </>
        )}
        {data?.cash?.net_flow != null && (
          <>
            <b>月净现金流 ¥{(data.cash.net_flow / 100).toFixed(2)}</b>
            <p>
              采购付款 ¥{(data.cash.purchases / 100).toFixed(2)} · 经营支出 ¥
              {(data.cash.expenses / 100).toFixed(2)}
            </p>
            <p>
              {Object.entries(data.cash.categories)
                .map(([k, v]) => k + " ¥" + (v / 100).toFixed(2))
                .join(" · ")}
            </p>
          </>
        )}
        {data?.cash && (
          <p>
            按实际收付日期 · 收款 ¥{(data.cash.incoming / 100).toFixed(2)} ·
            退款 ¥{(data.cash.outgoing / 100).toFixed(2)} · 净收 ¥
            {(data.cash.net / 100).toFixed(2)}
          </p>
        )}
        {error}
        {data &&
          (data.orders ? (
            <>
              <b>
                完工 {data.orders} 单 · 报价收入 ¥
                {(data.revenue / 100).toFixed(2)}
              </b>
              <p>
                已核算 {data.costed} 单 · 待核算 {data.orders - data.costed} 单
              </p>
              {data.costed > 0 && (
                <p>
                  预计毛利 ¥{(data.profit / 100).toFixed(2)} · 材料净成本 ¥
                  {(data.materials / 100).toFixed(2)}
                </p>
              )}
              <p>
                净用量{" "}
                {Object.entries(data.usage)
                  .map(([u, n]) => n + " " + u)
                  .join("、") || "暂无记录"}{" "}
                · 人工 {data.minutes} 分钟
              </p>
              <p>
                返工 {data.reworked} 单 · 返工率{" "}
                {((100 * data.reworked) / data.orders).toFixed(1)}%
              </p>
            </>
          ) : (
            <p>本月暂无完工订单</p>
          ))}
      </div>
    </details>
  );
}
export function Purchase() {
  return (
    <>
      <label>
        供应商（选填）
        <input name="supplier" maxLength={80} />
      </label>
      <label>
        采购批次（留空自动生成）
        <input name="batch" maxLength={64} />
      </label>
      <label>
        采购单价（元，选填）
        <input
          name="unit_price"
          type="number"
          min={0}
          max={1000000}
          step="0.01"
        />
      </label>
    </>
  );
}

function download(d: Monthly) {
  const c = d.cash!;
  const y = (v: number) => (v / 100).toFixed(2);
  const rows = [
    ["经营月报", d.month, "金额单位：元"],
    ["完工订单", d.orders],
    ["报价收入", y(d.revenue)],
    ["已核算", d.costed],
    ["预计毛利", d.costed ? y(d.profit) : "未核算"],
    ["材料净成本", d.costed ? y(d.materials) : "未核算"],
    ["人工分钟", d.minutes],
    ["返工订单", d.reworked],
    ...Object.entries(d.usage).map(([u, n]) => ["净耗用", u, n]),
    ["客户收款", y(c.incoming)],
    ["客户退款", y(c.outgoing)],
    ["采购付款", y(c.purchases)],
    ["供应商退款", y(c.refunds)],
    ["经营支出", y(c.expenses)],
    ...Object.entries(c.categories).map(([k, n]) => [k, y(n)]),
    ["月净现金流", y(c.net_flow)],
    ["账户", "月初", "月末"],
    ...c.accounts.map((a) => [a.name, y(a.start), y(a.end)]),
  ];
  const csv = rows
    .map((row) =>
      row
        .map((x) => {
          let s = String(x);
          if (/^[=+@-]/.test(s.trim()) && !/^-?\d+(\.\d+)?$/.test(s))
            s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "木序月报-" + d.month + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
