import { materials, dispose } from "./wood";
export function mountShop(root, ready, mark) {
  const $ = (s) => root.querySelector(s),
    tools = root.querySelectorAll("button[data-tool]");
  const controller = new AbortController();
  const { signal } = controller;
  const moving = $("#moving"),
    intro = $("#result").textContent;
  function reset() {
    moving.getAnimations().forEach((a) => a.cancel());
    moving.style.opacity = 0;
    root
      .querySelectorAll("use[data-tool]")
      .forEach((g) => (g.style.opacity = 1));
    $("#mark").style.opacity = $("#curl").style.opacity = 0;
    $("#result").textContent = intro;
    $("#camera").classList.remove("zoom");
  }
  $("#reset").addEventListener("click", reset, { signal });
  function play(tool) {
    mark(tool === "plane" ? "刨削" : "定位");
    reset();
    const plane = tool === "plane";
    $("#camera").classList.add("zoom");
    root.scrollIntoView({ block: "center" });
    $(`use[data-tool=${tool}]`).style.opacity = 0;
    moving.setAttribute("href", "#" + tool);
    moving.style.opacity = 1;
    const frames = plane
      ? [
          [593, 202],
          [286, 355],
          [286, 355],
          [493, 355],
        ]
      : [
          [466, 210],
          [360, 347],
          [360, 370],
          [360, 370],
        ];
    const anim = moving.animate(
      frames.map(([x, y]) => ({ transform: `translate(${x}px,${y}px)` })),
      {
        duration: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? 0
          : 1900,
        fill: "forwards",
        easing: "ease-in-out",
      },
    );
    $("#result").textContent = plane
      ? "木刨沿木面向前推，刨口卷起一片薄薄的刨花。"
      : "角尺贴住基准边，沿尺身标出与它垂直的线。";
    anim.onfinish = () => {
      if (anim.playState === "finished")
        $(plane ? "#curl" : "#mark").style.opacity = 1;
    };
  }
  root
    .querySelectorAll("[data-tool]")
    .forEach((el) =>
      el.addEventListener("click", () => play(el.dataset.tool), { signal }),
    );

  function selectTool(name) {
    tools.forEach((el) =>
      el.setAttribute("aria-pressed", el.dataset.tool === name),
    );
  }
  root.querySelectorAll("[data-tool]").forEach((el) =>
    el.addEventListener("click", () => selectTool(el.dataset.tool), {
      signal,
    }),
  );

  $("#reset").addEventListener("click", () => selectTool(null), { signal });
  const T = window.THREE,
    reduce = matchMedia("(prefers-reduced-motion:reduce)");
  if (!ready || !T) return () => controller.abort();
  const svg = root.querySelector("svg"),
    view = document.createElement("div");
  let r;
  try {
    r = new T.WebGLRenderer({ antialias: true });
  } catch {
    return () => controller.abort();
  }
  const { material, softened, tex } = materials(T);
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-400, 400, 340, -340, 1, 5000),
    canvas = r.domElement;
  scene.background = new T.Color(0xeae6dc);
  scene.add(new T.HemisphereLight(0xfff9ec, 0xe6d5c1, 1.85));
  const sun = new T.DirectionalLight(0xfff2dc, 2.3);
  sun.position.set(470, 850, 410);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -850,
    right: 850,
    top: 850,
    bottom: -850,
    far: 2400,
  });
  sun.shadow.normalBias = 1;
  scene.add(sun);
  const oak = material(0xdfaf7b, true),
    timber = material(0xbb814d, true),
    iron = material(0x41423e),
    cream = material(0xf2ebde);
  // Project edge vertices onto a rounded box, keeping flat faces and their UVs.
  function box(parent, m, x, y, z, w, h, d) {
    const mesh = new T.Mesh(
      softened(w, h, d),
      typeof m === "number" ? material(m) : m,
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(scene, 0xe6ddcd, 0, -11, 0, 4000, 22, 4000);
  let focus = 0;
  function draw() {
    cam.position.set(430 - 360 * focus, 850 + 120 * focus, 1440 - 400 * focus);
    cam.lookAt(0, 346 - 79 * focus, 110 * focus);
    cam.zoom = 1 + 1.04 * focus;
    cam.updateProjectionMatrix();
    r.render(scene, cam);
  }
  view.style.cssText =
    "position:relative;min-width:0;overflow:hidden;aspect-ratio:" + "4/3";
  canvas.style.cssText =
    "width:100%;height:100%;display:block;touch-action:pan-y";
  view.append(canvas);
  let frame;
  function tween(duration, update) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    function tick(now) {
      const t = reduce.matches ? 1 : Math.min(1, (now - start) / duration);
      update(t * t * (3 - 2 * t));
      draw();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  {
    box(scene, cream, 0, 400, -280, 2300, 1150, 25);
    box(scene, timber, 0, 497, -248, 810, 304, 22);
    for (let x = -370; x <= 370; x += 37)
      for (let y = 380; y < 640; y += 42)
        box(scene, 0x745439, x, y, -235, 4, 4, 3);
    for (let x of [-305, -255, -205, 235, 285, 335]) {
      box(scene, iron, x, 462, -210, 12, 111, 9);
      box(scene, oak, x, 547, -210, 86, 23, 22).rotation.z = Math.PI / 2;
    }
    for (let x of [-303, 303])
      for (let z of [-92, 230])
        box(scene, timber, x, 110, z, 220, 41, 41).rotation.z = Math.PI / 2;
    box(scene, timber, 0, 239, 70, 750, 38, 418);
    box(scene, oak, 0, 274, 80, 424, 32, 135);
    const items = { plane: new T.Group(), square: new T.Group() };
    scene.add(...Object.values(items));
    box(items.plane, timber, 0, 17, 0, 123, 34, 52);
    box(items.plane, iron, 0, 44, 0, 12, 47, 43).rotation.z = 0.35;
    box(items.square, iron, 0, 3, 0, 16, 6, 159);
    box(items.square, timber, 51, 3, 76, 118, 18, 14);
    // Tool details and floor-standing timber rack.
    const brass = material(0xc19657);
    brass.metalness = 0.52;
    for (let x = -72; x <= 55; x += 5)
      box(items.square, brass, 3, 6.2, x, x % 10 === -2 ? 9 : 5, 0.45, 1);
    box(items.plane, brass, 0, 2, 0, 118, 3, 51);
    box(items.plane, oak, -18, 28, 0, 18, 16, 91);
    box(items.plane, brass, 9, 38, 0, 10, 9, 47);
    box(items.plane, iron, 21, 34, 0, 14, 2, 36);
    for (const x of [-376, -8, 369]) box(scene, iron, x, 596, -210, 7, 10, 48);
    box(scene, oak, 0, 610, -195, 760, 15, 86);
    for (let i = 0; i < 4; i++) {
      const jar = new T.Mesh(
        new T.CylinderGeometry(22, 20, 38 + i * 5, 24),
        i % 2 ? cream : iron,
      );
      jar.position.set(-325 + i * 60, 637 + i * 2.5, -193);
      jar.castShadow = true;
      scene.add(jar);
      box(
        scene,
        timber,
        jar.position.x,
        jar.position.y + 20 + i * 2.5,
        -193,
        43,
        5,
        43,
      );
    }
    for (let i = 0; i < 3; i++)
      box(
        scene,
        i % 2 ? cream : oak,
        237,
        626 + i * 16,
        -195,
        155 - i * 14,
        16,
        69,
      );
    for (const z of [-90, 230]) box(scene, timber, 0, 64, z, 580, 24, 30);
    for (const x of [-300, 300])
      box(scene, timber, x, 65, 70, 290, 20, 29).rotation.y = Math.PI / 2;
    box(scene, timber, 0, 85, 70, 638, 18, 350);
    for (let i = 0; i < 3; i++)
      box(
        scene,
        i === 1 ? timber : oak,
        -100 + i * 8,
        105 + i * 22,
        145,
        305,
        22,
        136,
      );
    for (let i = 0; i < 6; i++)
      box(scene, iron, -270 + i * 108, 258, 182, 10, 1, 10);
    const line = box(scene, iron, -97, 290.5, 80, 1, 1, 134);
    const curl = new T.Mesh(new T.TorusGeometry(14, 2, 8, 32, 5.7), oak);
    curl.position.set(193, 304, 80);
    scene.add(curl);
    function home() {
      items.plane.position.set(83, 465, -197);
      items.square.position.set(-116, 499, -191);
      items.square.rotation.x = -Math.PI / 2;
      line.visible = curl.visible = false;
    }
    home();
    function run(key) {
      home();
      let f = focus;
      const obj = items[key],
        plane = key === "plane",
        from = obj.position.clone();
      tween(1850, (t) => {
        const u = Math.min(1, t * 1.8),
          v = Math.max(0, (t - 0.56) / 0.44);
        focus = f + (1 - f) * u;
        obj.position.lerpVectors(
          from,
          new T.Vector3(plane ? -141 : -105, 290, 80),
          u,
        );
        obj.position.y += 90 * Math.sin(Math.PI * u);
        if (plane) {
          obj.position.x += v * 279;
          curl.visible = v > 0.93;
        } else {
          obj.rotation.x = (-(1 - u) * Math.PI) / 2;
          line.visible = v > 0.4;
        }
      });
    }
    tools.forEach((b) =>
      b.addEventListener("click", () => run(b.dataset.tool), { signal }),
    );
    $("#reset").addEventListener(
      "click",
      () => {
        home();
        const f = focus;
        tween(700, (t) => (focus = f * (1 - t)));
      },
      { signal },
    );
    canvas.onclick = (e) => {
      const rect = canvas.getBoundingClientRect(),
        ray = new T.Raycaster();
      ray.setFromCamera(
        {
          x: (2 * (e.clientX - rect.left)) / rect.width - 1,
          y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
        },
        cam,
      );
      const hit = ray.intersectObjects(Object.values(items), true)[0];
      if (hit) tools[hit.object.parent === items.plane ? 1 : 0].click();
    };
  }
  const initialSize = Math.max(320, svg.clientWidth);
  r.setSize(initialSize, initialSize * 0.75, false);
  draw();
  svg.style.display = "none";
  svg.after(view);
  const observer = new ResizeObserver(() => {
    if (view.clientWidth) {
      r.setSize(view.clientWidth, view.clientHeight, false);
      {
        cam.left = -550;
        cam.right = 550;
        cam.top = 412.5;
        cam.bottom = -412.5;
      }
      draw();
    }
  });
  observer.observe(view);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    observer.disconnect();
    view.remove();
    svg.style.display = "";
    tex.dispose();
    dispose(scene, r);
  };
}
