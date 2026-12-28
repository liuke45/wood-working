const $ = (q) => document.querySelector(q),
  paper = $("#paper"),
  modal = $("dialog");
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const money = (n) => "¥" + n.toLocaleString("zh-CN");
const paths = {
  tick: "M4 12l5 5L20 6",
  ruler: "M3 6h18v12H3zM7 6v6m5-6v4m5-4v6",
  pencil: "M4 15L16 3l5 5L9 20l-6 1zM13 6l5 5",
  reset: "M5 7a9 9 0 1 1-1 9M5 2v6h6",
  plus: "M12 4v16M4 12h16",
  cube: "M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10",
  split: "M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5",
  zoom: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM15 15l6 6M7 10h6m-3-3v6",
  rotate: "M9 5l4 3-4 3M13 8C0 7-2 17 12 17s12-8 5-9",
  list: "M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1",
  save: "M5 3h14v18l-7-5-7 5z",
  down: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  warn: "M12 3l10 17H2zM12 9v4m0 3v1",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0",
};
function icon(key) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
function btn(label, act, cls = "", ic = "", disabled = false) {
  return `<button type="button" class="${cls}" data-do="${act}" ${disabled ? "disabled" : ""}>${ic}${label}</button>`;
}
function tab(label, act, on) {
  return `<button data-do="${act}" aria-pressed="${on}">${label}</button>`;
}
function select(id, values, val, label, indexes = values.map((_, i) => i)) {
  return `<select data-select="${id}" aria-label="${label}">${indexes.map((i) => `<option value="${i}" ${val === i ? "selected" : ""}>${values[i]}</option>`).join("")}</select>`;
}
function notice(text, label = "", act = "", warn = false) {
  return `<div role="status" class="notice ${warn ? "warning" : ""}">${icon(warn ? "warn" : "tick")}<div>${text}</div>${label ? btn(label, act, "plain") : ""}</div>`;
}
function header() {
  return `<header><button class="brand" data-do="open:A01"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M3 34V8l17 9L37 8v26l-8-4V20l-9 5-9-5v10zM11 6l9-5 9 5-9 5z"/></svg>木序<small>MU XU</small></button><nav>${[
    ["家具", "A02"],
    ["自由设计", "A03"],
    ["木材", "B02"],
    ["连接", "B03"],
    ["入坊", "B01"],
    ["手记", "B04"],
    ["我的方案", "C01"],
  ]
    .map(
      ([t, id]) =>
        `<button data-do="open:${id}" ${id === s.page || (id === "C01" && s.page.startsWith("C")) || (id === "A03" && ["A04", "A05"].includes(s.page)) ? 'aria-current="page"' : ""}>${id === "C01" ? icon("user") : ""}${t}</button>`,
    )
    .join("")}</nav></header>`;
}
const sample = "放在窗边，可用空间宽 500 mm，希望下层可以放书。";
const exampleNote =
  "窗边还要留出窗帘的宽度。\n先用余料试装，检查榫肩能否贴平。";
let s;
function init(page, frame = 0) {
  s = {
    page,
    frame,
    x: product(),
    hero: product(),
    goal: 0,
    space: 0,
    angle: 0,
    stock: 0,
    measure: false,
    auth: page.startsWith("C") && page !== "C01",
    wish: sample,
    notes: [],
    memo: "",
    plans: [product()],
    woodA: 0,
    woodB: 1,
    fit: 0,
    tool: 0,
    account: 0,
    client: 0,
    quote: 0,
    stage: 0,
    fees: [1000, 200, 800, 300, 100, 10],
    remark: "",
    qty: 1,
    mode: 0,
  };
  s.returned = 0;
  s.qty = 2;
  if (page === "A01") {
    if (frame === 1) {
      s.hero.m = 1;
      s.hero.n = 0;
      s.measure = true;
    }
    s.loading = frame === 2;
    s.failed = frame === 3;
  }
  if (page === "A02") s.space = frame;
  if (page === "A03") {
    if (frame === 1) {
      s.error = "w";
      s.draft = 710;
    }
    if (frame === 2) s.x.w = 460;
    s.explode = frame === 3;
    s.closeup = frame === 4;
    s.failed = frame === 5;
  }
  if (page === "A04") {
    s.fold = frame === 1;
    if (frame === 2) s.x.n = 0;
  }
  if (page === "A05") {
    s.auth = frame > 0;
    s.sent = frame === 2;
    s.sendFail = frame === 3;
    s.dialog = true;
  }
  if (page === "B01") s.tool = frame;
  if (page === "B02") s.localPrice = frame === 1;
  if (page === "B03") s.fit = frame;
  if (page === "B04") {
    s.memo = frame === 2 ? exampleNote : "";
    s.noteFail = frame === 2;
    s.auth = frame === 3;
    if ([1, 3].includes(frame)) s.notes = [exampleNote];
  }
  if (page === "C01") {
    s.account = frame;
    s.auth = [3, 4, 5].includes(frame);
    if (frame === 1) s.plans = [];
  }
  if (page === "C02") s.client = frame;
  if (page === "C02-Q" || page === "C03" || page === "C04") s.client = 1;
  if (page === "C03" || page === "C04") s.quote = 4;
  if (page === "C02-Q") {
    s.quote = frame;
    if (frame === 2) {
      s.none = true;
      s.fees.fill(0);
    }
    if (frame === 3) s.fees[0] = 1120;
  }
  if (page === "C03") {
    s.stock = frame < 7 ? frame : 2;
    s.purchase = frame >= 7 ? frame - 6 : 0;
  }
  if (page === "C04") {
    s.stage = frame === 4 ? 1 : frame >= 6 ? 3 : frame;
    s.cancel = frame === 4;
    s.returned = frame >= 6 ? 2 : 0;
    s.qty = frame === 7 ? 6 : 2;
  }
  if (page === "C04" && frame === 5) s.early = true;
  initBusiness(page, frame);
  render();
}
function content(id) {
  if (bizIds.includes(id)) return business(id);
  switch (id) {
    case "A01":
      return hero();
    case "A02":
      return gallery();
    case "A03":
    case "A05":
      return design();
    case "A04":
      return bill();
    case "C03":
      return stock();
    default:
      return extra(id);
  }
}
function render() {
  const focused = document.activeElement,
    key = focused?.dataset.do,
    sy = window.scrollY;
  const long = s.page === "ALL";
  const section = (id) =>
    `<section id="${id}" class="${id === "A01" ? "" : "wrap"}">${content(id)}</section>`;
  paper.innerHTML =
    header() +
    `<main class="${long ? "long" : ""}">${long ? ["A01", "A02", "A03", ...(s.showBill ? ["A04"] : []), "B01", "B02", "B03", "B04", "C01"].map(section).join("") : section(s.page)}</main>`;
  if (s.dialog) {
    modal.innerHTML = consultation();
    if (!modal.open) modal.showModal();
  } else if (modal.open) modal.close();
  paint();
  animateBoard(long, key);
  if (key)
    (s.dialog ? modal : paper)
      .querySelector(`[data-do="${key}"]`)
      ?.focus({ preventScroll: true });
  if (!s.dialog) scrollTo(0, sy);
}
let boardMotion, lastPage;
function animateBoard(long, key) {
  if (!window.gsap) return;
  const entering = lastPage !== s.page;
  lastPage = s.page;
  boardMotion?.revert();
  if (!entering && !long && !/^(wood:|shelf|measure)/.test(key || "")) return;
  boardMotion = gsap.matchMedia();
  boardMotion.add(
    "(prefers-reduced-motion: no-preference)",
    () => {
      const scope = document.querySelector("#paper main");
      if (!scope) return;
      const tl = gsap.timeline({ defaults: { ease: "power2.out", duration: 0.32, clearProps: "opacity,transform" } });
      const hero = scope.querySelector(".hero");
      if (entering && hero) {
        tl.from(hero.querySelector(".intro"), {y: 10, opacity: 0.6})
          .from(hero.querySelector(".room"), {opacity: 0.55, duration: 0.56}, 0);
      } else if (entering) {
        tl.from(scope.firstElementChild, {opacity: 0.7, y: 8});
      } else if (hero && /^(wood:|shelf|measure)/.test(key || "")) {
        const target = hero.querySelectorAll(key === "measure" ? ".dim" : "canvas");
        if (target.length) tl.from(target, { opacity: 0.65, duration: 0.18, clearProps: "opacity" });
      }
      if (long && window.ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        gsap.utils.toArray(":scope > section:not(#A01)", scope).forEach((section) => {
          if (section.getBoundingClientRect().top < innerHeight) return;
          gsap.fromTo(
            section,
            { y: 16, autoAlpha: 0.7 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.48,
              ease: "power2.out",
              scrollTrigger: {
                trigger: section,
                start: "top 88%",
                once: true,
              },
            },
          );
        });
      }
    },
  );
}
function go(id) {
  s.flash = "";
  if (
    s.page === "ALL" &&
    ["A01", "A02", "A03", "A04", "B01", "B02", "B03", "B04", "C01"].includes(id)
  ) {
    if (id === "A04") s.showBill = true;
    render();
    document.getElementById(id).scrollIntoView();
    return;
  }
  s.page = id;
  render();
  scrollTo(0, 0);
  paper.querySelector("h2,h1")?.setAttribute("tabindex", "-1");
  paper.querySelector("h2,h1")?.focus({ preventScroll: true });
}
function load(x) {
  s.x = { ...x };
  s.error = "";
  s.goal = x.j;
  s.angle = 0;
  s.closeup = s.explode = s.failed = s.savedMsg = false;
}
function download(text, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function act(a, i) {
  if (a === "biz") return businessAction(i);
  const x = s.x;
  switch (a) {
    case "open":
      return go(i);
    case "wood":
      s.hero.m = +i;
      break;
    case "shelf":
      s.hero.n = 1 - s.hero.n;
      break;
    case "measure":
      s.measure = !s.measure;
      break;
    case "retryModel":
      s.failed = s.loading = false;
      break;
    case "carry":
      load(s.hero);
      return go("A03");
    case "space":
      s.space = +i;
      break;
    case "work":
      load(product(+i));
      return go("A03");
    case "reset":
      load(product(x.id));
      break;
    case "whole":
    case "resetView":
      s.explode = s.closeup = false;
      s.angle = 0;
      break;
    case "split":
      s.closeup = false;
      s.explode = !s.explode;
      break;
    case "detail":
      s.closeup = !s.closeup;
      s.explode = false;
      break;
    case "rotate":
      s.angle = s.angle > 0.6 ? -0.3 : s.angle + 0.36;
      break;
    case "minus":
      x.n--;
      break;
    case "plus":
      x.n++;
      break;
    case "bill":
      s.fold = false;
      return go("A04");
    case "billShelf":
      x.n = x.n ? 0 : 1;
      break;
    case "fold":
      s.fold = !s.fold;
      break;
    case "save":
    case "saveList":
      s.plans = [{ ...x }, ...s.plans.filter((y) => spec(y) !== spec(x))];
      s.savedMsg = true;
      s.account = s.auth ? 3 : 0;
      if (a === "saveList") return go("C01");
      break;
    case "ask":
      s.dialog = true;
      s.sent = s.sendFail = false;
      break;
    case "close":
      s.dialog = false;
      render();
      paper.querySelector('[data-do="ask"]')?.focus({ preventScroll: true });
      return;
    case "download":
      return download(
        spec(x).replace("<br>", "\n") + "\n" + s.wish,
        "木序-需求单.txt",
      );
    case "csv": {
      const b = parts(x);
      return download(
        [
          spec(x).replace("<br>", " ") + ",,,,",
          "部件,件数,长 mm,宽 mm,厚 mm",
          ...b.rows.map((r) => r.join(",")),
          `${b.volume} m³  示例预算 ¥${b.total},,,,`,
          "概念尺寸，制作前请复核。围板为肩间净长，未计榫头、桌面固定件和加工余量。,,,,",
        ].join("\r\n"),
        "木序-清单.csv",
      );
    }
    case "print":
      return window.print();
    case "askLogin":
      s.dialog = false;
      s.returnAsk = true;
      return go("C01");
    case "send":
      s.sent = true;
      s.sendFail = false;
      s.snapshot = { ...x };
      s.request = s.wish;
      break;
    case "consult":
      s.dialog = false;
      s.client = 0;
      return go("C02");
    case "reserve":
      if (s.stock === 3) s.stock = 4;
      else if (s.stock === 0) {
        s.stock = 1;
        const old = s;
        setTimeout(() => {
          if (s === old && s.stock === 1) {
            s.stock = 2;
            render();
          }
        }, 700);
      }
      break;
    case "buy":
    case "add":
      s.purchase = a === "buy" ? 1 : 2;
      render();
      $(".sheet").scrollIntoView();
      return;
    case "dismiss":
      s.purchase = 0;
      break;
    case "purchased":
      s.purchase = 0;
      s.stock = 3;
      scrollTo(0, 0);
      break;
    case "refreshStock":
      s.stock = 0;
      break;
    default:
      return extraAction(a, i);
  }
  render();
}
document.onclick = (e) => {
  const el = e.target.closest("[data-do]");
  if (el && !el.disabled) act(...el.dataset.do.split(":"));
};
modal.oncancel = (e) => {
  e.preventDefault();
  act("close");
};
document.oninput = (e) => {
  const el = e.target;
  if (el.dataset.biz && el.matches("input[type=number],input[type=text]"))
    return businessChange(el);
  if (el.dataset.key) s[el.dataset.key] = el.value;
  if (["memo", "log"].includes(el.dataset.key))
    $(`[data-do="${el.dataset.key === "memo" ? "note" : "log"}"]`).disabled =
      !el.value.trim();
  if (el.hasAttribute("data-fee") || el.dataset.key === "remark") {
    const button = $('[data-do="order"]');
    if (button) button.disabled = true;
  }
  if (el.dataset.size && el.type === "range") {
    const k = el.dataset.size;
    s.x[k] = +el.value;
    s.error = "";
    $("#num" + k).value = el.value;
    const canvas = $(".designModel canvas");
    if (canvas) {
      const shape = canvas.dataset.shape.split(",");
      shape["iwdh".indexOf(k)] = el.value;
      canvas.dataset.shape = shape.join(",");
      paint();
      $(".legend").textContent = dims(s.x);
    }
  }
};
document.onchange = (e) => {
  const el = e.target,
    k = el.dataset.size,
    id = el.dataset.select,
    val = +el.value;
  if (el.id === "deskJump") return go(el.value);
  if (el.dataset.biz) {
    if (!el.matches("input[type=number],input[type=text]")) businessChange(el);
    return;
  }
  if (k) {
    if (!el.value || !el.validity.valid) {
      s.error = k;
      s.draft = el.value;
    } else {
      s.x[k] = val;
      s.error = "";
    }
    render();
    const field =
      el.type === "number" ? $("#num" + k) : $(`[data-size="${k}"]`);
    field?.focus({ preventScroll: true });
    return;
  }
  if (id === "work") load(product(val));
  else if (id === "species") s.x.m = val;
  else if (id === "goal") {
    s.goal = val;
    s.x.j = works[s.x.id][8].includes(val) ? val : 0;
  } else if (id === "joint") s.x.j = val;
  else return extraChange(el);
  render();
  $(`[data-select="${id}"]`)?.focus({ preventScroll: true });
};
const query = new URLSearchParams(location.search);
init(query.get("id") || "ALL", +query.get("f") || 0);
