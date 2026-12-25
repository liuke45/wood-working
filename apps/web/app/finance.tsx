import { useState } from "react";
import { muxuApi } from "./api-client";
export type Account = {
  name: string;
  opening: number;
  balance: number;
  start: number;
  end: number;
};
export type FinanceData = {
  revision: number;
  today: string;
  accounts: Account[];
  due: { label: string; day: string; days: number; amount: number }[];
  batches: {
    id: number;
    supplier: string;
    paid: number;
    total: number | null;
    due: string | null;
  }[];
  rows: {
    id: string;
    day: string;
    kind: string;
    account: string;
    amount: number;
    void: boolean;
    note: string;
    batch: string;
  }[];
  history: {
    revision: number;
    action: string;
    target: string;
    note: string;
    at: string;
    amount: number;
    account: string;
    day: string | null;
  }[];
};
const money = (n: number) => "¥" + (n / 100).toFixed(2);
function Check({ a }: { a: Account }) {
  const [actual, set] = useState("");
  return (
    <details>
      <summary>
        {a.name} · 账面 {money(a.balance)}
      </summary>
      <p>期初 {money(a.opening)}</p>
      <label>
        实际余额（元）
        <input
          type="number"
          step="0.01"
          value={actual}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {actual && (
        <p>实有减账面 {money(Math.round(Number(actual) * 100) - a.balance)}</p>
      )}
    </details>
  );
}
export function Finance({ token }: { token: string }) {
  const [data, set] = useState<FinanceData>();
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
          ...Object.fromEntries(d),
          revision: data.revision,
          amount: Math.round(Number(d.get("amount")) * 100),
          day: d.get("day") || null,
        };
      }
      set(await muxuApi.finance(token, entry));
      if (form) message("已保存，请重新读取相关账本和月报");
    } catch (e) {
      message(e instanceof Error ? e.message : "请刷新重试");
    } finally {
      wait(false);
    }
  }
  function save(
    action: "账户" | "应付日" | "退款" | "归属" | "冲销",
    children: React.ReactNode,
    target = "",
  ) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(e.currentTarget);
        }}
      >
        <input type="hidden" name="action" value={action} />
        <input type="hidden" name="target" value={target} />
        {children}
        <button disabled={busy}>
          {
            {
              账户: "保存账户期初",
              应付日: "保存应付日",
              退款: "登记供应商退款",
              归属: "保存归属",
              冲销: "确认冲销",
            }[action]
          }
        </button>
      </form>
    );
  }
  const select = (name?: string) => (
    <label>
      资金账户
      <select name="account" defaultValue={name}>
        {data?.accounts.map((a) => (
          <option key={a.name}>{a.name}</option>
        ))}
      </select>
    </label>
  );
  return (
    <details
      className="production finance"
      style={{ overflowWrap: "anywhere" }}
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary>资金对账与到期提醒</summary>
      <button disabled={busy} onClick={() => void load()}>
        刷新对账
      </button>
      <p role="status">{busy ? "处理中…" : info}</p>
      {data && (
        <div key={data.revision}>
          <b>
            应收应付 · {data.due.filter((d) => d.days <= 7).length}{" "}
            笔逾期或七天内到期
          </b>
          {data.due.map((d) => (
            <p key={d.label}>
              {d.days < 0
                ? "逾期 " + -d.days + " 天"
                : d.days === 0
                  ? "今天到期"
                  : d.days + " 天后到期"}{" "}
              · {d.label} · {d.day} · {money(d.amount)}
            </p>
          ))}
          <p>
            新流水先记入默认账户，可在下方逐笔更改归属。展开账户核对实际余额。
          </p>
          {data.accounts.map((a) => (
            <Check key={a.name} a={a} />
          ))}
          <details>
            <summary>新增账户或修改期初</summary>
            <p>期初为全部流水发生前的余额，输入同名账户会更新历史期初。</p>
            {save(
              "账户",
              <>
                <label>
                  账户名称
                  <input name="account" required maxLength={40} />
                </label>
                <label>
                  期初余额（元）
                  <input name="amount" type="number" required step="0.01" />
                </label>
              </>,
            )}
          </details>
          <details>
            <summary>采购到期日与供应商退款</summary>
            <p>退款按退回货款处理，恢复对应应付余额。</p>
            {data.batches
              .filter((b) => b.total !== null)
              .map((b) => (
                <details key={b.id}>
                  <summary>
                    {b.supplier} #{b.id} · 净付 {money(b.paid)}
                  </summary>
                  {save(
                    "应付日",
                    <label>
                      应付日（清空取消）
                      <input
                        name="day"
                        type="date"
                        defaultValue={b.due ?? ""}
                      />
                    </label>,
                    String(b.id),
                  )}
                  {b.paid > 0 &&
                    save(
                      "退款",
                      <>
                        {select()}
                        <label>
                          到账日期
                          <input
                            name="day"
                            type="date"
                            required
                            max={data.today}
                            defaultValue={data.today}
                          />
                        </label>
                        <label>
                          退回金额（元）
                          <input
                            name="amount"
                            type="number"
                            required
                            min="0.01"
                            step="0.01"
                            max={b.paid / 100}
                          />
                        </label>
                        <label>
                          备注
                          <input name="note" maxLength={200} />
                        </label>
                      </>,
                      String(b.id),
                    )}
                </details>
              ))}
          </details>
          <details>
            <summary>流水归属与冲销</summary>
            <p>
              冲销按原日期撤回整笔错账，会重算历史月份。实际退回款项请登记退款。
            </p>
            {data.rows.map((r) => (
              <details key={r.id}>
                <summary>
                  {r.void ? "已冲销 · " : ""}
                  {r.day} · {r.account} · {r.kind} {money(r.amount)}
                </summary>
                <p>
                  {r.batch && "采购 #" + r.batch} {r.id} {r.note}
                </p>
                {!r.void && (
                  <>
                    {save("归属", select(r.account), r.id)}
                    {save(
                      "冲销",
                      <label>
                        冲销原因
                        <input name="note" required maxLength={200} />
                      </label>,
                      r.id,
                    )}
                  </>
                )}
              </details>
            ))}
          </details>
          <details>
            <summary>变更记录</summary>
            {data.history
              .slice()
              .reverse()
              .map((h) => (
                <p key={h.revision}>
                  {h.at.slice(0, 16)} · {h.action} {h.target} {h.account}{" "}
                  {h.day} {money(h.amount)} {h.note}
                </p>
              ))}
          </details>
        </div>
      )}
    </details>
  );
}
