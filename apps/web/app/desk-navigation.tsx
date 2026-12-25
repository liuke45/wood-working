import { useState } from "react";
type OrderChoice = { id: string; status: string };
const labels: Record<string, string> = {
  confirmed: "已确认",
  in_production: "制作中",
  ready: "待交付",
  completed: "已完成",
  cancelled: "已取消",
};
const sections = [
  ["客户资料", ".business-customers"],
  ["定制咨询与报价", ".business-inquiries"],
  ["材料库存", "section.inventory"],
  ["订单与流水", ".business-orders"],
  ["用料与排料", ".stock-plan,.mixed,.cuts,.board-options"],
  ["生产工序", ".work-stage"],
  ["成本与毛利", ".costs"],
  ["订单收付", ".payments"],
  ["采购与支出", ".outlays"],
  ["资金对账", ".finance"],
  ["经营月报", ".monthly-report"],
] as const;
const scoped = new Set<string>([
  ".business-orders",
  ".work-stage",
  ".costs",
  ".payments",
]);
export function DeskNavigation({ orders }: { orders: OrderChoice[] }) {
  const [current, set] = useState("");
  const [selected, select] = useState("");
  const [status, notify] = useState("");
  const active = orders.find((o) => o.id === selected);
  function jump(value: string) {
    set(value);
    notify("");
    if (!value) return;
    const root = document.getElementById("business-desk");
    let target = root?.querySelector<HTMLElement>(value);
    if (scoped.has(value)) {
      if (!active && orders.length > 1) {
        notify("请先选择要查看的订单，再进入对应业务。");
        root?.querySelector<HTMLSelectElement>(".order-choice select")?.focus();
        return;
      }
      const id = active?.id ?? orders[0]?.id;
      const article = Array.from(
        root?.querySelectorAll<HTMLElement>("[data-order-id]") ?? [],
      ).find((el) => el.dataset.orderId === id);
      if (article) {
        target =
          value === ".business-orders"
            ? article
            : article.querySelector<HTMLElement>(value);
        if (!target) {
          notify("该订单当前阶段没有这项操作，请查看订单进度。");
          return;
        }
      } else if (value !== ".business-orders") {
        notify("暂无订单，请先确认订单。");
        return;
      }
    }
    if (!target) {
      notify("当前没有可查看的记录，请先登记相应资料。");
      return;
    }
    for (
      let node: HTMLElement | null = target;
      node && node !== root;
      node = node.parentElement
    ) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    const heading =
      target.querySelector<HTMLElement>(
        ":scope > summary,:scope > h4,:scope > h3",
      ) ?? target;
    if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  return (
    <div className="desk-switch">
      {orders.length > 0 && (
        <label className="order-choice">
          当前订单
          <select
            value={active?.id ?? (orders.length === 1 ? orders[0].id : "")}
            onChange={(e) => {
              select(e.target.value);
              notify("");
              set("");
            }}
          >
            {orders.length > 1 && (
              <option value="">选择订单（共 {orders.length} 单）</option>
            )}
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {labels[o.status] ?? o.status} · {o.id}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="desk-links" role="group" aria-label="工作台业务">
        {sections.map(([name, value]) => (
          <button
            type="button"
            key={name}
            aria-pressed={current === value}
            onClick={() => jump(value)}
          >
            {name}
          </button>
        ))}
      </div>
      <label>
        选择业务
        <select value="" onChange={(e) => jump(e.target.value)}>
          <option value="">
            {sections.find((s) => s[1] === current)?.[0] ?? "前往业务"}
          </option>
          {sections.map(([name, value]) => (
            <option key={name} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <span role="status">{status}</span>
    </div>
  );
}
