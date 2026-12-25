import type { Design } from "./design";
import { orderBillV1 } from "./order-bom-v1";
import type { StockItem } from "./api-client";

function key(name: string) {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s/g, "")
    .replace(/[x*]/g, "×")
    .replace(/毫米$/, "mm");
}
export function plan(
  design: Design,
  orderId: string,
  items: StockItem[],
  bill = orderBillV1(design),
) {
  const { parts, hardware, wood } = bill;
  const needs = new Map<
    string,
    {
      label: string;
      name: string;
      unit: string;
      kind: string;
      quantity: number;
    }
  >();
  for (const [label, n, x, y, z] of parts) {
    const name = wood + " " + x + "×" + y + "×" + z + " mm";
    const old = needs.get(name);
    needs.set(name, {
      name,
      label: old ? old.label + "、" + label : label,
      kind: "木材",
      unit: "件",
      quantity: n + (old?.quantity ?? 0),
    });
  }
  if (hardware)
    needs.set(hardware.name, { ...hardware, label: "连接件", kind: "五金" });
  return Array.from(needs.values(), (need) => {
    const matches = items.filter(
      (i) =>
        i.kind === need.kind &&
        i.unit === need.unit &&
        key(i.name) === key(need.name),
    );
    let held = 0,
      available = 0;
    for (const item of matches) {
      available += item.available;
      for (const e of item.entries) {
        if (e.order_id !== orderId) continue;
        if (e.action === "reserve") held += e.quantity;
        if (e.action === "release" || e.action === "issue") held -= e.quantity;
      }
    }
    let remaining = Math.max(0, need.quantity - held);
    const picks = [];
    for (const item of matches) {
      const quantity = Math.min(remaining, item.available);
      if (quantity > 0) {
        picks.push({ item, quantity });
        remaining -= quantity;
      }
    }
    return { ...need, held, available, shortage: remaining, picks };
  });
}
