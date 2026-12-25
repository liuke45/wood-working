import { useState } from "react";
import { muxuApi } from "./api-client";
const fields = {
  hourly: "人工时薪",
  finishing: "涂装费",
  shipping: "运输费",
  extra: "其他直接成本",
  credit: "裁切余料抵扣",
};
export type Report = {
  lines: {
    id: string;
    name: string;
    unit: string;
    suggested?: number | null;
    net: number;
    issue: number;
    return: number;
    split: number;
  }[];
  rates: {
    revision: number;
    prices: Record<string, number>;
    manual_minutes?: number;
  } & Partial<Record<keyof typeof fields, number>>;
  minutes: number;
  redos: number;
  budget: number | null;
  revenue: number | null;
  summary: null | {
    materials: number;
    labor: number;
    total: number;
    profit: number | null;
    variance: number | null;
  };
};
const money = (v: number | null) =>
  v === null ? "—" : "¥" + (v / 100).toFixed(2);
export function Costs({ token, id }: { token: string; id: string }) {
  const [data, set] = useState<Report>();
  const [busy, wait] = useState(false);
  const [info, message] = useState("");
  const [dirty, change] = useState(false);
  async function load(form?: HTMLFormElement) {
    wait(true);
    message("");
    try {
      let payload;
      if (form && data) {
        const values = new FormData(form);
        const cents = (k: string) => Math.round(Number(values.get(k)) * 100);
        payload = {
          revision: data.rates.revision,
          manual_minutes: Number(values.get("manual_minutes")),
          prices: Object.fromEntries(
            data.lines.map((l) => [l.id, cents(l.id)]),
          ),
          ...Object.fromEntries(Object.keys(fields).map((k) => [k, cents(k)])),
        };
      }
      const next = await muxuApi.costs(token, id, payload);
      set(next);
      change(false);
      message(form ? "核算已保存" : "已读取最新流水");
    } catch (e) {
      message(e instanceof Error ? e.message : "核算失败");
    } finally {
      wait(false);
    }
  }
  const summary = data?.summary;
  return (
    <details
      className="production costs"
      onToggle={(e) => {
        if (e.currentTarget.open && !busy && !dirty) void load();
      }}
    >
      <summary>订单成本与毛利</summary>
      <p>
        按锁定报价估算毛利。单价优先使用已保存值，否则按领料时累计采购均价带入。历史进价不全请手填。领料扣除原规格退库，已裁切原板全额计价，余料价值手填抵扣。金额单位为元。
      </p>
      <button disabled={busy} onClick={() => void load()}>
        重新读取并重置输入
      </button>
      <p role="status">{info}</p>
      {data && (
        <>
          <p>
            报价 {money(data.revenue)} · 原预算 {money(data.budget)} · 已记{" "}
            {data.minutes} 分钟（含返工） · 返工 {data.redos} 次
          </p>
          {!data.lines.length && (
            <p>暂无领料流水，未登记的材料请计入其他直接成本。</p>
          )}
          <form
            key={data.rates.revision + ":" + data.lines.map((l) => l.id).join()}
            onInput={() => change(true)}
            onSubmit={(e) => {
              e.preventDefault();
              void load(e.currentTarget);
            }}
          >
            {data.lines.map((l) => (
              <label key={l.id}>
                {l.name} · 领 {l.issue} 退 {l.return} 裁 {l.split} · 净用{" "}
                {l.net} {l.unit} · 单价
                <input
                  required
                  name={l.id}
                  type="number"
                  min={0}
                  max={1000000}
                  step="0.01"
                  defaultValue={
                    data.rates.prices[l.id] === undefined
                      ? l.suggested == null
                        ? ""
                        : l.suggested / 100
                      : data.rates.prices[l.id] / 100
                  }
                />
              </label>
            ))}
            {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
              <label key={k}>
                {fields[k]}
                <input
                  required
                  name={k}
                  type="number"
                  min={0}
                  max={1000000}
                  step="0.01"
                  defaultValue={
                    k === "hourly" && data.rates.hourly === undefined
                      ? ""
                      : (data.rates[k] ?? 0) / 100
                  }
                />
              </label>
            ))}
            <label>
              未登记工时（分钟）
              <input
                type="number"
                required
                min={0}
                max={1000000}
                name="manual_minutes"
                defaultValue={data.rates.manual_minutes ?? 0}
              />
            </label>
            <button disabled={busy}>保存核算</button>
          </form>
          {summary && !dirty ? (
            <>
              <p>
                材料及五金 {money(summary.materials)} · 人工{" "}
                {money(summary.labor)} · 总成本 {money(summary.total)}
              </p>
              <b>
                预计毛利 {money(summary.profit)}{" "}
                {data.revenue && summary.profit !== null
                  ? " · 毛利率 " +
                    ((100 * summary.profit) / data.revenue).toFixed(1) +
                    "%"
                  : ""}
              </b>
              <p>成本偏差（实际减预算）{money(summary.variance)}</p>
            </>
          ) : (
            <p>请核对单价和工时，保存后查看结果。</p>
          )}
        </>
      )}
    </details>
  );
}
