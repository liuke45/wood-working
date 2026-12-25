import { useState } from "react";
export function Remnants({
  id,
  order,
  length,
  width,
  busy,
  submit,
}: {
  id: string;
  order: string;
  length: number;
  width: number;
  busy: boolean;
  submit: (form: HTMLFormElement) => Promise<void>;
}) {
  const [count, setCount] = useState(1);
  return (
    <details>
      <summary>登记裁切余料 · 订单 {order.slice(0, 8)}</summary>
      <p>
        每次结清一张已领原板。原板左上角为 (0, 0)，X 沿木纹向右，Y
        向下。填写实测净尺寸和位置（mm）。登记后不可整张退回。
      </p>
      <form
        style={{ display: "block" }}
        onReset={() => setCount(1)}
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <input type="hidden" name="action" value="split" />
        <input type="hidden" name="item_id" value={id} />
        <input type="hidden" name="order_id" value={order} />
        <input type="hidden" name="quantity" value="1" />
        {Array.from({ length: count }, (_, i) => (
          <fieldset key={i}>
            <legend>余料 {i + 1}</legend>
            {(["X", "Y", "长", "宽"] as const).map((k, j) => (
              <label key={k}>
                {k}
                <input
                  type="number"
                  required
                  name={"rest" + i + "_" + j}
                  min={j < 2 ? 0 : 1}
                  max={j % 2 ? width : length}
                  defaultValue={j < 2 ? 0 : undefined}
                />
              </label>
            ))}
          </fieldset>
        ))}
        <button
          type="button"
          disabled={busy || count >= 32}
          onClick={() => setCount(count + 1)}
        >
          添加余料
        </button>
        {count > 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setCount(count - 1)}
          >
            移除最后一块
          </button>
        )}
        <button disabled={busy}>确认余料入库</button>
      </form>
    </details>
  );
}
