function library() {
  if (!s.frame)
    return `<h2>基础样式</h2><p>暖白纸面、自然木色与松针绿。</p><div class="palette">${["faf9f5", "eeebe2", "303e33", "606455", "405646", "894721"].map((v, i) => `<div><i style="background:#${v}"></i>${["暖白", "燕麦", "炭绿", "灰绿", "松针", "赭棕"][i]}<small>#${v}</small></div>`).join("")}</div><div class="rule"><h1>给窗边留一张小几</h1><small>主标题　52 / 68 · 手机 32 / 44</small></div><div class="rule"><h2>家具图录</h2><small>区标题　34 / 48 · 手机 26 / 36</small></div><div class="rule">窗边几　420 × 320 × 480 mm　¥2,640<small>正文 16 / 26 · 说明 14 / 22</small></div><div class="palette">${woods.map((l, i) => `<div>${grain(i)}${l}</div>`).join("")}</div>`;
  if (s.frame === 1)
    return `<h2>组件</h2><div class="spread"><div><div class="tabs">${["全部", "客厅", "卧室", "玄关", "书房"].map((l, i) => tab(l, "space:" + i, i === s.space)).join("")}</div>${planRow(product(), 0)}${timber(s.hero.m)}<div class="pairSwitch">${toggle("下层板", !!s.hero.n, "shelf")}${toggle("显示尺寸", s.measure, "measure")}</div><details open><summary>零件清单</summary><div class="between rule">腿　4 件 <span>456 × 32 × 32 mm</span></div></details>${btn("打开定制需求单", "ask", "line")}</div><div>${design().split('<div class="params">')[0].split('<div class="designGrid">')[1]}</div></div>`;
  return `<h2>交互状态</h2><div class="spread"><div>${["默认", "聚焦", "按下", "已选中", "禁用", "提交中"].map((l, i) => `<div class="between rule">${l}${btn(i === 5 ? "正在预留…" : i === 3 ? "已选木种" : "预留 3 件", "demo", "primary " + (["", "focus", "pressed"][i] || ""), i === 3 ? icon("tick") : "", i >= 4)}</div>`).join("")}</div><div><div class="field">层板<div class="stepper">${btn("−", "minus", "", "", !s.x.n)}${s.x.n} 层${btn("＋", "plus", "", "", s.x.n >= 2)}</div></div><label>宽度 · 输入错误<input type="number" value="710" aria-invalid="true"></label><p class="warn">宽度需在 320–700 mm 之间</p><label>修正值<input type="number" value="460"></label>${notice("摘要、模型与清单已更新。")}<div class="between rule"><span class="badge">客户确认</span>${btn("取消订单", "open:C04", "plain danger")}</div></div></div>`;
}
function exceptions() {
  return `<h2>异常与恢复</h2><div class="spread"><div><div class="sheet placeholder">正在读取方案…</div><div class="rule">还没有方案，去自由设计试试 ${btn("开始设计", "open:A03", "line")}</div>${notice("读取失败，记录已保留。", "重试", "open:C01", true)}${notice("记录不可用。", "返回列表", "open:C01", true)}</div><div>${[
    ["登录失效，保留未提交输入。", "重新登录", "C01", 6],
    ["云端已有更新。", "保留副本", "C01", 5],
    ["模型加载失败，可继续核对尺寸和导出。", "查看示意图", "A03", 5],
    ["库存已变化，请核对最新可用量。", "查看库存", "C03", 5],
    ["提交超时，请先核对是否已生成咨询。", "核对记录", "C02", 0],
  ]
    .map(([t, l, id, f]) => notice(t, l, "example:" + id + "-" + f, true))
    .join("")}</div></div>`;
}
function extra(id) {
  return {
    B01: workshop,
    B02: atlas,
    B03: joinery,
    B04: notebookView,
    C01: account,
    C02: client,
    "C02-Q": costing,
    C04: order,
    UI: library,
    UX: exceptions,
  }[id]();
}
function extraAction(a, i) {
  switch (a) {
    case "tool":
      s.tool = +i ? +i + 2 : 1;
      break;
    case "runTool":
      s.tool = 2;
      break;
    case "replay":
      document
        .querySelector(".bench")
        ?.animate([{ opacity: 0.25 }, { opacity: 1 }], {
          duration: matchMedia("(prefers-reduced-motion:reduce)").matches
            ? 0
            : 650,
        });
      return;
    case "returnTool":
      s.tool = 7;
      break;
    case "apply":
      s.x.m = +i;
      return go("A03");
    case "catalog":
      s.localPrice = false;
      break;
    case "join":
      s.joinType = +i;
      s.fit = 0;
      break;
    case "try":
      if (s.fit !== 2) s.fit = 1;
      break;
    case "apart":
    case "standard":
      s.joinType ??= s.fit === 3 ? 3 : 0;
      s.fit = 0;
      break;
    case "note":
      if (!s.memo.trim()) return;
      s.notes.unshift(s.memo);
      s.memo = "";
      s.noteFail = false;
      break;
    case "edit":
      load(s.plans[i]);
      return go("A03");
    case "cloud":
      load(s.cloud || { ...product(), m: 1 });
      return go("A03");
    case "login":
      s.account = 3;
      s.auth = true;
      if (s.returnAsk) {
        s.returnAsk = false;
        s.dialog = true;
        return go("A05");
      }
      break;
    case "logout":
    case "signin":
      s.auth = false;
      s.account = 0;
      break;
    case "register":
      s.account = 2;
      break;
    case "import":
      s.account = 4;
      break;
    case "imported":
      if (document.querySelector(".check input").checked) {
        s.cloud = { ...s.plans[0] };
        s.imported = true;
      }
      s.account = 3;
      break;
    case "copy":
      s.plans.unshift({ ...product(), w: 460 });
      s.account = 3;
      break;
    case "reload":
      s.account = 3;
      return act("cloud");
    case "newClient":
      s.newClient = !s.newClient;
      break;
    case "createClient":
      s.customer = s.newName || "林先生";
      s.newClient = false;
      break;
    case "link":
      s.client = 1;
      break;
    case "unlink":
    case "readClient":
      s.client = 0;
      break;
    case "log":
      s.client = 2;
      s.sentLog = s.log || "已核对窗边尺寸";
      s.log = "";
      break;
    case "readQuote":
      s.quote = 0;
      break;
    case "saveQuote":
      s.savedTotal = Math.ceil(
        (s.fees.slice(0, 5).reduce((a, b) => a + b, 0) * (100 + s.fees[5])) /
          100,
      );
      s.none = false;
      s.quote = 0;
      break;
    case "order":
      s.quote = 4;
      s.stage = 0;
      s.stock = 0;
      s.returned = 0;
      return go("C03");
    case "next":
      s.stage++;
      s["event" + s.stage] = s.eventText;
      s.eventText = "";
      break;
    case "cancel":
      s.cancel = true;
      break;
    case "stay":
      s.cancel = false;
      break;
    case "cancelled":
      s.beforeCancel = s.stage;
      s.early = !s.stage;
      s.stage = 5;
      s.cancel = false;
      break;
    case "backStock":
      s.returned += s.qty;
      s.qty = 1;
      break;
    case "example":
      return init(i.split("-")[0], +i.split("-")[1]);
    default:
      return;
  }
  render();
}
function extraChange(el) {
  const val = +el.value,
    k = el.dataset.select;
  if (el.hasAttribute("data-fee")) {
    s.fees[el.dataset.fee] = el.value ? val : NaN;
    s.quote = 3;
  } else if (el.dataset.key === "remark") s.quote = 3;
  else if (k === "wood0") s.woodA = val;
  else if (k === "wood1") s.woodB = val;
  else if (k === "thickness") s.fit = val ? 2 : 0;
  else if (k === "qty") s.qty = val;
  else if (k === "status") s.client = [0, 1, 4][val];
  else return;
  render();
  const selector = k
    ? `[data-select="${k}"]`
    : el.dataset.key
      ? '[data-key="remark"]'
      : `[data-fee="${el.dataset.fee}"]`;
  document.querySelector(selector)?.focus({ preventScroll: true });
}
