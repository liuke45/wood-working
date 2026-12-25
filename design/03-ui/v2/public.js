const works = [
  [
    "窗边几",
    "客厅",
    420,
    320,
    480,
    1,
    [
      [320, 700],
      [260, 500],
      [340, 650],
    ],
    2,
    [0, 2, 3],
  ],
  [
    "薄暮床头架",
    "卧室",
    460,
    370,
    560,
    2,
    [
      [360, 700],
      [280, 500],
      [420, 700],
    ],
    2,
    [0, 2, 3],
  ],
  [
    "长岸茶几",
    "客厅",
    920,
    460,
    380,
    1,
    [
      [700, 1300],
      [360, 650],
      [320, 480],
    ],
    1,
    [0, 1, 2, 3],
  ],
  [
    "窄廊花架",
    "玄关",
    680,
    280,
    750,
    2,
    [
      [420, 900],
      [240, 420],
      [600, 1000],
    ],
    3,
    [0, 2, 3],
  ],
  [
    "小满书桌",
    "书房",
    1100,
    560,
    740,
    0,
    [
      [800, 1400],
      [480, 750],
      [680, 800],
    ],
    1,
    [0, 2, 3],
  ],
  [
    "低格书架",
    "书房",
    780,
    300,
    650,
    2,
    [
      [600, 1100],
      [240, 420],
      [500, 1000],
    ],
    4,
    [0, 1, 2, 3],
  ],
];
const woods = [
  "白橡木",
  "黑胡桃木",
  "北美樱桃木",
  "白蜡木",
  "欧洲山毛榉",
  "欧洲赤松",
];
const price = [9800, 16800, 10800, 8500, 6500, 3600],
  joint = ["盲直榫", "透直榫", "浮动榫", "拆装角码"];
const goals = ["隐藏连接", "展示端木纹", "批量定位", "搬家时拆装"];
function product(id = 0) {
  const [, , w, d, h, n] = works[id];
  return { id, w, d, h, n, m: 0, j: 0 };
}
function dims(x) {
  return `${x.w} × ${x.d} × ${x.h} mm`;
}
function spec(x) {
  return `${works[x.id][0]}　${dims(x)}<br>${woods[x.m]}　${x.n ? x.n + " 层板" : "无层板"}　${joint[x.j]}`;
}
function model(x, explode = false, line = false) {
  return `<canvas width="1300" height="1300" role="img" aria-label="${spec(x).replace("<br>", " ")}${explode ? " 拆解" : ""}" data-shape="${[x.id, x.w, x.d, x.h, x.n, x.m, +explode, +line]}"></canvas>`;
}
function grain(m) {
  return `<i class="grain" style="background-image:url(assets/${m}.webp)"></i>`;
}
function toggle(label, on, action) {
  return `<button class="toggle" data-do="${action}" role="switch" aria-checked="${on}">${label}<i></i></button>`;
}
function timber(m) {
  return `<div class="woodpick">${[0, 1].map((i) => `<button data-do="wood:${i}" aria-pressed="${m === i}">${grain(i)}${woods[i]}${i === m ? icon("tick") : ""}</button>`).join("")}</div>`;
}
function hero() {
  const x = s.hero;
  return `<div class="hero"><div class="intro">
 <div class="caption"><i></i>窗边几<span>概念设计</span></div>
 <h1>给窗边留一张小几</h1><p>${x.n ? "把书放在下层，桌面留给一杯茶。" : "留出下方空间，让桌面更轻巧。"}</p>
 <div class="size">${icon("ruler")}${dims(x)}<small>宽 × 深 × 高</small></div>
 ${timber(x.m)}<div class="pairSwitch">${toggle("下层板", !!x.n, "shelf")}${toggle("显示尺寸", s.measure, "measure")}</div>
 ${btn("带入自由设计", "carry", "primary wide", icon("pencil"))}</div>
 <div class="room ${s.loading ? "loading" : ""} ${s.failed ? "alt" : ""}">${s.loading ? "<b>正在载入窗边几…</b>" : model(x, false, s.failed)}
 ${s.measure ? '<span class="dim dx">宽 420 mm</span><span class="dim dy">高 480 mm</span><span class="dim dz">深 320 mm</span>' : ""}
 ${s.failed ? `<div class="fallback">三维暂不可用，已显示静态示意图 ${btn("重试", "retryModel")}</div>` : ""}</div></div>`;
}
function gallery() {
  return `<div class="between"><h2>家具图录</h2><div class="tabs">${["全部", "客厅", "卧室", "玄关", "书房"].map((t, i) => tab(t, "space:" + i, i === s.space)).join("")}</div></div>
 <div class="gallery">${works
   .map(([name, space], i) => {
     const x = product(i);
     return !s.space || space === ["", "客厅", "卧室", "玄关", "书房"][s.space]
       ? `<button class="piece" data-do="work:${i}"><div>${model(x)}<small>概念设计</small></div><strong>${name}<small>${space}</small></strong><span>${dims(x)}</span><em>开始设计 ${icon("pencil")}</em></button>`
       : "";
   })
   .join("")}</div>`;
}
function parts(x) {
  const { id, w, d, h, n, m, j } = x,
    t = id === 4 ? 38 : 32,
    f = id === 2 ? 54 : id === 5 ? 34 : 44;
  const rows = [
    [id === 5 ? "顶板" : id === 4 ? "桌面" : "面板", 1, w, d, 24],
    id === 5 ? ["侧板", 2, h - 24, d - 24, 24] : ["腿", 4, h - 24, t, t],
    ["长围板", 2, w - 104, f, 17],
    ["短围板", 2, d - 104, f, 17],
  ];
  if (n)
    rows.push(
      ["层板", n, w - 54, d - 106, 18],
      ["托枨", n * 2, d - 104, 28, 20],
    );
  if (id === 4 && n) rows.push(["置物板支架", 2, d - 80, 24, 24]);
  const vol =
      (rows.reduce((sum, [, a, b, c, d]) => sum + a * b * c * d, 0) * 1.15) /
      1e9,
    fee = [0, 0, 16, 144][j];
  return {
    rows,
    volume: vol.toFixed(4),
    fee,
    total: Math.ceil(vol * price[m] + fee),
  };
}
function jointView(k, j, m = 0) {
  const angle = j === 3,
    loose = k === 0,
    tight = k === 2,
    offset = loose ? 0 : tight ? 82 : 180;
  const prefix = `p${j}${k}`;
  return `<svg viewBox="0 0 600 390" class="join" role="img" aria-label="${joint[j]} · ${loose ? "分离" : tight ? "受阻" : "合拢"}剖面">
 <defs><pattern patternUnits="userSpaceOnUse" width="620" height="390" id="${prefix}"><image href="assets/${m}.webp" width="620" height="390" preserveAspectRatio="xMidYMid slice"/></pattern></defs>
 <g stroke="#5e452d" stroke-width="1.4" fill="url(#${prefix})">
 <path d="M390 52h150v285H390z"/><path d="M540 52l28 -16v283l-28 18" fill="#96704d"/><path d="M390 52l28 -16h150l-28 16z"/>
 ${angle ? "" : `<path fill="#563c28" d="M390 169H${j === 1 ? 540 : 490}v48H390z"/>`}
 <g transform="translate(${offset})"><path d="M24 124H210V260H24z"/>
 ${angle ? '<path fill="#acb0a7" d="M130 260h80v64h-14v-50h-66z"/><circle fill="#61665d" cx="157" cy="267" r="5"/><circle fill="#61665d" cx="203" cy="297" r="5"/>' : `<rect x="${j === 2 ? 156 : 210}" y="${tight ? 165 : 169}" width="${[96, 150, 150][j]}" height="${tight ? 56 : 48}" fill="${tight ? "#bd7046" : j === 2 ? "#efce93" : "#bd9063"}"/>`}</g></g>
 <g stroke="${tight ? "#894721" : "#303e33"}" fill="none" stroke-width="2"><path d="M${210 + offset} 134V38H120M480 215v144h-25"/><path d="M${angle ? 203 + offset : 258 + offset} ${angle ? 305 : 196}V${angle ? 346 : 310}H${110 + offset}"/><path d="M230 104h112l-10 -6m10 6-10 6"/></g>
 <g font-size="23" fill="#303e33"><text x="60" y="46">${angle ? "围板" : "榫肩"}</text><text x="${(angle ? 0 : 53) + offset}" y="${angle ? 354 : 318}">${angle ? "拆装角码" : j === 2 ? "榫片" : "榫头"}</text><text x="397" y="368">${angle ? "桌腿" : "榫眼"}</text><text x="238" y="90">${angle ? "贴合方向" : "插入方向"}</text></g></svg>`;
}
function design() {
  const x = s.x,
    work = works[x.id],
    { volume, total } = parts(x);
  return `<div class="between"><div class="name"><h2>自由设计</h2>${select(
    "work",
    works.map((r) => r[0]),
    x.id,
    "作品",
  )}</div>${btn("恢复原款", "reset", "plain", icon("reset"))}</div>
 <div class="designGrid"><div class="designModel">
 <div class="stage">${s.closeup ? jointView(0, x.j, x.m) : model(x, s.explode, s.failed)}<span class="legend">${dims(x)}</span>
 ${s.failed ? `<div class="fallback">静态示意图 ${btn("重新加载", "retryModel")}</div>` : s.closeup || s.explode ? "" : btn("连接", "detail", "pin", icon("plus"))}</div>
 <div class="tools">${[
   ["整体", "whole", "cube"],
   ["拆解", "split", "split"],
   ["连接特写", "detail", "zoom"],
   ["旋转", "rotate", "rotate"],
   ["复位", "resetView", "reset"],
 ]
   .map(
     ([l, k, i], n) =>
       `<button ${s.failed ? "disabled" : ""} aria-pressed="${[!s.explode && !s.closeup, s.explode, s.closeup, false, false][n]}" data-do="${k}">${icon(i)}${l}</button>`,
   )
   .join("")}</div>
 ${s.closeup ? btn("返回整件", "whole", "line") : ""}</div>
 <div class="params"><div class="between"><h3>外形尺寸</h3><small>单位 mm</small></div>
 ${["w", "d", "h"]
   .map((k, i) => {
     const [min, max] = work[6][i],
       label = ["宽度", "深度", "高度"][i];
     return `<div class="param"><label for="num${k}">${label}</label><input type="range" aria-label="调整${label}" data-size="${k}" min="${min}" max="${max}" value="${x[k]}"><div class="number"><input type="number" step="1" min="${min}" max="${max}" id="num${k}" data-size="${k}" aria-invalid="${s.error === k}" value="${s.error === k ? s.draft : x[k]}">mm</div><small class="${s.error === k ? "warn" : ""}">${s.error === k ? label + "需在 " : ""}${min}–${max} mm${s.error === k ? " 之间" : ""}</small></div>`;
   })
   .join("")}
 <div class="field">木种<div class="sample">${grain(x.m)}${select("species", woods, x.m, "木种")}</div></div>
 <div class="field">层板<div class="stepper">${btn("−", "minus", "", "", !x.n)}${x.n} 层${btn("＋", "plus", "", "", x.n >= work[7])}</div></div>
 <div class="field">连接目标${select("goal", goals, s.goal, "连接目标")}</div>
 <div class="field">连接方式${select("joint", joint, x.j, "连接方式", work[8])}</div>
 <small>${!work[8].includes(s.goal) ? "此款不支持该目标，已选用盲直榫。" : ["外侧保留完整木纹，榫头藏在腿内。", "榫头穿透桌腿，可见端面。", "独立榫片便于批量定位。", "拆装前先松开螺栓。"][x.j]}</small></div></div>
 <div class="summary between"><div>示例材料预算　<strong>¥${total}</strong>　${volume} m³<small>含 15% 余量，不含工时、运费与涂装。</small></div><div class="actions">${btn("查看用料", "bill", "plain", icon("list"))}${btn("保存方案", "save", "primary", icon("save"), !!s.error)}${btn("定制咨询", "ask", "line", "", !!s.error)}</div></div>
 ${s.savedMsg ? notice("已保存到我的方案。", "查看方案", "open:C01") : ""}${btn("返回家具图录", "open:A02", "plain")}`;
}
function bill() {
  const x = s.x,
    { rows, volume, fee, total } = parts(x);
  return `<div class="between"><h2>零件清单</h2>${btn("返回自由设计", "open:A03", "plain", icon("pencil"))}</div>
 <div class="receipt"><div class="tiny">${model(x)}</div><p>${spec(x)}</p>${btn(x.n ? "去掉层板" : "加上层板", "billShelf", "line")}</div>
 ${btn(s.fold ? "展开清单 ＋" : "收起清单 −", "fold", "plain")}
 ${s.fold ? "" : `<table class="parts"><thead><tr><th>部件</th><th>数量</th><th class="mobile">长 × 宽 × 厚 (mm)</th><th>长 mm</th><th>宽 mm</th><th>厚 mm</th></tr></thead><tbody>${rows.map(([name, n, ...v]) => `<tr><td>${name}</td><td>${n} 件</td><td class="mobile">${v.join(" × ")}</td>${v.map((a) => `<td>${a}</td>`).join("")}</tr>`).join("")}</tbody></table>`}
 <div class="summary between"><div>${volume} m³　${woods[x.m]} ${money(price[x.m])}/m³　连接费 ${money(fee)}<small>含 15% 余量，不含工时、运费与涂装。</small></div><div>示例材料预算　<strong>${money(total)}</strong></div></div>
 <p>概念尺寸，制作前请复核。围板为肩间净长，未计榫头、桌面固定件和加工余量。</p>
 <div class="actions">${btn("下载 CSV", "csv", "line", icon("down"))}${btn("打印 / 存为 PDF", "print", "line")}${btn("保存方案", "saveList", "primary")}</div>`;
}
function consultation() {
  return `<div class="between"><h2 id="dialogTitle">定制需求单</h2>${btn("关闭 ×", "close", "plain")}</div>
 <div class="receipt"><div class="tiny">${model(s.x)}</div><p>${spec(s.x)}</p></div>
 <label>补充要求<textarea data-key="wish" rows="4" maxlength="5000">${esc(s.wish)}</textarea></label>
 ${s.sent ? notice("咨询已保存到本账户工作台", "查看咨询", "consult") : s.sendFail ? notice("未能保存咨询，已保留补充要求。", "重试", "send", true) : `<p>${s.auth ? "提交后仅保存在本账户工作台。" : "登录后可提交到本账户工作台。"}下载后可自行发送给工作室。</p>`}
 <div class="actions">${btn("下载需求单", "download", "line", icon("down"))}${s.sent || s.sendFail ? "" : btn(s.auth ? "提交到云端工作台" : "登录后提交", s.auth ? "send" : "askLogin", "primary")}</div>`;
}
