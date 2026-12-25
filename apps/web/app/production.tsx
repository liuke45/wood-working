import { useState } from "react";
import { muxuApi, type ApiOrder, type WorkEntry } from "./api-client";
const steps = [
  "备料",
  "开料",
  "刨削",
  "榫卯加工",
  "试装",
  "打磨",
  "涂装",
  "组装",
  "质检",
];
const labels = {
  log: "登记",
  finish: "完成",
  redo: "返工",
  check: "交付检查通过",
};
export function Production({
  order,
  token,
  update,
}: {
  order: ApiOrder;
  token: string;
  update: (o: ApiOrder) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState("");
  const { done, entries, checked } = order.work ?? {
    done: 0,
    entries: [],
    checked: false,
  };
  const minutes = entries.reduce((n, e) => n + e.minutes, 0);
  async function save(form: HTMLFormElement, action: WorkEntry["action"]) {
    if (busy) return;
    const d = new FormData(form);
    setBusy(true);
    try {
      const result = await muxuApi.recordWork(token, order.id, {
        revision: entries.length,
        step: action === "redo" ? Number(d.get("step")) : Math.min(done, 8),
        minutes: Number(d.get("minutes")),
        note: String(d.get("note") ?? "").trim(),
        checks: d.getAll("check").map(String),
        action,
      });
      update(result);
      form.reset();
      notify(labels[action] + " · 已保存");
    } catch (e) {
      notify(e instanceof Error ? e.message : "未保存，请重试");
    } finally {
      setBusy(false);
    }
  }
  if (order.status !== "in_production" && !order.work) return null;
  return (
    <details className="production work-stage">
      <summary>
        生产工序 · {done}/9 · 共 {minutes} 分钟
      </summary>
      <ol className="production-steps" aria-label="生产进度">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === done ? "step" : undefined}>
            <span>{s}</span>
            <small>
              {i < done ? "已完成" : i === done ? "当前工序" : "待进行"}
            </small>
          </li>
        ))}
      </ol>
      {order.status === "in_production" && (
        <>
          {!entries.length && (
            <p>首次登记后，须完成全部工序和交付检查才能转待交付。</p>
          )}
          {done < 9 ? (
            <form
              key={done}
              onSubmit={(e) => {
                e.preventDefault();
                void save(
                  e.currentTarget,
                  (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                    "value",
                  ) === "finish"
                    ? "finish"
                    : "log",
                );
              }}
            >
              <b>当前：{steps[done]}</b>
              <label>
                本次新增工时（分钟）
                <input
                  name="minutes"
                  required
                  type="number"
                  min={0}
                  max={1440}
                  defaultValue={0}
                />
              </label>
              <label>
                加工记录
                <textarea name="note" maxLength={500} />
              </label>
              <button disabled={busy} value="log">
                登记工时与记录
              </button>
              <button disabled={busy} value="finish">
                完成{steps[done]}
              </button>
            </form>
          ) : checked ? (
            <p>交付检查通过，可转待交付。</p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save(e.currentTarget, "check");
              }}
            >
              {["尺寸外观", "结构稳固", "配件包装"].map((c) => (
                <label key={c}>
                  <input type="checkbox" required name="check" value={c} />
                  {c}
                </label>
              ))}
              <button disabled={busy}>确认交付检查</button>
            </form>
          )}
          {done > 0 && (
            <details>
              <summary>登记返工</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(e.currentTarget, "redo");
                }}
              >
                <label>
                  从此工序重新完成后续步骤
                  <select name="step">
                    {steps.slice(0, done).map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  返工原因
                  <input required maxLength={500} name="note" />
                </label>
                <button disabled={busy}>确认返工</button>
              </form>
            </details>
          )}
        </>
      )}
      <p role="status">{message}</p>
      {entries
        .slice()
        .reverse()
        .map((e) => (
          <p key={e.revision}>
            {new Date(e.at).toLocaleString()} · {steps[e.step]} ·{" "}
            {labels[e.action]} · {e.minutes} 分钟 {e.note} {e.checks.join("、")}
          </p>
        ))}
    </details>
  );
}
