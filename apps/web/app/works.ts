export type WorkKind =
  | "side-table"
  | "bedside"
  | "coffee-table"
  | "plant-stand"
  | "desk"
  | "bookcase";
export type Work = {
  name: string;
  space: string;
  kind: WorkKind;
  w: number;
  d: number;
  h: number;
  shelves: number;
  maxShelves: number;
  limits: { w: [number, number]; d: [number, number]; h: [number, number] };
  joints: number[];
  structure: string;
  safety: string;
  note: string;
};
export const works: Work[] = [
  {
    name: "窗边几",
    space: "客厅",
    kind: "side-table",
    w: 420,
    d: 320,
    h: 480,
    shelves: 1,
    maxShelves: 2,
    limits: { w: [320, 700], d: [260, 500], h: [340, 650] },
    joints: [0, 2, 3],
    structure: "四腿、桌面、围板与可拆层板",
    safety: "靠窗使用时预留开窗和走动空间。",
    note: "下层放书，上层留给杯子。移去层板，窗边也能多一点留白。",
  },
  {
    name: "薄暮床头架",
    space: "卧室",
    kind: "bedside",
    w: 460,
    d: 370,
    h: 560,
    shelves: 2,
    maxShelves: 2,
    limits: { w: [360, 700], d: [280, 500], h: [420, 700] },
    joints: [0, 2, 3],
    structure: "双层开放格、四腿与后侧防落物挡条",
    safety: "床边使用需确认插座、床垫和走道位置。",
    note: "双层开放收纳，常读的书和充电线分开放。",
  },
  {
    name: "长岸茶几",
    space: "客厅",
    kind: "coffee-table",
    w: 920,
    d: 460,
    h: 380,
    shelves: 1,
    maxShelves: 1,
    limits: { w: [700, 1300], d: [360, 650], h: [320, 480] },
    joints: [0, 1, 2, 3],
    structure: "低矮桌面、加厚围板与单层下置层板",
    safety: "先用纸胶带确认沙发前通行宽度，避免磕碰腿部。",
    note: "低矮的长桌面，适合沙发前方。先量好过道再调进深。",
  },
  {
    name: "窄廊花架",
    space: "玄关",
    kind: "plant-stand",
    w: 680,
    d: 280,
    h: 750,
    shelves: 2,
    maxShelves: 3,
    limits: { w: [420, 900], d: [240, 420], h: [600, 1000] },
    joints: [0, 2, 3],
    structure: "窄进深立架、三层可调层板与墙面固定预留",
    safety: "高度超过 750 mm 时应考虑墙面防倾倒固定。",
    note: "窄进深适合靠墙陈列。高窄家具需另行设计防倾倒固定。",
  },
  {
    name: "小满书桌",
    space: "书房",
    kind: "desk",
    w: 1100,
    d: 560,
    h: 740,
    shelves: 0,
    maxShelves: 1,
    limits: { w: [800, 1400], d: [480, 750], h: [680, 800] },
    joints: [0, 2, 3],
    structure: "桌面、四腿、围板与可选上层置物板",
    safety: "桌高需和座椅、手肘高度一起复核，不作为人体工学结论。",
    note: "桌下留出腿部空间，按座椅与手肘高度选择桌高。",
  },
  {
    name: "低格书架",
    space: "书房",
    kind: "bookcase",
    w: 780,
    d: 300,
    h: 650,
    shelves: 2,
    maxShelves: 4,
    limits: { w: [600, 1100], d: [240, 420], h: [500, 1000] },
    joints: [0, 1, 2, 3],
    structure: "双侧板、背部防倾倒预留与多层净距",
    safety: "高于 750 mm 时应固定到墙面，层板不得替代承重计算。",
    note: "横向收纳绘本与杂志。层板净距会随总高变化。",
  },
];
