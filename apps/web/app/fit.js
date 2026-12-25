import { dispose } from "./wood";
export function mountFit(root, mark, initial) {
  const T = window.THREE,
    by = (id) => root.querySelector("#" + id);
  if (!T) return;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true });
  } catch {
    return;
  }
  const svg = by("rail").ownerSVGElement,
    slider = by("assembly"),
    buttons = [...by("jointTypes").children];
  const panel = document.createElement("div");
  panel.innerHTML = `<style>#fitView{width:100%;aspect-ratio:12/7;display:block;touch-action:none;cursor:grab}#fitView:active{cursor:grabbing}#fitBar{display:flex;gap:14px;flex-wrap:wrap;font-size:14px}#fitParams{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:16px 0 0}#library #fitParams label{display:block;margin:0}#fitParams output{float:right;font-variant-numeric:tabular-nums}#fitRead{display:block;background:#e7ecdf;padding:10px 14px;border-left:3px solid #62734e;font-size:14px}#fitRead[data-warn=true]{background:#f5e8db;border-color:#a95630}#fitParams input{display:block;margin:8px 0 14px}#fitBar button{margin:0}#fitParams label{font-size:14px}</style><div id="fitBar"><button id="mode">水平剖面</button><button id="ghost" aria-pressed="false">透明桌腿</button><button id="homeView">视角复位</button><button id="restoreFit">标准尺寸</button></div>`;
  svg.before(panel);
  const canvas = renderer.domElement;
  canvas.id = "fitView";
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "拖动或用方向键旋转榫卯");
  svg.before(canvas);
  svg.style.display = "none";
  const settings = document.createElement("div");
  settings.innerHTML = `<div id="fitParams"><label>榫厚 <output id="thickOut"></output><input id="thick" type="range" min="8" max="16" value="12"></label><label>卯深 <output id="depthOut"></output><input id="depth" type="range" min="10" max="50"></label></div><output id="fitRead" aria-live="polite"></output><div class="note" id="fitNote"></div>`;
  slider.parentElement.append(settings);
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-126, 126, 73.5, -73.5, 1, 1000);
  world.background = new T.Color(0xeeeae1);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  world.add(new T.HemisphereLight(0xfffcf4, 0xe5dacb, 1.7));
  const sun = new T.DirectionalLight(0xfff6df, 2);
  sun.position.set(4, 6, 3);
  world.add(sun);
  const post = new T.Group(),
    rail = new T.Group();
  world.add(post, rail);
  const material = (color) =>
    new T.MeshStandardMaterial({ color, roughness: 0.74 });
  const leg = material(0xb98556),
    board = material(0xd6a671),
    end = material(0x945334),
    inside = material(0x714323);
  const cube = new T.BoxGeometry();
  function block(parent, mat, x, y, z, w, h, d) {
    if (w <= 0) return;
    const part = new T.Mesh(cube, mat);
    part.scale.set(w, h, d);
    part.position.set(x, y, z);
    parent.add(part);
  }
  // Joint axis X. The shoulder mates at x=0. Four walls leave an open rectangular cavity.
  function cavity(group, mat, side, w, h, d, cut) {
    const x = (side * w) / 2;
    for (const sign of [-1, 1]) {
      block(group, mat, x, (sign * (h + 38)) / 4, 0, w, (h - 38) / 2, d);
      block(group, mat, x, 0, (sign * (d + 12)) / 4, w, 38, (d - 12) / 2);
    }
    block(group, inside, (side * (w + cut)) / 2, 0, 0, w - cut, 38, 12);
  }
  let yaw = 0.72,
    pitch = 0.32,
    kind = initial,
    length,
    depth,
    thickness,
    section = false;
  function render() {
    camera.position.set(
      42 + 370 * Math.sin(yaw) * Math.cos(pitch),
      370 * Math.sin(pitch),
      370 * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(42, 0, 0);
    renderer.render(world, camera);
  }
  function update() {
    const travel = 64 * (1 - slider.value / 100),
      limit = thickness > 12 ? length : Math.max(0, length - depth);
    rail.position.x = Math.max(limit, travel);
    const stopped = limit > 0 && travel <= limit;
    end.color.set(stopped ? 0xb53d24 : 0x945334);
    const status = by("fitRead");
    status.dataset.warn = limit > 0 || thickness < 12;
    let why =
      thickness > 12
        ? `榫厚超出 ${thickness - 12} mm，无法进入卯口。`
        : depth < length
          ? `卯眼浅了 ${length - depth} mm，榫肩无法贴合。`
          : "榫肩可以贴合。";
    if (thickness < 12) why += ` 厚度方向每侧留缝 ${(12 - thickness) / 2} mm。`;
    status.textContent =
      (stopped ? "试装受阻 · " : rail.position.x === 0 ? "已合拢 · " : "") +
      why;
    if (!section) render();
  }
  function rebuild() {
    length = [30, 50, 16][kind];
    depth = +by("depth").value;
    thickness = +by("thick").value;
    by("depthOut").textContent = depth + " mm";
    by("thickOut").textContent = thickness + " mm";
    by("fitNote").textContent =
      `卯宽 12 mm · ${kind === 2 ? "榫片外伸" : "榫长"} ${length} mm · 拖动旋转。按理想几何演示，未计加工公差。`;
    post.clear();
    rail.clear();
    cavity(post, leg, -1, 50, 102, 50, depth);
    if (kind === 2) cavity(rail, board, 1, 65, 60, 24, 17);
    else block(rail, board, 32.5, 0, 0, 65, 60, 24);
    const overlap = kind === 2 ? 16 : 0;
    block(
      rail,
      end,
      (overlap - length) / 2,
      0,
      0,
      length + overlap,
      38,
      thickness,
    );
    update();
  }
  function reset() {
    by("thick").value = 12;
    by("depth").max = [49, 50, 49][kind];
    by("depth").value = [32, 50, 17][kind];
    by("depth").disabled = kind === 1;
    rebuild();
  }
  const controller = new AbortController();
  buttons.forEach((b, i) =>
    b.addEventListener(
      "click",
      () => {
        kind = i;
        reset();
      },
      { signal: controller.signal },
    ),
  );
  by("restoreFit").onclick = reset;
  by("depth").oninput = by("thick").oninput = rebuild;
  by("ghost").onclick = () => {
    leg.transparent = !leg.transparent;
    leg.opacity = leg.transparent ? 0.22 : 1;
    leg.depthWrite = !leg.transparent;
    leg.needsUpdate = true;
    by("ghost").setAttribute("aria-pressed", leg.transparent);
    render();
  };
  by("mode").onclick = () => {
    section = !section;
    svg.style.display = section ? "block" : "none";
    canvas.style.display = section ? "none" : "block";
    settings.hidden = section;
    by("mode").textContent = section ? "返回三维试装" : "水平剖面";
    by("ghost").hidden =
      by("homeView").hidden =
      by("restoreFit").hidden =
        section;
    if (!section) update();
  };
  by("homeView").onclick = () => {
    yaw = 0.72;
    pitch = 0.32;
    render();
  };
  function rotate(dx, dy) {
    yaw -= dx;
    pitch = Math.min(1.52, Math.max(-1.52, pitch + dy));
    render();
  }
  let previous;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    previous = e;
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId) || !previous) return;
    rotate(
      (e.clientX - previous.clientX) * 0.012,
      (e.clientY - previous.clientY) * 0.012,
    );
    previous = e;
  };
  canvas.onkeydown = (e) => {
    const delta = {
      ArrowLeft: [-0.15, 0],
      ArrowRight: [0.15, 0],
      ArrowUp: [0, 0.15],
      ArrowDown: [0, -0.15],
    }[e.key];
    if (delta) {
      e.preventDefault();
      rotate(...delta);
    }
  };
  slider.addEventListener("fitprogress", update);
  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth) {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    }
  });
  observer.observe(canvas);
  reset();

  const feedback = new MutationObserver(() => {
    if (by("fitRead").textContent.includes("试装受阻")) mark("误差试装");
  });
  feedback.observe(by("fitRead"), { childList: true });
  return () => {
    feedback.disconnect();
    controller.abort();
    observer.disconnect();
    slider.removeEventListener("fitprogress", update);
    panel.remove();
    settings.remove();
    canvas.remove();
    svg.style.display = "";
    dispose(world, renderer);
  };
}
