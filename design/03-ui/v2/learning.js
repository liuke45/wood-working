const toolData = [
  [
    "角尺",
    "定位与划线",
    "让尺座贴紧基准边，沿尺身标记切线。",
    "检查墨线是否垂直，偏移时重新贴靠。",
  ],
  [
    "木刨",
    "顺纹刨削",
    "观察木纹走向与刨底接触面。",
    "顺纹时刨花连贯，逆纹可能引起撕裂。",
  ],
  [
    "木锯",
    "沿线切割",
    "区分保留侧与废料侧，先看清锯路。",
    "锯缝在废料一侧。偏斜会改变净长。",
  ],
  [
    "木凿",
    "修整榫眼",
    "核对榫眼边界与进深，再看四角。",
    "过深会削弱剩余木料，返回剖面检查。",
  ],
  [
    "木槌",
    "试装与观察",
    "先核对榫眼中心与榫头方向。",
    "榫肩应贴合，感到阻力时先检查间隙。",
  ],
];
function closeTool(i) {
  return `<svg class="bench" role="img" aria-label="${toolData[i][1]}关键帧" viewBox="0 0 660 440">
 <image href="assets/0.webp" x="33" y="115" width="590" height="234" preserveAspectRatio="xMidYMid slice"/><path fill="#a0764a" d="M33 349h590v24H33z"/>
 <path d="M322 110v245" stroke="#70360f" stroke-width="3" stroke-dasharray="8 4"/>
 <g stroke="#3c3830" stroke-width="2" fill="#dddcd3">${
   [
     '<path d="M273 35h45v312h-45zM177 347h235v40H177z"/><path d="M318 48v292" stroke-width="15" stroke-dasharray="2 9"/><path fill="#405646" d="M280 347v-15h25v15"/>',
     '<rect x="190" y="162" rx="6" width="289" height="130" fill="#b98250"/><path fill="#484747" d="M286 172h62v110h-62z"/><path d="M345 193c73-60 117 88 44 60s31-50 36-12" fill="none" stroke="#fff1cd" stroke-width="12"/>',
     '<path d="M328 58h95v198l-30 43h-65zM337 299h35v119h-35z"/><path d="M329 60v233" stroke-dasharray="3 5" stroke-width="6"/><path d="M337 299h35v119h-35z" fill="#805233"/>',
     '<path fill="#65462e" d="M250 155h110v140H250z"/><path d="M323 162h34l-6 121h-22z"/><rect x="319" y="260" width="42" height="145" rx="15" fill="#7c502d"/>',
     '<rect x="254" y="147" width="126" height="153" fill="#a5764f"/><g transform="rotate(-24 345 205)" fill="#d3ad78"><rect x="314" y="180" width="42" height="240"/><rect x="205" y="110" width="274" height="110" rx="12"/></g>',
   ][i]
 }</g><g font-size="22" fill="#303e33"><text x="34" y="68">${["基准边 ↓", "顺纹方向 →", "保留侧", "榫眼边界", "榫肩贴合"][i]}</text><text x="460" y="414">${["贴靠 · 划线", "刨花 · 接触面", "锯缝 · 废料侧", "进深 · 清角", "对位 · 间隙"][i]}</text></g></svg>`;
}
function workshop() {
  const k = s.tool,
    i = k > 1 && k < 7 ? k - 2 : 0,
    data = toolData[i],
    active = k > 0 && k < 7;
  return `<div class="between"><h2>木工房</h2><small>固定镜头　/　${active && k > 1 ? "工作台特写" : "全景"}</small></div>
 <div class="spread"><div class="shop scene">${active && k > 1 ? closeTool(i) : `<img src="assets/workshop.webp" alt="木料架、工具墙、工作台、设计桌与成品架">${toolData.map(([t], j) => `<button style="left:${[35, 43, 54, 62, 71][j]}%" class="dot ${k === 1 && !j ? "chosen" : ""}" data-do="tool:${j}" aria-label="取${t}">${j + 1}</button>`).join("")}`}</div>
 <div><h3>工具墙</h3><div class="tabs toolset">${toolData.map(([t], j) => tab(t, "tool:" + j, active && i === j)).join("")}</div>
 ${active ? `<h3>${data[0]} · ${data[1]}</h3><p>${data[2]}</p>${k > 1 ? notice(data[3]) : ""}` : `<h3>${k === 7 ? "工具已归位" : "从一把角尺开始"}</h3><p>选取墙上的工具，走近工作台，看看木料上的第一条线如何定位。</p>`}
 <div class="actions">${btn(active ? (k === 1 ? "查看定位特写" : "重播") : "取下角尺", active ? (k === 1 ? "runTool" : "replay") : "tool:0", "primary")}${active ? btn("归位", "returnTool", "line", icon("reset")) : ""}${btn("写手记", "open:B04", "plain", icon("pencil"))}</div>
 <p class="small">教学示意。实操前须固定木料，做好防护并接受现场指导。</p></div></div>`;
}
const timberFacts = [
  ["浅麦色，木射线明显", "桌面、柜门", "偏硬，先试钻", "及时擦干水迹"],
  ["深褐色，细腻波纹", "边几、抽屉面", "易切削，注意逆纹", "避免局部暴晒"],
  ["暖红棕，纹理细密", "桌面、饰板", "易刨削，先试色", "均匀避光，减缓色差"],
  ["浅奶黄，山纹清晰", "椅腿、框架", "韧性高，注意撕裂", "防潮，保持通风"],
  ["淡粉色，细短射线", "弯木、玩具", "硬度较高，预钻孔", "远离热源"],
  ["淡黄色，年轮清楚", "搁板、轻框架", "偏软，注意压痕", "避免重物磕碰"],
];
function atlas() {
  const pair = [s.woodA, s.woodB];
  return `<div class="between"><h2>木材图鉴</h2><small>同一观察尺度 · 六种常用木材</small></div>
 ${s.localPrice ? notice("目录读取失败，下方为本地示例价。", "重试", "catalog", true) : ""}
 <div class="compare"><div class="woodrow"><span>选择木种</span>${pair.map((v, i) => `<div>${grain(v)}${select("wood" + i, woods, v, i ? "右侧木材" : "左侧木材")}</div>`).join("")}</div>
 ${["色泽与纹理", "适用部位", "加工特点", "日常保养", s.localPrice ? "本地示例价" : "示例单价"].map((l, j) => `<div class="woodrow"><span>${l}</span>${pair.map((v) => `<div>${j === 4 ? money(price[v]) + "/m³" : timberFacts[v][j]}</div>`).join("")}</div>`).join("")}
 <div class="woodrow"><span>自由设计</span>${pair.map((v) => btn("应用此木种", "apply:" + v, "line")).join("")}</div></div><p class="small">木纹为 AI 生成的概念样本。天然色差、光照和涂装均会改变外观，请以实物小样为准。</p>`;
}
function joinery() {
  const k = s.fit,
    j = s.joinType ?? (k === 3 ? 3 : 0),
    angle = j === 3;
  return `<div class="between"><h2>连接结构</h2><div class="tabs">${joint.map((t, i) => tab(t, "join:" + i, j === i)).join("")}</div></div>
 <div class="spread"><div class="scene">${jointView(k === 3 ? 1 : k, j)}</div><div>
 <small>剖面示意　/　${goals[j]}</small><h3>${joint[j]} · ${k === 2 ? "过紧" : k === 0 ? "分离" : "已贴合"}</h3><p>${["榫头藏在腿内，榫肩贴住基准面。", "榫头穿出桌腿，端木纹可见。", "榫片插入两侧的榫眼，先对齐中心线。", "角码贴合围板和桌腿，沿孔位固定。"][j]}</p>
 ${angle ? "<p>拆装先检查孔位与螺栓，避免反复拧紧损伤木材。</p>" : `<div class="field rule">榫厚${select("thickness", ["12 mm · 标准", "14 mm · 加厚"], k === 2 ? 1 : 0, "榫厚")}</div><div class="between rule">榫眼宽度<span>12 mm</span></div>`}
 ${k === 2 ? notice("超出 2 mm，无法进入榫眼。先复核尺寸与孔深，切勿强行敲入。", "", "", true) : `<p>${k === 0 ? "沿箭头方向试装，观察榫肩间隙。" : "基准面贴合。横向受力时仍须核对连接强度。"}</p>`}
 <div class="actions">${btn("拆开", "apart", "line")}${btn("试装", "try", "primary")}${btn("复位", "standard", "plain", icon("reset"))}</div><p class="small">仅作几何演示，承重及配合公差须通过实测核对。</p>${btn("去木工房练习", "open:B01", "plain", icon("cube"))}</div></div>`;
}
function notebookView() {
  return `<div class="between"><h2>木工手记</h2><small>${s.auth ? "云端 · 当前账户" : "本地 · 仅当前浏览器"}</small></div>
 <div class="spread journal"><div><label>今天观察到了什么？<textarea data-key="memo" maxlength="20000" rows="6" placeholder="记下木纹、尺寸或试装时的疑问…">${esc(s.memo)}</textarea></label>
 ${s.noteFail ? notice("保存失败，原文已保留。", "重试", "note", true) : s.notes.length ? notice("手记已保存到" + (s.auth ? "云端。" : "本地。")) : ""}${btn("保存手记", "note", "primary", icon("save"), !s.memo.trim())}</div>
 <div><h3>历史手记</h3>${s.notes.length ? s.notes.map((n) => `<article class="rule"><small>2026 年 3 月 21 日　${s.auth ? "云端" : "本地"}</small><p class="writing">${esc(n)}</p></article>`).join("") : "<p>还没有手记。试装一次，记录榫肩是否贴合。</p>" + btn("观察连接", "open:B03", "line")}</div></div>`;
}
