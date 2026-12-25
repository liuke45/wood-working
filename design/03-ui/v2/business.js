// 独立评审样本：生产单、采购批次及小额收款单。刷新恢复到所选帧。
const bizIds = ["C05", "C06", "C07", "C08", "C09", "C10", "C11"];
const yuan = (n) =>
  n == null
    ? "—"
    : (n < 0 ? "−" : "") +
      "¥" +
      (Math.abs(n) / 100).toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
const cents = (n) => Math.round(Number(n) * 100);
const bBtn = (label, action, cls = "line", disabled = false) =>
  btn(label, "biz:" + action, cls, "", disabled);
const primary = (l, a, d = false) => bBtn(l, a, "primary", d);
const jumpTo = (id, label = boards[id][0]) => btn(label, "open:" + id, "line");
const actions = (...items) => `<div class="actions">${items.join("")}</div>`;
const row = (label, val, hint = "") =>
  `<div class="entry"><div>${label}${hint ? `<small>${hint}</small>` : ""}</div><strong>${val}</strong></div>`;
const sumRow = (...items) =>
  `<div class="tally">${items.map(([label, value]) => `<div><small>${label}</small><strong>${value}</strong></div>`).join("")}</div>`;
const spread = (main, side) =>
  `<div class="bizGrid"><div>${main}</div><div class="sideForm">${side}</div></div>`;
const inputs = (...fields) => `<div class="inputRow">${fields.join("")}</div>`;
const field = (label, key, value, type = "number", attrs = "") =>
  `<label>${label}<input data-biz="${key}" type="${type}" value="${esc(value)}" ${type === "number" ? 'step="any"' : ""} ${attrs}></label>`;
const pick = (label, key, items, value) =>
  `<label>${label}<select data-biz="${key}">${items.map((x) => `<option ${value === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
const switches = (items, active, prefix) =>
  `<div class="switches">${items.map((x, i) => tab(x, "biz:" + prefix + i, i === active)).join("")}</div>`;
const warning = (text) => notice(text, "", "", true);
const csv = (rows, file) =>
  download(
    rows
      .map((r) =>
        r
          .map((v) => {
            let t = String(v);
            if (/^[=+@-]/.test(t.trim()) && !/^-?\d+(\.\d+)?$/.test(t))
              t = "'" + t;
            return '"' + t.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n"),
    file + ".csv",
  );
function initBusiness(id, f) {
  if (bizIds.includes(id)) {
    s.client = 1;
    s.quote = 4;
  }
  initFactory(id, f);
  initLedger(id, f);
}
function business(id) {
  const i = bizIds.indexOf(id),
    body = [
      cutView,
      jobView,
      costView,
      spendView,
      customerView,
      financeView,
      reportView,
    ][i]();
  const captions = [
    "白橡木 · 窗边几　/　混排示例 P-0321",
    "订单 8A260321　/　林先生 · 窗边几",
    "订单 8A260321　/　林先生 · 窗边几",
    "青禾木业　/　入库批次 QH-1120",
    "订单 7B261125　/　陈女士 · 置物架",
    "工作室账本　/　北京时间 2026.12.25",
    "木序工作室　/　北京时间",
  ];
  return `${deskNav()}<div class="biz"><div class="bizTitle between"><div><small>${captions[i]}</small><h2>${["多规格排料与余料", "分批领料与生产工序", "订单成本与毛利", "供应商采购与支出", "客户收退款", "资金账户与对账", "经营月报"][i]}</h2></div><div class="bizLinks">${(i < 3 ? [0, 1, 2] : [3, 4, 5, 6]).map((n) => tab(boards[bizIds[n]][0], "open:" + bizIds[n], i === n)).join("")}</div></div>
  ${s.flash ? notice(esc(s.flash)) : ""}${s.conflict === id ? notice("记录已更新，本次未写入。输入仍保留，请读取最新记录后核对。", "重新读取", "biz:refresh", true) : ""}${body}<div class="bizEnd">示例数据 · 仅在本页演示，刷新后复原</div></div>`;
}
function businessChange(el) {
  const key = el.dataset.biz;
  s.flash = "";
  if (bizIds.indexOf(s.page) < 3) factoryChange(key, el.value, el.checked);
  else ledgerChange(key, el.value);
  if (el.matches("input[type=number],input[type=text]")) {
    // 输入时只更新结果与按钮，保留正在编辑的字段和光标。
    const draft = document.createElement("div");
    draft.innerHTML = business(s.page);
    const current = $(".biz");
    for (const selector of [
      ".tally",
      ".bizGrid>div:first-child:not(:has(input))",
    ]) {
      const from = draft.querySelector(selector),
        to = current.querySelector(selector);
      if (from && to) to.replaceWith(from);
    }
    for (const button of current.querySelectorAll("[data-do]")) {
      const next = draft.querySelector(`.biz [data-do="${button.dataset.do}"]`);
      if (next) button.disabled = next.disabled;
    }
    for (const selector of [".bizGrid>div:first-child", ".sideForm"]) {
      const from = draft.querySelector(selector),
        to = current.querySelector(selector);
      if (!to?.contains(el)) continue;
      const messages = from.querySelectorAll(".warning");
      to.querySelectorAll(".warning").forEach((node) => node.remove());
      if (messages.length) el.closest(".inputRow,label")?.after(...messages);
    }
    current.querySelector(":scope > .notice:not(.warning)")?.remove();
    return;
  }
  render();
  document.querySelector(`[data-biz="${key}"]`)?.focus({ preventScroll: true });
}
function businessAction(act) {
  s.flash = "";
  if (act === "refresh") {
    s.conflict = null;
    s.flash = "已重新读取，提交前请复核。";
  } else if (bizIds.indexOf(s.page) < 3) factoryAction(act);
  else ledgerAction(act);
  render();
  const target = s.flash ? $(".biz [role=status]") : $(".bizTitle");
  if (target && target.getBoundingClientRect().bottom < 0)
    target.scrollIntoView({ block: "start" });
}
