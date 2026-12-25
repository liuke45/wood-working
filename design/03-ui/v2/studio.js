function deskNav() {
  return `<div class="deskNav"><div class="deskJump">${btn("我的方案", "open:C01", "plain")}<span> / </span><select id="deskJump" aria-label="选择工作台业务">${bizIds.includes(s.page) ? ["C02", "C02-Q", "C03", "C04"].map((id) => `<option value="${id}">${boards[id][0]}</option>`).join("") : '<option value="C02">客户与订单工作台</option>'}${bizIds.map((id) => `<option value="${id}" ${id === s.page ? "selected" : ""}>${boards[id][0]}</option>`).join("")}</select></div><div class="tabs">${[
    ["客户与咨询", "C02"],
    ["内部报价", "C02-Q"],
    ["材料库存", "C03"],
    ["订单流水", "C04"],
  ]
    .map(([l, id]) => tab(l, "open:" + id, s.page === id))
    .join("")}</div></div>`;
}
function orderHead(title, stage = "客户确认") {
  const x = s.snapshot || product();
  return `<div class="orderhead between"><div><small>订单 8A260321　/　${s.client === 0 && s.snapshot ? "未关联客户" : "林先生"}</small><h2>${title}</h2></div><div class="receipt"><div class="tiny">${model(x)}</div><div>${works[x.id][0]}　<span class="badge">${stage}</span><small>${woods[x.m]}　${dims(x)}</small></div></div></div>`;
}
function stock() {
  const k = s.stock,
    held = [0, 0, 3, 3, 4, 0, 0][k],
    avail = [3, 3, 0, 1, 0, 3, 0][k],
    short = 4 - held - avail;
  const x = s.snapshot || product(),
    rows = parts(x).rows,
    lead = rows[1];
  if (s.stage > 0)
    return (
      deskNav() +
      orderHead("材料库存", stages[s.stage]) +
      notice(
        "订单已离开客户确认阶段。请从流水核对领料和退库。",
        "查看流水",
        "open:C04",
      )
    );
  if (lead[0] !== "腿" || x.m !== 0 || x.h !== 480 || lead[3] !== 32)
    return (
      deskNav() +
      orderHead("用料建议") +
      notice(
        "此规格暂无匹配的零件库存，请按快照核对。",
        "新增材料",
        "add",
        true,
      ) +
      rows
        .map(
          ([l, n, a, b, c]) =>
            `<div class="between rule"><div>${woods[x.m]} · ${l}<small>${a} × ${b} × ${c} mm</small></div>需要 ${n} 件　已留 0 件　可用 0 件　缺 ${n} 件</div>`,
        )
        .join("") +
      (s.purchase ? purchase() : "")
    );
  const items = [lead, ...rows.filter((r) => r !== lead)];
  const status = [
    "缺 1 件，先预留现有的 3 件。",
    "正在预留 3 件，请稍候。",
    "已预留 3 件；仍缺 1 件。",
    "采购入库 1 件，库存充足。",
    "本单材料已备齐，可核对开工。",
    "库存已变化，请核对最新可用量",
    "未读取到关联咨询，请核对订单",
  ][k];
  return `${deskNav()}${orderHead("用料建议")}
 ${notice((k < 3 ? "桌腿　" : "") + status, k === 5 ? "刷新库存" : k === 6 ? "核对订单" : k === 4 ? "查看订单" : "", k === 6 || k === 4 ? "open:C04" : "refreshStock", short > 0 || k === 5)}${s.purchase ? purchase() : ""}
 ${
   k === 6
     ? ""
     : `<div class="stockGrid tableTitle"><span>材料与规格</span><span>需要</span><span>本单已留</span><span>可用</span><span>缺口</span><span>操作</span></div>
 ${items
   .map(
     (
       [l, n, a, b, c],
       i,
     ) => `<div class="stockGrid item ${!i && short ? "urgent" : ""}">
 <div class="stockName"><i class="block type${i}"></i><div>${l} <small>白橡木</small><span>${a} × ${b} × ${c} mm</span></div></div>
 ${[n, i ? n : held, i ? 0 : avail, i ? 0 : short].map((v, j) => `<div class="count ${j === 3 && v ? "warn" : ""}"><small>${["需要", "本单已留", "可用", "缺口"][j]}</small>${v} 件</div>`).join("")}
 <div class="rowEnd">${i || k === 4 ? `<span class="ok">${icon("tick")}已备齐</span>` : k === 5 ? "待核对" : k === 2 ? btn("采购入库", "buy", "line") : btn(k === 1 ? "正在预留…" : "预留 " + avail + " 件", "reserve", "primary", "", k === 1)}</div></div>`,
   )
   .join("")}`
 }
 <p>按订单快照核对同木种、同规格、同单位的库存。整板按张管理，不计入零件可用量。</p>
  <div class="between"><h3>材料库存</h3><div class="actions">${btn("混排与余料", "open:C05", "line")}${btn("采购与支出", "open:C08", "line")}${btn("新增材料并入库", "add", "line", icon("plus"))}</div></div>
 <div class="between rule"><div>白橡木腿　456 × 32 × 32 mm<small>库存行 A　${k === 6 ? "待核对" : `在库 ${held + avail} 件　预留 ${held} 件　可用 ${avail} 件`}</small></div>${btn("采购入库", "buy", "line")}</div>
 `;
}
function purchase() {
  const x = s.snapshot || product(),
    [l, , a, b, c] = parts(x).rows[1];
  return `<div class="sheet"><div class="between"><h3>${s.purchase === 2 ? "新增材料并入库" : "采购入库"}</h3>${btn("关闭 ×", "dismiss", "plain")}</div>${s.purchase === 2 ? `<div class="fields"><label>材料名称与规格<input value="${woods[x.m]}${l} ${a} × ${b} × ${c} mm"></label><label>类别${select("type", ["木材", "五金"], 0, "类别")}</label><label>单位<input value="件"></label><label>补货线<input type="number" value="1"></label></div>` : "<p>白橡木腿　456 × 32 × 32 mm</p>"}<label>入库数量（件）<input type="number" min="1" value="1" readonly></label><div class="fields"><label>供应商（选填）<input value="青禾木业"></label><label>采购批次<input placeholder="留空自动生成"></label><label>采购单价（元 / 件）<input type="number" min="0" step="0.01" aria-describedby="priceHint"></label></div><p class="small" id="priceHint">未填单价的批次可入库，暂不能登记付款。</p>${btn("确认入库 1 件", "purchased", "primary")}</div>`;
}
function planRow(x, i, cloud = false) {
  return `<div class="receipt rule"><div class="tiny">${model(x)}</div><div>${spec(x)}<small>${cloud ? "云端 · 第 6 版" : "本地"}　03/21 16:20</small></div>${btn("重新编辑", cloud ? "cloud" : "edit:" + i, "line")}</div>`;
}
function account() {
  const k = s.account,
    reg = k === 2;
  return `<div class="between"><h2>我的方案</h2>${s.auth ? btn("客户与订单工作台", "open:C02", "primary", icon("list")) : ""}</div>
 <p>${s.auth ? "云端记录属于当前账户。本地记录由你选择导入。" : "方案保存在当前浏览器。登录后可选择导入，本地记录不会自动上传。"}</p>
 ${k === 5 ? `<div class="sheet"><h3>云端已有更新</h3><p>当前编辑基于第 5 版，云端已更新至第 6 版。下方为未保存的输入。</p><label>方案名称<input data-key="planName" value="${esc(s.planName ?? "窗边几 · 改宽 460 mm")}"></label><div class="actions">${btn("保留本地副本", "copy", "primary")}${btn("重新载入云端", "reload", "line")}</div></div>` : ""}
 ${k === 6 ? notice("登录已失效，未提交的内容仍保留在本页。请重新登录。", "", "", true) + `<label>未提交的要求<textarea data-key="wish">${esc(s.wish)}</textarea></label>` : ""}
 <div class="spread account"><div><h3>本地方案</h3>${s.plans.length ? s.plans.map((x, i) => planRow(x, i)).join("") : `<p>还没有方案，去自由设计试试</p>${btn("去自由设计", "open:A03", "line")}`}
 ${s.auth ? `<h3>云端方案</h3>${planRow(s.cloud || { ...product(), m: 1 }, 0, true)}` : ""}</div>
 <div class="sheet"><h3>${s.auth ? "已登录" : reg ? "创建账户" : "登录账户"}</h3>
 ${s.auth ? `<p>studio@example.com　云端可用</p>${k === 4 ? `<label class="check"><input type="checkbox" checked> ${works[s.plans[0]?.id || 0][0]} · 本地方案</label><label class="check"><input type="checkbox"> 手记与练习进度</label><p class="small">仅上传勾选的记录，保留本地副本。</p>${btn("确认导入", "imported", "primary")}` : s.imported ? notice("已导入所选方案，已保留本地副本。") : btn("选择本地记录导入", "import", "line")}${btn("退出登录", "logout", "plain")}` : `<p class="small">设计稿演示账户，请勿填写真实密码。</p><label>邮箱<input type="email" autocomplete="off" value="studio@example.com"></label><label>密码<input type="password" autocomplete="new-password" placeholder="10–128 个字符"></label><div class="actions">${btn(reg ? "注册并登录" : "登录", "login", "primary")}${btn(reg ? "已有账户" : "注册", reg ? "signin" : "register", "plain")}</div>`}</div></div>`;
}
function client() {
  const k = s.client,
    x = s.snapshot || product();
  return `${deskNav()}<div class="between"><h2>客户与咨询</h2>${btn("新建客户", "newClient", "line", icon("plus"))}</div>
 ${
   k === 3
     ? notice("咨询读取失败，原记录未变更。", "重试", "readClient", true)
     : `<div class="spread customers"><aside><h3>客户资料</h3>${s.newClient ? `<label>姓名<input data-key="newName" maxlength="160"></label><label>联系方式<input maxlength="240"></label><label>偏好与备注<textarea></textarea></label>${btn("保存客户", "createClient", "primary")}` : `<p>${esc(s.customer || "林先生")}　<small>客户 0321 · 偏好白橡木</small></p><div class="rule">客厅窗边，预留窗帘空间。</div>`}</aside>
 <div><div class="between"><h3>窗边定制咨询</h3><span class="badge">${s.quote === 4 ? "已报价" : k === 4 ? "已关闭" : k ? "评估中" : "已收到"}</span></div><small>03/21 10:20 · 设计快照</small>
 <div class="receipt"><div class="tiny">${model(x)}</div><div>${spec(x)}</div></div><p class="writing">${esc(s.request ?? sample)}</p>
 <div class="between rule"><div>关联客户　${k ? esc(s.customer || "林先生") : "未关联"}</div>${btn(k ? "解除关联" : "选择" + esc(s.customer || "林先生"), k ? "unlink" : "link", "line")}</div>
 ${s.quote !== 4 ? `<div class="between rule">咨询状态 ${select("status", ["已收到", "评估中", "已关闭"], k === 4 ? 2 : k ? 1 : 0, "咨询状态")}</div>` : ""}
 <div class="rule"><h3>沟通记录</h3>${k === 2 ? `<p class="writing">${esc(s.sentLog || "已核对窗边尺寸")}<small>03/21 14:30</small></p>` : ""}
 <label><textarea rows="2" data-key="log" placeholder="记录核对结果" maxlength="10000">${esc(s.log ?? (k === 1 ? "已核对窗边尺寸" : ""))}</textarea></label>${btn("添加记录", "log", "line", "", !(s.log ?? (k === 1 ? "已核对窗边尺寸" : "")).trim())}</div>
 <div class="between rule"><h3>内部报价</h3>${btn(k === 4 ? "只读查看" : "打开报价", "open:C02-Q", "primary")}</div></div></div>`
 }`;
}
function costing() {
  const k = s.quote,
    locked = k === 4 || s.client === 4,
    fees = k === 2 ? [0, 0, 0, 0, 0, 0] : s.fees;
  const subtotal = fees.slice(0, 5).reduce((a, b) => a + b, 0),
    total = Math.ceil((subtotal * (100 + fees[5])) / 100),
    invalid = fees.some(
      (n, i) => !Number.isInteger(n) || n < 0 || n > (i === 5 ? 100 : 1e8),
    );
  return `${deskNav()}<div class="between"><h2>内部报价</h2>${btn("返回咨询", "open:C02", "plain")}</div><p>${s.snapshot ? works[s.snapshot.id][0] : "窗边几"}　/　${s.snapshot && !s.client ? "未关联客户" : esc(s.customer || "林先生")}　·　仅工作台可见</p>
 ${
   k === 1
     ? '<div class="sheet placeholder">正在读取报价…</div>'
     : k === 5
       ? notice("报价读取失败，已暂停编辑。", "重试", "readQuote", true)
       : `<div class="spread cost"><div><h3>费用明细</h3>
 ${["材料", "五金连接件", "工时", "涂装", "运费", "预留比例"].map((l, i) => `<label class="fee">${l}<input data-fee="${i}" type="number" min="0" max="${i === 5 ? 100 : 100000000}" value="${fees[i]}" ${locked ? "readonly" : ""}>${i === 5 ? "%" : "元"}</label>`).join("")}
 <label>内部备注<textarea rows="2" maxlength="10000" data-key="remark" ${locked ? "readonly" : ""}>${esc(s.remark || "含同城配送，未含上楼安装。")}</textarea></label></div>
 <div class="sheet"><h3>报价核对</h3>${notice(locked ? "报价已锁定，仅供查看" : invalid ? "请输入范围内的非负整数，预留比例最高 100%。" : k === 2 ? "尚无报价草稿" : k === 3 ? "修改未保存，建单前请先保存。" : "已保存内部草稿", "", "", invalid || k === 3)}
 <div class="between rule">费用小计<span>${invalid ? "—" : money(subtotal)}</span></div><div class="between rule">上浮预留<span>${invalid ? "—" : fees[5] + "%"}</span></div><div class="between rule">当前合计<strong>${invalid ? "—" : money(total)}</strong></div>
 <div class="rule">已保存报价<b class="amount">${k === 2 || s.none ? "—" : money(s.savedTotal ?? 2640)}</b></div>
 ${locked ? (s.client === 4 ? "咨询已关闭。" : btn("查看订单", "open:C04", "line")) : `<p class="small">线下核对快照和金额后，登记客户确认。建单将锁定报价。</p><div class="actions">${btn("保存报价草稿", "saveQuote", "line", "", invalid)}${btn("确认并创建订单", "order", "primary", "", k !== 0 || invalid)}</div>`}</div></div>`
 }`;
}
const stages = ["客户确认", "制作中", "待交付", "已完成", "", "已取消"];
function order() {
  const k = s.stage,
    issued = actualIssue(),
    left = issued - s.returned - s.cost.split,
    held = k < 2 ? 7 - issued : 0,
    avail = 10 - issued + s.returned - held,
    bad = s.qty > left || s.qty < 1 || !Number.isInteger(s.qty);
  const events = stages.slice(0, k === 5 ? (s.beforeCancel ?? 0) + 1 : k + 1);
  if (k === 5) events.push(stages[k]);
  return `${deskNav()}${orderHead("订单与流水", stages[k])}<div class="spread orders"><div><div class="between"><h3>订单阶段</h3><strong>${money(s.savedTotal ?? 2640)}</strong></div>
 <ol class="history">${events.map((l, i) => `<li>${l}<small>03/${21 + i}　10:30 · ${esc(s["event" + i] || ["登记线下确认", "开工并领料", "制作结束", "已交付"][l === stages[5] ? 4 : i] || "订单取消")}</small></li>`).join("")}</ol>
 ${
   k < 3
     ? `<label>阶段备注<textarea rows="2" data-key="eventText" placeholder="登记此次变更" maxlength="5000">${esc(s.eventText || "")}</textarea></label><div class="actions">${btn(["开工并领料", "转为待交付", "登记完成"][k], "next", "primary", "", k === 1 && s.job.tracked && !s.job.checked)}${k === 0 ? btn("查看用料建议", "open:C03", "line") : ""}${k < 2 ? btn(k ? "登记工序" : "分批开工", "open:C06", "line") : ""}</div>
 <div class="cancel">${s.cancel ? notice("取消后仅释放未领用的预留。已领材料需另行退库。", "确认取消", "cancelled", true) + btn("保留订单", "stay", "line") : btn("取消订单", "cancel", "plain danger")}</div>`
     : `<p>订单阶段已锁定。${issued ? "可核实原规格余料后另行退库。" : "未领用的预留已释放。"}</p>`
 }</div>
 <div class="sheet ledger"><small>独立板材库存 · 单位：张</small><div class="between"><h3>白蜡木板 18 mm</h3>${avail <= 3 ? '<b class="warn">建议补货</b>' : ""}</div>
  <div class="figures">${[avail + held, held, avail, 3].map((v, i) => `<div><small>${["在库", "预留", "可用", "补货线"][i]}</small>${v} 张</div>`).join("")}</div>
  <h3>库存流水</h3>${[["采购入库", 10], ["本单预留", 7], ...(issued ? [[s.job.batch ? "分批领料合计" : "开工领料", issued]] : []), ...(k >= 2 && issued < 7 ? [["释放预留", 7 - issued]] : []), ...(s.cost.split ? [["已裁切", s.cost.split]] : []), ...(s.returned ? [["余料退库", s.returned]] : [])].map(([l, n], i) => `<div class="between rule"><small>03/${20 + i}　10:30</small>${l}<span>${n} 张</span></div>`).join("")}
  ${left ? `<label>退回原规格板材 · 最多可退 ${left} 张<input data-select="qty" type="number" min="1" max="${left}" value="${s.qty}"></label>${bad ? '<p class="warn">请输入正整数，最多可退 ' + left + " 张</p>" : ""}${btn("登记退库", "backStock", "line", "", bad)}` : `<small>${k ? "暂无可退数量。" : "可选一次领用或分批开工。"}</small>`}</div></div>${actions(jumpTo("C07"), jumpTo("C09", "客户收退款示例"), jumpTo("C11"))}`;
}
