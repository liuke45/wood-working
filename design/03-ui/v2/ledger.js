// 业务日期固定到样例账期；计算和汇总均使用整数分。
const asOf = "2026-12-25",
  receipts = ["定金", "进度款", "尾款"],
  expenses = ["房租", "水电", "设备维护", "物流", "其他"],
  modes = [
    "到期提醒",
    "账户期初",
    "流水归属",
    "应付日期",
    "供应商退款",
    "原日冲销",
    "变更记录",
  ];
const signed = (kind, amt) =>
  receipts.includes(kind) || kind === "供应商退款" ? amt : -amt;
const customerKind = (k) => receipts.includes(k) || k === "退款";
function initLedger(id, f) {
  const buy = id === "C08",
    pay = id === "C09",
    fin = id === "C10",
    month = id === "C11";
  const data = [
    ["11-20", "采购付款", 5000],
    ["11-21", "水电", 1000],
    ["11-25", "定金", 3000],
    ["11-27", "进度款", 3000],
    ["11-30", "尾款", 5300],
    ["12-01", "退款", 500],
    ["12-02", "采购付款", 7500],
    ["12-05", "供应商退款", 2000],
  ];
  const rows = data.filter(
    (r, i) =>
      !(
        buy &&
        ((f !== 1 && f !== 5 && i === 6) ||
          (f !== 5 && i === 7) ||
          (f === 4 && i === 1))
      ) &&
      !(pay && ((f === 0 && i >= 3 && i <= 5) || (f !== 2 && i === 5))) &&
      !(fin && f === 4 && i === 7),
  );
  const k = buy
    ? ["采购付款", "采购付款", "采购付款", "采购付款", "水电", "采购付款"][f]
    : pay
      ? ["进度款", "退款", "退款", "退款", "退款", "到期日", "退款"][f]
      : "采购付款";
  s.book = {
    rows: rows.map(([d, k, amt], i) => ({
      day: "2026-" + d,
      kind: k,
      value: signed(k, amt),
      account: i === 0 ? "工作室银行卡" : "默认账户",
      note: "",
    })),
    accounts: { 默认账户: 50000, 工作室银行卡: 100000 },
    changes:
      fin && f === 6
        ? [
            "已冲销 · 水电 ¥10.00 · 重复录入",
            "调整归属 · 采购付款 ¥50.00 · 工作室银行卡",
          ]
        : [],
    customerDue: "2026-12-20",
    due: "2026-12-29",
    newDue: "2026-12-29",
    cancel: pay && f === 4,
    missing: buy && f === 2,
    buyKind: buy ? k : "采购付款",
    payKind: pay ? k : "退款",
    buyDay: buy && f === 4 ? "2026-11-21" : "2026-12-02",
    payDay:
      pay && f === 0
        ? "2026-11-27"
        : pay && f === 5
          ? "2026-12-20"
          : "2026-12-01",
    buyAmt: buy && f === 3 ? "80.00" : buy && f === 4 ? "10.00" : "75.00",
    payAmt: pay && f === 3 ? "120.00" : pay && f === 0 ? "30.00" : "5.00",
    buyNote: "",
    payNote: "",
    mode: fin && f < 7 ? f : 0,
    selected: 1,
    account: "工作室银行卡",
    name: "备用现金",
    opening: "200.00",
    refund: "20.00",
    refundDay: "2026-12-05",
    reason: "重复录入",
    month:
      month && f === 1 ? "2026-12" : month && f === 2 ? "2026-10" : "2026-11",
    failed: month && f === 3,
    exported: month && f === 4,
  };
  if (id === "C07" && f === 0) s.book.completedCost = { ...s.cost };
  if (fin && f === 6) s.book.rows[1].void = true;
  if (!buy || f === 1 || f === 5) {
    s.book.buyAmt = String((12500 - paid()) / 100 || "");
    s.book.buyDay = asOf;
  }
  if ((pay && f === 6) || (fin && f === 7)) s.conflict = id;
}
const activeRows = () => s.book.rows.filter((r) => !r.void);
const totalOf = (rows, test = () => true) =>
  rows.filter(test).reduce((sum, r) => sum + r.value, 0);
const received = () => totalOf(activeRows(), (r) => customerKind(r.kind));
const paid = () =>
  -totalOf(activeRows(), (r) => ["采购付款", "供应商退款"].includes(r.kind));
function entryError(list) {
  let net = 0,
    out = 0;
  for (const r of list
    .filter((x) => !x.void)
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        Number(a.kind === "供应商退款") - Number(b.kind === "供应商退款"),
    )) {
    if (customerKind(r.kind)) net += r.value;
    if (["采购付款", "供应商退款"].includes(r.kind)) out -= r.value;
    if (net < 0) return "退款超过当时实收，请核对金额和日期。";
    if (net > 11300) return "收款超过锁定报价 ¥113.00。";
    if (out < 0) return "供应商退款超过当时实付。";
    if (out > 12500) return "采购付款超过未付金额，请核对批次和日期。";
  }
  return "";
}
function journal(rows) {
  return (
    rows
      .slice()
      .sort((a, b) => b.day.localeCompare(a.day))
      .map((r) =>
        row(
          `${r.kind}${r.void ? " · 已冲销" : ""}`,
          `${r.void ? "<s>" : ""}${r.value > 0 ? "+" : ""}${yuan(r.value)}${r.void ? "</s>" : ""}`,
          `${r.day}　${esc(r.account)} ${esc(r.note)}`,
        ),
      )
      .join("") || "<p>暂无有效流水。</p>"
  );
}
function draft(prefix) {
  const b = s.book,
    refund = prefix === "supplier",
    kind = refund ? "供应商退款" : b[prefix + "Kind"],
    amount = refund ? b.refund : b[prefix + "Amt"],
    day = refund ? b.refundDay : b[prefix + "Day"];
  const record = {
    kind,
    day,
    value: signed(kind, cents(amount)),
    account: refund ? b.account : "默认账户",
    note: refund ? "" : b[prefix + "Note"],
  };
  let error = "";
  if (kind !== "到期日") {
    if (!amount) error = "";
    else if (
      !day ||
      day > asOf ||
      !/^\d+(\.\d{1,2})?$/.test(amount) ||
      cents(amount) <= 0
    )
      error = "实际日期不能晚于 12 月 25 日，请输入正金额，最多两位小数。";
    else if (!customerKind(kind) && cents(amount) > 2000000000)
      error = "单笔金额不能超过 2,000 万元。";
    else error = entryError([...b.rows, record]);
  }
  return { record, error };
}
function entryForm(prefix) {
  const b = s.book,
    buy = prefix === "buy",
    kind = b[prefix + "Kind"],
    due = kind === "到期日",
    all = buy
      ? ["采购付款", ...expenses]
      : b.cancel
        ? ["退款"]
        : [...receipts, "退款", "到期日"],
    { error } = draft(prefix);
  const blocked = buy && kind === "采购付款" && b.missing;
  const cap = buy
    ? kind === "采购付款"
      ? `本批最多可付 ${yuan(12500 - paid())}`
      : "经营支出单列，按发生日期计入现金流。"
    : due
      ? "留空可清除约定日期，变更不记金额。"
      : kind === "退款"
        ? `最多可退 ${yuan(received())}`
        : `本单最多可收 ${yuan(11300 - received())}`;
  return `<h3>${buy ? "登记付款与支出" : "登记收退款"}</h3>${pick("业务类型", prefix + "Kind", all, kind)}${blocked ? warning("批次 QH-1018 未记录进价，无法确定应付金额。请核对原始入库凭证。") : `<small>${cap}</small>${field(due ? "约定到期日" : "实际发生日", prefix + "Day", b[prefix + "Day"], "date")}${due ? "" : field("金额 · 元", prefix + "Amt", b[prefix + "Amt"])}${field("备注", prefix + "Note", b[prefix + "Note"], "text", 'maxlength="300"')}${error ? warning(error) : ""}`}${primary(due ? "保存到期日" : "登记" + kind, "post" + prefix, blocked || !!error || s.conflict === s.page || (!due && !b[prefix + "Amt"]))}<p>仅记录线下业务。资金默认记入默认账户，可在对账中调整归属。</p>`;
}
function spendView() {
  const b = s.book,
    net = paid(),
    all = activeRows(),
    sum = -totalOf(all, (r) => r.kind === "采购付款");
  return (
    sumRow(
      ["供应商未付", yuan(12500 - net)],
      ["批次金额", yuan(12500)],
      ["累计付款", yuan(sum)],
      ["供应商退回", yuan(sum - net)],
    ) +
    spread(
      `<h3>采购入库 · 青禾木业</h3>${row("白蜡木板 18 mm", yuan(12500), "QH-1120 · 10 张 × ¥12.50 / 张")}${row("应付日", b.due || "未设置", net === 12500 ? "本批已结清" : "分次付款，退款后恢复应付")}${row("白橡木板 24 mm", bBtn(b.missing ? "返回有价批次" : "查看缺价批次", "missing"), "QH-1018 · 2 张 · 缺价，未计入未付")}${actions(bBtn("登记供应商退款", "toRefund"), jumpTo("C10", "资金对账"))}<h3>采购与经营支出流水</h3>${journal(b.rows.filter((r) => !customerKind(r.kind)))}`,
      entryForm("buy"),
    )
  );
}
function customerView() {
  const b = s.book,
    all = activeRows(),
    net = received(),
    gross = totalOf(all, (r) => receipts.includes(r.kind)),
    left = b.cancel ? 0 : 11300 - net;
  return (
    sumRow(
      ["剩余应收", yuan(left)],
      ["累计收款", yuan(gross)],
      ["已退款", yuan(gross - net)],
      ["客户净收", yuan(net)],
    ) +
    spread(
      `<h3>订单账本</h3>${row("锁定报价", yuan(11300), b.cancel ? "订单已取消" : "已完成 · 款项单独核对")}${b.cancel ? warning("取消后仅允许退款，不再计算应收。") : row("约定到期日", b.customerDue || "未设置", left && b.customerDue && b.customerDue < asOf ? "已逾期" : left ? "待收款" : "已结清")}${journal(b.rows.filter((r) => customerKind(r.kind)))}${actions(jumpTo("C10", "核对资金流水"), jumpTo("C11"))}`,
      entryForm("pay"),
    )
  );
}
function reminder(label, amount, day, id) {
  if (!day || amount <= 0) return "";
  const delta = (Date.parse(day) - Date.parse(asOf)) / 86400000;
  return row(
    `${label}　${yuan(amount)}`,
    jumpTo(id, "查看"),
    `${day} · ${delta < 0 ? "逾期 " + -delta + " 天" : delta === 0 ? "今天到期" : delta <= 7 ? "七天内 · 还剩 " + delta + " 天" : "还剩 " + delta + " 天"}`,
  );
}
function financeForm() {
  const b = s.book,
    mode = b.mode,
    accounts = Object.keys(b.accounts),
    r = b.rows[b.selected],
    which = pick(
      "选择原流水",
      "selected",
      b.rows.map(rowLabel),
      rowLabel(r, b.selected),
    ),
    account = pick("资金账户", "account", accounts, b.account);
  let html = "",
    err = "";
  if (!mode)
    return `<h3>到期提醒</h3>${reminder("应收 · 陈女士", b.cancel ? 0 : 11300 - received(), b.customerDue, "C09") + reminder("应付 · 青禾木业", 12500 - paid(), b.due, "C08") || "<p>暂无有到期日的未结款项。</p>"}<p>仅计未结余额。逾期与七天内到期分开标记。</p>${actions(bBtn("调整应付日期", "mode3"), jumpTo("C11"))}`;
  if (mode === 6)
    return `<h3>变更记录</h3>${b.changes.map((x) => row(esc(x), "已登记")).join("") || "<p>暂无变更。</p>"}`;
  if (mode === 1) {
    html =
      field("账户名称", "name", b.name, "text", 'maxlength="40"') +
      field("期初余额 · 元", "opening", b.opening) +
      "<p>同名账户更新期初。期初在全部流水前生效，不计入月净现金流。</p>";
    if (!b.name.trim() || !/^[-]?\d+(\.\d{1,2})?$/.test(b.opening))
      err = "请填写账户名称与有效期初。";
  }
  if (mode === 2)
    html = which + account + "<p>变更资金归属会重算两侧余额，合计不变。</p>";
  if (mode === 3)
    html =
      "<p>青禾木业 · QH-1120　未付 " +
      yuan(12500 - paid()) +
      "</p>" +
      field("应付日 · 留空清除", "newDue", b.newDue, "date");
  if (mode === 4) {
    html =
      `<p>青禾木业 · QH-1120　最多可退 ${yuan(paid())}</p>` +
      account +
      field("实际退回日期", "refundDay", b.refundDay, "date") +
      field("退款金额 · 元", "refund", b.refund) +
      "<small>退回货款恢复该批应付，按退回日计入现金流。</small>";
    err = draft("supplier").error;
  }
  if (mode === 5) {
    html =
      which +
      field("冲销原因 · 必填", "reason", b.reason, "text") +
      "<p>按原发生日冲销，重算当月和后续余额，保留原记录。</p>";
    err = !b.reason.trim()
      ? "请填写冲销原因。"
      : entryError(b.rows.filter((t) => t !== r));
  }
  if (mode === 4 && !b.refund) err = "请填写退款金额。";
  if ([2, 5].includes(mode) && r.void) err = "此笔已冲销，请选择有效流水。";
  return `<h3>${modes[mode]}</h3>${html}${err ? warning(err) : ""}${actions(primary(["", "保存期初", "确认归属", "保存应付日", "登记供应商退款", "确认原日冲销"][mode], "changeFinance", !!err || s.conflict === "C10"), bBtn("返回", "mode0"))}`;
}
function rowLabel(r, i) {
  return `${i + 1} · ${r.day.slice(5)} ${r.kind} ${yuan(r.value)}`;
}
function balances(month) {
  return Object.entries(s.book.accounts).map(([name, opening]) => {
    const entries = activeRows().filter((r) => r.account === name),
      start = opening + totalOf(entries, (r) => r.day.slice(0, 7) < month),
      end = start + totalOf(entries, (r) => r.day.startsWith(month));
    return [name, start, end];
  });
}
function financeView() {
  const b = s.book,
    bal = balances("2026-12");
  return (
    switches(modes, b.mode, "mode") +
    spread(
      `<div class="between"><h3>账户余额</h3><b>合计 ${yuan(bal.reduce((s, r) => s + r[2], 0))}</b></div>${bal.map(([name, start, end]) => row(esc(name), yuan(end), `期初 ${yuan(b.accounts[name])}　12 月初 ${yuan(start)}`)).join("")}<h3>原始流水</h3>${journal(b.rows)}`,
      financeForm(),
    ).replace("bizGrid", "bizGrid formFirst")
  );
}
function monthlyRows() {
  const b = s.book,
    month = b.month,
    rows = activeRows().filter((r) => r.day.startsWith(month)),
    bal = balances(month),
    nov = month === "2026-11",
    incoming = totalOf(rows, (r) => receipts.includes(r.kind)),
    sum = (k) => Math.abs(totalOf(rows, (r) => r.kind === k)),
    out = -totalOf(rows, (r) => expenses.includes(r.kind)),
    flow = totalOf(rows),
    delta = bal.reduce((s, [, a, z]) => s + z - a, 0);
  // 独立完工样例：一张已核算窗边几订单和一张待核算置物架订单。
  const result = b.completedCost ? metrics(b.completedCost) : null;
  const count = nov ? (b.cancel ? 1 : 2) : 0,
    redos = result ? Number(s.job.redo > 0) : 1;
  const ops = [
    ["完工订单", count, "单"],
    [
      "报价收入",
      nov
        ? (result ? (s.savedTotal ?? 2640) : 2640) * 100 +
          (b.cancel ? 0 : 11300)
        : 0,
    ],
    ["已核算", nov ? 1 : 0, "单"],
    ["待核算", nov ? count - 1 : 0, "单"],
    ["预计毛利", nov ? (result?.profit ?? 104400) : null],
    ["材料净成本", nov ? (result?.values[0] ?? 4000) : null],
    [
      "人工",
      nov
        ? (result ? s.job.mins + Number(b.completedCost.manual) : 510) +
          (b.cancel ? 0 : 60)
        : 0,
      "分钟",
    ],
    ["返工订单", nov ? redos : 0, "单"],
    ["返工率", nov ? ((100 * redos) / count).toFixed(1) + "%" : "无样本", ""],
    ["净用量", nov ? (result?.net ?? 4) : 0, "张"],
  ];
  const cash = [
    ["客户收款", incoming],
    ["客户退款", sum("退款")],
    ["客户净收", incoming - sum("退款")],
    ["采购付款", sum("采购付款")],
    ["供应商退款", sum("供应商退款")],
    ["经营支出", out],
    ...expenses.filter((k) => sum(k)).map((k) => ["其中 · " + k, sum(k)]),
    ["月净现金流", flow],
  ];
  return { bal, ops, cash, delta, flow, nov };
}
function reportView() {
  const b = s.book,
    { bal, ops, cash, flow, delta, nov } = monthlyRows(),
    list = (rows) =>
      rows
        .map(([k, n, u]) =>
          row(
            k,
            u === undefined ? (n === null ? "未核算" : yuan(n)) : n + " " + u,
          ),
        )
        .join("");
  const top = `<div class="between">${field("统计月份", "month", b.month, "month")}${primary("导出月报 CSV", "download", !b.month || b.failed || flow !== delta)}</div>`;
  if (!b.month) return top + warning("请选择统计月份。");
  if (b.failed)
    return (
      top +
      notice(
        "月报读取失败，未展示其他月份的金额。",
        "重新读取",
        "biz:retry",
        true,
      )
    );
  return (
    top +
    (b.exported
      ? notice("已生成木序月报-" + b.month + ".csv，金额单位为元。")
      : "") +
    sumRow(
      ["月净现金流", yuan(flow)],
      ["完工报价收入", yuan(ops[1][1])],
      ["预计毛利", yuan(ops[4][1])],
      ["待核算", ops[3][1] + " 单"],
    ) +
    spread(
      `<h3>生产与毛利</h3><p>按完工月份统计。毛利与材料净成本仅计已核算订单。</p>${nov ? list(ops) : "<p>本月暂无完工订单，返工率无样本。收支按实际日期单列。</p>"}<h3>账户核对</h3>${bal.map(([name, a, z]) => row(esc(name), "月末 " + yuan(z), "月初 " + yuan(a))).join("")}${flow === delta ? notice("月末合计 − 月初合计 = " + yuan(delta) + "，与月净现金流一致。") : warning("账户差额尚未核平。")}${jumpTo("C10", "返回对账")}`,
      `<h3>实际收付</h3><p>${b.month}　按实际收款、付款和退款日</p>${list(cash.slice(0, -1))}<div class="strongRow">${list(cash.slice(-1))}</div><small>客户净收 − 采购付款 + 供应商退款 − 经营支出。期初不计入。</small>`,
    )
  );
}
function ledgerChange(key, val) {
  const b = s.book;
  b.exported = false;
  if (key === "selected") b.selected = parseInt(val) - 1;
  else b[key] = val;
  if (key === "month") b.failed = false;
  if (key === "payKind") {
    b.payDay = val === "到期日" ? b.customerDue : asOf;
    b.payAmt =
      val === "退款" ? "5.00" : ((11300 - received()) / 100).toFixed(2);
  }
  if (key === "buyKind")
    b.buyAmt =
      val === "采购付款" ? ((12500 - paid()) / 100).toFixed(2) : "10.00";
}
function ledgerAction(a) {
  const b = s.book,
    r = b.rows[b.selected];
  b.exported = false;
  if (a.startsWith("mode")) b.mode = +a.slice(-1);
  if (a === "missing") {
    b.missing = !b.missing;
    b.buyKind = "采购付款";
  }
  if (a === "toRefund") {
    b.mode = 4;
    return go("C10");
  }
  if (a.startsWith("post")) {
    const key = a.slice(4),
      { record, error } = draft(key);
    if (error) return;
    if (record.kind === "到期日") b.customerDue = record.day;
    else {
      b.rows.push(record);
      b[key + "Amt"] = "";
    }
    s.flash = "已登记" + record.kind + "，请核对流水。";
  }
  if (a === "changeFinance") {
    let msg = "";
    switch (b.mode) {
      case 1:
        Object.defineProperty(b.accounts, b.name.trim(), {
          value: cents(b.opening),
          writable: true,
          enumerable: true,
          configurable: true,
        });
        msg = "期初 · " + b.name + " " + yuan(cents(b.opening));
        break;
      case 2:
        r.account = b.account;
        msg = "调整归属 · " + rowLabel(r, b.selected) + " · " + b.account;
        break;
      case 3:
        b.due = b.newDue;
        msg = "应付日 · " + (b.due || "已清除");
        break;
      case 4:
        b.rows.push(draft("supplier").record);
        msg = "供应商退款 · " + yuan(cents(b.refund));
        break;
      case 5:
        r.void = true;
        msg = "原日冲销 · " + rowLabel(r, b.selected) + " · " + b.reason;
        break;
    }
    b.changes.unshift(msg);
    s.flash = msg;
    b.mode = 6;
  }
  if (a === "retry") b.failed = false;
  if (a === "download") {
    const { ops, cash, bal } = monthlyRows();
    csv(
      [
        ["木序经营月报", b.month, "金额单位：元"],
        ...[...ops, ...cash].map(([k, n, u]) => [
          k,
          u === undefined ? (n == null ? "未核算" : (n / 100).toFixed(2)) : n,
          u ?? "元",
        ]),
        ["账户", "月初", "月末"],
        ...bal.map(([k, x, y]) => [
          k,
          (x / 100).toFixed(2),
          (y / 100).toFixed(2),
        ]),
      ],
      "木序月报-" + b.month,
    );
    b.exported = true;
  }
}
