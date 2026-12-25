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
const checkNames = ["尺寸外观", "结构稳固", "配件包装"];
const sheetData = [
  [1200, 600, 24, [["面板 1", 0, 0, 420, 320]]],
  [600, 300, 18, [["层板 1", 0, 0, 366, 214]]],
  [
    600,
    220,
    17,
    [
      ["长围板 1", 0, 0, 316, 44],
      ["短围板 1", 319, 0, 216, 44],
      ["长围板 2", 0, 47, 316, 44],
      ["短围板 2", 319, 47, 216, 44],
    ],
  ],
];
function initFactory(id, f) {
  const cut = id === "C05" ? f : 0,
    job = id === "C06" ? f : 0,
    cost = id === "C07" ? f : 0;
  s.cut = {
    tab: cut >= 6 ? 1 : 0,
    sheet: 0,
    edit: cut === 1,
    defect: [800, 50, 160, 110],
    saved: [2, 3, 4].includes(cut),
    reserved: cut === 3,
    old: cut === 5,
    conflict: cut === 4,
    rem: [
      [480, 350, 300, 200],
      [cut === 7 ? 650 : 800, 350, 300, 200],
    ],
    split: cut === 8,
  };
  if (id === "C06") s.stage = job === 0 ? 0 : job === 7 ? 2 : 1;
  if (id === "C07") {
    s.stage = cost === 4 ? 5 : 3;
    if (s.stage === 5) s.beforeCancel = 2;
  }
  const done =
    id === "C07" || job === 6 || job === 7
      ? 9
      : job === 5
        ? 7
        : job >= 3
          ? 1
          : 0;
  s.job = {
    batch: id === "C07" || job > 0,
    issued: id === "C07" || job >= 3 ? 5 : job ? 3 : 0,
    qty: job === 2 ? 5 : job === 0 ? 3 : 2,
    done,
    mins: done === 9 ? 480 : done === 7 ? 450 : done ? 15 : 0,
    add: 15,
    tracked: !!done,
    checked: job === 7 || id === "C07",
    checks: [0, 1, 2].map(() => job === 7 || id === "C07"),
    reason: "右后腿接缝需重新贴合",
    step: "组装",
    redo: done >= 7 ? 1 : 0,
    notes: "",
    blocked: job === 4,
    history:
      done >= 7
        ? ["组装返工 · 右后腿接缝需重新贴合", "已完成首轮质检 · 累计 450 分钟"]
        : done
          ? ["备料 · 15 分钟 · 已完成"]
          : [],
  };
  if (id === "C07") s.returned = 1;
  const j = s.job;
  if (j.batch) s.event1 = "分批开工，保留预留";
  if (j.done && j.done < 9) j.step = steps[j.done - 1];
  if (j.done === 1) j.reason = "尺寸需重新核对";
  if (j.done === 9) j.history.unshift("已重新完成组装与质检 · 30 分钟");
  s.cut.revision = s.cut.saved ? 1 : 0;
  s.cut.applied = [...s.cut.defect];
  s.cost = {
    price: cost === 1 ? "" : "12.50",
    hourly: 96,
    manual: 30,
    finish: 240,
    freight: 100,
    extra: 400,
    credit: cost === 2 ? 18 : id === "C07" ? 10 : 0,
    split: id === "C07" ? 1 : 0,
    saved: id === "C07" && [0, 4].includes(cost),
  };
  if (job === 8 || cost === 3) s.conflict = id;
}
const overlaps = (a, b) =>
  a[0] < b[0] + b[2] &&
  b[0] < a[0] + a[2] &&
  a[1] < b[1] + b[3] &&
  b[1] < a[1] + a[3];
const outside = (a) =>
  a.some((n) => !Number.isInteger(n) || n < 0) ||
  !a[2] ||
  !a[3] ||
  a[0] + a[2] > 1200 ||
  a[1] + a[3] > 600;
function cutError(c) {
  if (!c.tab)
    return outside(c.defect) || overlaps(c.defect, [0, 0, 423, 323])
      ? "避让区须在板内，与面板至少间隔 3 mm。"
      : "";
  if (c.rem.some(outside))
    return "坐标须为非负整数，长宽为正整数且不能超出原板。";
  if (c.rem.some((r, i) => c.rem.slice(i + 1).some((b) => overlaps(r, b))))
    return "余料重叠，整批未入库。请修改坐标后重试。";
  return c.rem.reduce((n, r) => n + r[2] * r[3], 0) >= 720000
    ? "余料不能占满原板。"
    : "";
}
function slab(c) {
  const i = c.tab ? 0 : c.sheet,
    [w, h, t, cuts] = sheetData[i];
  const shapes = [],
    labels = [];
  function box([x, y, l, b], label, fill = "#dae4cece", stroke = "#405646") {
    if (l <= 0 || b <= 0) return;
    shapes.push(
      `<rect x="${x}" y="${y}" width="${l}" height="${b}" fill="${fill}" stroke="${stroke}" stroke-width="3"/>`,
    );
    if (label)
      labels.push(
        `<text x="${x + l / 2}" y="${y + b / 2}" font-size="${Math.min(w / 24, b / 2, l / 3)}" text-anchor="middle" dominant-baseline="central" fill="#293e30">${label}</text>`,
      );
  }
  if (c.tab) {
    c.rem.forEach((r, j) => box(r, "余 " + (j + 1)));
    c.rem.forEach((r, j) => {
      for (const other of c.rem.slice(j + 1)) {
        if (!overlaps(r, other)) continue;
        const x = Math.max(r[0], other[0]),
          y = Math.max(r[1], other[1]);
        const right = Math.min(r[0] + r[2], other[0] + other[2]);
        const bottom = Math.min(r[1] + r[3], other[1] + other[3]);
        box([x, y, right - x, bottom - y], "", "url(#avoid)", "#894721");
      }
    });
  } else {
    cuts.forEach(([name, ...r]) => box(r, name));
    if (!i) box(c.defect, "", "url(#avoid)", "#894721");
  }
  return `<div class="between"><b>0${i + 1}　白橡木 · ${w} × ${h} × ${t} mm</b><small>顺纹方向 ⟶</small></div><svg class="slab" viewBox="0 0 ${w} ${h}" role="img" aria-label="第 ${i + 1} 张板的${c.tab ? "实测余料" : "零件排布"}，坐标见下方"><defs><pattern id="avoid" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="#f9ead7"/><path stroke="#894721" stroke-width="5" d="M0 0V18"/></pattern></defs>${shapes.join("")}${labels.join("")}</svg><div class="cutLabel"><i></i>${c.tab ? "实测余料" + (shapes.length > c.rem.length ? "<i></i>重叠区" : "") : `排入零件${i ? "" : "<i></i>避让区"}`}　左上角为原点 · 单位 mm</div>`;
}
function cutView() {
  const c = s.cut,
    err = cutError(c),
    coords = (r, key) =>
      inputs(
        ...r.map((n, i) =>
          field(["起点 X", "起点 Y", "顺纹长", "宽"][i], key + "-" + i, n),
        ),
      );
  const tabs = switches(["库存混排", "裁切余料"], c.tab, "cutTab");
  if (c.tab) {
    const merged = {};
    for (const r of c.rem) {
      const key = `${r[2]} × ${r[3]} × 24 mm`;
      merged[key] = (merged[key] || 0) + 1;
    }
    return (
      tabs +
      spread(
        `<h3>已领原板 · 01</h3>${slab(c)}<p>单独按实测位置登记。原板已领 1 张，已退 0 张，已裁 ${+c.split} 张。</p>${row("原规格可退", c.split ? "0 张" : "1 张")}${jumpTo("C03", "返回材料库存")}`,
        c.split
          ? `<h3>余料已入库</h3>${notice("原板结清 1 张，同规格余料已合并。")}${Object.entries(
              merged,
            )
              .map(([k, n]) => row("白橡木", n + " 张", k))
              .join("")}<p>原板保留全额成本，余料价值在核算时手填抵扣。</p>`
          : `<h3>登记多块余料</h3><small>同一张原板 · 1–32 块 · 保留木种和厚度</small>${err ? warning(err) : ""}${c.rem.map((r, i) => `<div class="between"><b>余料 ${i + 1}</b>${c.rem.length > 1 ? bBtn("移除", "remove" + i, "plain") : ""}</div>${coords(r, "rem-" + i)}`).join("")}${actions(bBtn("添加一块", "append", "line", c.rem.length >= 32), primary("确认余料入库", "split", !!err))}`,
      )
    );
  }
  const [, , , cuts] = sheetData[c.sheet];
  const summary = c.old
    ? warning("旧单缺少冻结清单，仅供复算，不能保存或预留。")
    : c.conflict
      ? notice("可用量已变，整批未预留。", "重新核对", "biz:reloadPlan", true)
      : c.saved
        ? notice(
            `开料单第 ${c.revision} 版已保存，${c.reserved ? "本单共留 3 张。" : "尚需补留 2 张。"}`,
          )
        : "";
  return (
    tabs +
    summary +
    spread(
      `${switches(["01 面板", "02 层板", "03 围板"], c.sheet, "sheet")}${slab(c)}${cuts.map(([n, x, y, l, w]) => row(n, `${l} × ${w} mm`, `X ${x}　Y ${y}`)).join("")}${actions(bBtn("导出本板 CSV", "sheetCSV"), jumpTo("C03", "材料库存"))}`,
      `<h3>${c.edit ? "编辑避让区" : "整单试排"}</h3>${c.edit ? `<p>第 01 板对应的库存行共用一处矩形避让区。</p>${coords(c.defect, "defect")}${err ? warning(err) : ""}${primary("应用并重排", "applyDefect", !!err)}` : `<small>顺纹 · 锯缝 3 mm · 单边余量 0 mm</small>${sheetData.map(([l, w, t], i) => row(`${l} × ${w} × ${t} mm`, `${i === 0 || c.reserved ? 1 : 0} / 1 张`, `库存 ${[2, 3, 1][i]} 张 · 本单已留 / 需要`)).join("")}${warning("已排入 6 件，另备腿 4 件（32 mm）、托枨 2 件（20 mm）。")}<small>坐标供复核，实际锯切顺序需另定。</small>${actions(bBtn("编辑避让区", "editDefect"), c.saved ? primary(c.reserved ? "已补齐预留" : "补差预留 2 张", "reservePlan", c.reserved || c.conflict) : primary("保存开料单", "savePlan", c.old))}`}`,
    )
  );
}
const actualIssue = () =>
  s.job.batch ? s.job.issued : s.stage && !(s.stage === 5 && s.early) ? 7 : 0;
function jobView() {
  const j = s.job,
    k = s.stage,
    issue = actualIssue(),
    left = k < 2 ? 7 - issue : 0,
    stock = 10 - issue + s.returned,
    invalid = !Number.isInteger(j.qty) || j.qty < 1 || j.qty > left,
    locked = s.conflict === "C06";
  const progress = `<h3>生产进度　${j.done} / 9</h3><ol class="workSteps">${steps.map((l, i) => `<li class="${i < j.done ? "complete" : i === j.done && k === 1 ? "current" : ""}">0${i + 1}　${l}<span>${i < j.done ? "✓ 已完成" : i === j.done && k === 1 ? "当前工序" : "未完成"}</span></li>`).join("")}</ol>`;
  const form = !k
    ? `<h3>选择开工方式</h3><p>分批开工保留 7 张预留。一次领用会立即扣减 7 张在库。</p>${actions(primary("分批开工", "startBatch"), bBtn("一次领用", "startAll"))}`
    : k !== 1
      ? `<h3>${stages[k]} · 领料已关闭</h3>${notice(`剩余预留已释放，累计实领 ${issue} 张。`)}${actions(jumpTo("C04", "返回订单"), jumpTo("C07"))}`
      : `<h3>${j.done === 9 ? "交付检查" : `0${j.done + 1}　${steps[j.done]}`}</h3>${j.blocked ? warning("交付已拦截。需完成九道工序及三项检查，预留仍保留。") : ""}${j.done < 9 ? `${inputs(field("新增工时 · 分钟", "job-add", j.add), field("加工记录", "job-notes", j.notes, "text"))}${actions(primary("完成本步", "finish", locked || !Number.isInteger(j.add) || j.add < 0 || j.add > 1440), bBtn("只记工时与记录", "logWork", "line", locked || !Number.isInteger(j.add) || j.add < 0 || j.add > 1440 || (!j.add && !j.notes.trim())))}<p>首次登记后，交付前须完成全部工序及检查。单次 0–1440 分钟。</p>` : j.checked ? notice("三项检查全部通过。") : checkNames.map((l, i) => `<label><input type="checkbox" data-biz="check-${i}" ${j.checks[i] ? "checked" : ""}>${l}</label>`).join("") + primary("确认交付检查", "checked", !j.checks.every(Boolean))}${j.done ? `<h3>返工</h3>${pick("从此步重新制作", "job-step", steps.slice(0, j.done), j.step)}${field("返工原因 · 必填", "job-reason", j.reason, "text")}${bBtn("确认返工", "redo", "line", locked || !j.reason.trim())}` : ""}<p>转待交付将释放剩余 ${left} 张预留。</p>${actions(bBtn("转待交付", "ready", "line", locked), jumpTo("C04", "返回订单"))}`;
  return (
    sumRow(
      ["本单剩余预留", left + " 张"],
      ["在库", stock + " 张"],
      ["可用", stock - left + " 张"],
      ["累计工时", j.mins + " 分钟"],
    ) +
    spread(
      `<div class="between"><h3>白蜡木板 18 mm</h3><span class="badge">${stages[k]}</span></div>${row("累计实领", issue + " 张", `已退 ${s.returned} 张 · 原规格可退 ${issue - s.returned - s.cost.split} 张`)}${k === 1 && left ? `${field("本次领料 · 张", "job-qty", j.qty)}${invalid ? warning("请输入正整数，最多可领 " + left + " 张。") : ""}${primary("登记领料", "issue", invalid)}` : ""}${progress}<div class="eventList">${j.history.map((e) => row(esc(e), "")).join("")}</div>`,
      form,
    )
  );
}
function metrics(c = s.cost) {
  const net = actualIssue() - s.returned,
    price = cents(c.price),
    credit = cents(c.credit),
    material = net * price - credit,
    labor = Math.round(
      ((s.job.mins + Number(c.manual)) * cents(c.hourly)) / 60,
    ),
    values = [
      material,
      labor,
      cents(c.finish),
      cents(c.freight),
      cents(c.extra),
    ],
    total = values.reduce((a, b) => a + b, 0),
    budget = s.fees.slice(0, 5).reduce((a, b) => a + b, 0) * 100;
  const error =
    ["price", "hourly", "finish", "freight", "extra", "credit", "manual"].some(
      (k) =>
        c[k] === "" ||
        c[k] < 0 ||
        c[k] > 1000000 ||
        Math.abs(c[k] * 100 - cents(c[k])) > 1e-6,
    ) || !Number.isInteger(+c.manual)
      ? "请补齐非负金额（最多两位小数）及整数分钟。"
      : credit > price * c.split
        ? "抵扣上限为已裁原板成本 " + yuan(price * c.split) + "。"
        : "";
  return {
    net,
    values,
    total,
    budget,
    error,
    profit: s.stage === 5 ? null : (s.savedTotal ?? 2640) * 100 - total,
  };
}
function costView() {
  const c = s.cost,
    m = metrics(),
    v = (n) => (m.error ? "—" : yuan(n)),
    f = (l, k) => field(l, "cost-" + k, c[k]);
  return (
    sumRow(
      [c.saved ? "预计毛利" : "试算毛利", v(m.profit)],
      ["总成本", v(m.total)],
      ["原五项预算", yuan(m.budget)],
      ["成本偏差", v(m.total - m.budget)],
    ) +
    spread(
      `<div class="between"><h3>订单成本构成</h3><span class="badge">${s.stage === 5 ? "已取消 · 不估收入" : c.saved ? "核算已保存" : "尚未保存"}</span></div>${row("锁定报价", s.stage === 5 ? "—" : yuan((s.savedTotal ?? 2640) * 100))}${m.error ? "" : `<div class="meter">${m.values.map((n) => `<i style="flex:${n}"></i>`).join("")}</div>`}${["材料净成本", "人工", "涂装", "运输", "其他直接成本"].map((n, i) => row(n, v(m.values[i]), [i === 0 ? `白蜡木板 · 净用 ${m.net} 张 · 抵扣 ${yuan(cents(c.credit))}` : "", `含返工 ${s.job.redo} 次 · 登记 ${s.job.mins} 分钟 + 补录 ${+c.manual} 分钟`][i])).join("")}<p>偏差 = 总成本 − 原五项预算。已裁原板全额计价，余料手工抵扣。</p>${actions(jumpTo("C06"), jumpTo("C11"))}`,
      `<h3>材料与费率 · 元</h3><p>实领 ${actualIssue()} 张 · 原规格退 ${s.returned} 张 · 裁切 ${c.split} 张</p><small>已存单价优先，其次按领料时采购加权均价带入。</small>${inputs(f("本单单价 / 张", "price"), f("余料抵扣", "credit"), f("人工时薪", "hourly"), f("补录分钟", "manual"), f("涂装费", "finish"), f("运输费", "freight"), f("其他直接成本", "extra"))}${m.error ? warning(c.price === "" ? "历史进价不全，须手填本单单价。" : m.error) : ""}${primary("保存核算", "costSave", !!m.error || s.conflict === "C07")}`,
    ).replace("bizGrid", m.error ? "bizGrid formFirst" : "bizGrid")
  );
}
function factoryChange(key, value, checked) {
  const [type, i, n] = key.split("-"),
    j = s.job,
    c = s.cut;
  if (type === "defect") c.defect[i] = value === "" ? -1 : +value;
  if (type === "rem") c.rem[i][n] = value === "" ? -1 : +value;
  if (type === "check") j.checks[i] = checked;
  if (type === "job")
    j[i] = ["add", "qty"].includes(i) ? (value === "" ? "" : +value) : value;
  if (type === "cost") {
    s.cost[i] = value;
    s.cost.saved = false;
  }
}
function factoryAction(a) {
  const j = s.job,
    c = s.cut;
  if (a.startsWith("cutTab")) c.tab = +a.slice(-1);
  if (a.startsWith("sheet") && a !== "sheetCSV") {
    c.sheet = +a.slice(-1);
    c.edit = false;
    c.defect = [...c.applied];
  }
  if (a.startsWith("remove")) c.rem.splice(+a.slice(6), 1);
  switch (a) {
    case "append":
      c.rem.push([0, 0, 100, 100]);
      break;
    case "editDefect":
      c.edit = true;
      c.sheet = 0;
      break;
    case "applyDefect":
      c.applied = [...c.defect];
      c.edit = c.saved = false;
      break;
    case "savePlan":
      c.saved = true;
      c.revision++;
      break;
    case "reloadPlan":
      c.conflict = false;
      break;
    case "reservePlan":
      c.reserved = true;
      break;
    case "split":
      c.split = true;
      break;
    case "sheetCSV": {
      if (c.edit) {
        s.flash = "请先应用避让区，再导出本板。";
        break;
      }
      const [l, w, t, cuts] = sheetData[c.sheet];
      csv(
        [
          ["板号", "规格 mm", "部件", "X", "Y", "长", "宽"],
          ...cuts
            .concat(c.sheet ? [] : [["避让区", ...c.defect]])
            .map((r) => [c.sheet + 1, `${l}×${w}×${t}`, ...r]),
        ],
        `木序-开料单-0${c.sheet + 1}`,
      );
      break;
    }
    case "startAll":
    case "startBatch":
      s.stage = 1;
      j.batch = a === "startBatch";
      s.event1 = j.batch ? "分批开工，保留预留" : "一次领用";
      break;
    case "issue":
      j.issued += j.qty;
      j.history.unshift("领料 " + j.qty + " 张");
      j.qty = Math.min(2, 7 - j.issued);
      break;
    case "finish":
    case "logWork":
      j.history.unshift(
        `${steps[j.done]} · ${j.add} 分钟 · ${a === "finish" ? "已完成" : "已登记"} ${j.notes}`,
      );
      j.mins += j.add;
      j.add = 0;
      j.notes = "";
      j.tracked = true;
      j.blocked = false;
      if (a === "finish") {
        j.step = steps[j.done++];
      }
      break;
    case "redo":
      j.done = Math.max(0, steps.indexOf(j.step));
      j.history.unshift(steps[j.done] + "返工 · " + j.reason);
      j.step = steps[Math.max(0, j.done - 1)];
      j.redo++;
      j.checked = false;
      j.checks.fill(false);
      j.reason = "";
      break;
    case "checked":
      j.checked = true;
      j.blocked = false;
      break;
    case "ready":
      if (j.tracked && !j.checked) j.blocked = true;
      else s.stage = 2;
      break;
    case "costSave":
      s.cost.saved = true;
      s.flash = "核算已保存。";
      if (s.stage === 3) s.book.completedCost = { ...s.cost };
      break;
  }
}
