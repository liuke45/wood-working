import { orderBillV1 } from "./order-bom-v1";
import { works } from "./works";
import { joints, species } from "./knowledge";
export const connections = [...joints.map((row) => String(row[0])), "拆装角码"];
export const goals = [
  ["隐藏连接", 0, "希望腿外侧保留完整木纹，先在余料上验证孔深。"],
  ["搬家时拆装", 3, "可从桌架内侧松开螺栓，拆装时保留预埋螺母。"],
  ["展示端木纹", 1, "榫端在腿外露出，邻面榫眼需错层或避让。"],
  ["批量定位", 2, "统一基准面开槽，用独立榫片定位。"],
] as const;
export const dimensions = [
  ["w", "宽度", 320, 1300],
  ["d", "深度", 260, 750],
  ["h", "高度", 340, 850],
] as const;
export function limits(index: number) {
  return works[index]?.limits ?? works[0].limits;
}
export function workJoints(index: number) {
  return works[index]?.joints ?? works[0].joints;
}
export function recommendedJoint(index: number, goal: number) {
  const preferred = goals[goal]?.[1] ?? 0;
  const allowed = workJoints(index);
  return allowed.includes(preferred) ? preferred : allowed[0];
}
export function original(
  index = 0,
  species = 0,
  shelves = works[index].shelves,
) {
  const { w, d, h } = works[index];
  return {
    index,
    kind: works[index].kind,
    w,
    d,
    h,
    species,
    shelves: Math.min(shelves, works[index].maxShelves),
    joint: 0,
    goal: 0,
  };
}
export type Design = ReturnType<typeof original>;
export function describe({
  index,
  w,
  d,
  h,
  species: i,
  shelves,
  joint,
}: Design) {
  return `${works[index].name} · ${w} × ${d} × ${h} mm · ${species[i][0]} · ${shelves} 层板 · ${connections[joint]}`;
}
export const exampleRates = [9800, 16800, 10800, 8500, 6500, 3600];
export function estimate(
  state: Design,
  materialRates?: Record<number, number>,
) {
  const { parts, hardware } = orderBillV1(state);
  const { joint } = state;
  const rate = (materialRates ?? exampleRates)[state.species];
  const volume =
    (parts.reduce((sum, [, n, x, y, z]) => sum + n * x * y * z, 0) / 1e9) *
    1.15;
  const price = Math.ceil(volume * rate + (hardware?.cost ?? 0));
  const total = `木料 ${volume.toFixed(4)} m³　约 ¥${price}`;
  const note = `木料示例单价 ¥${rate}/m³；${joint === 3 ? "拆装角码 8 套 ¥144" : joint === 2 ? "浮动榫片 8 枚 ¥16" : "一体榫无独立连接件"}。围板为肩间净长，未计榫头、桌面固定件和加工余量。概念尺寸需试制后复核。`;
  const heading = ["部件", "数量", "长 mm", "宽 mm", "厚 mm"];
  const csv = [
    describe(state),
    heading,
    ...parts,
    total,
    note,
    "非生产开料图",
  ].join("\r\n");
  return { heading, parts, total, note, csv, hardware };
}
export function download(filename: string, text: string) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
