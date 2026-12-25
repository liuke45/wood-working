import type { Design } from "./design";
// 历史咨询按第一版规则计算；升级时保留本文件。
export function orderBillV1(state: Design) {
  const { w, d, h, shelves, joint } = state;
  const frameThickness =
    state.kind === "coffee-table" ? 54 : state.kind === "bookcase" ? 34 : 44;
  const legThickness =
    state.kind === "desk" ? 38 : state.kind === "bookcase" ? 42 : 32;
  const topName =
    state.kind === "bookcase"
      ? "顶板"
      : state.kind === "desk"
        ? "桌面"
        : "面板";
  const supportName = state.kind === "bookcase" ? "侧板" : "腿";
  const parts: [string, number, number, number, number][] = [
    [topName, 1, w, d, 24],
    ...(state.kind === "bookcase"
      ? []
      : [
          [supportName, 4, h - 24, legThickness, legThickness] as [
            string,
            number,
            number,
            number,
            number,
          ],
        ]),
    ["长围板", 2, w - 104, frameThickness, 17],
    ["短围板", 2, d - 104, frameThickness, 17],
  ];
  if (shelves)
    parts.push(
      ["层板", shelves, w - 54, d - 106, 18],
      ["托枨", 2 * shelves, d - 104, 28, 20],
    );
  if (state.kind === "bookcase") parts.push(["侧板", 2, h - 24, d - 24, 24]);
  if (state.kind === "desk" && shelves)
    parts.push(["置物板支架", 2, d - 80, 24, 24]);
  const hardware =
    joint === 3
      ? { name: "拆装角码", quantity: 8, unit: "套", cost: 144 }
      : joint === 2
        ? { name: "浮动榫片", quantity: 8, unit: "枚", cost: 16 }
        : null;
  return {
    parts,
    hardware,
    wood: [
      "白橡木",
      "黑胡桃木",
      "北美樱桃木",
      "白蜡木",
      "欧洲山毛榉",
      "欧洲赤松",
    ][state.species],
  };
}
