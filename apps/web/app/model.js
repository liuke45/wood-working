import { materials, dispose } from "./wood";
export function mountModel(mount, hot, colors, stopSpin) {
  const T = window.THREE;
  if (!T) return null;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true });
  } catch {
    return null;
  }
  const { material, softened, tex } = materials(T);
  let state, explode, draw;
  const world = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 10000),
    model = new T.Group();
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  mount.append(renderer.domElement);
  world.background = new T.Color(0xedeae1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const wood = material(colors[0], true),
    contrast = material(0x8c4b2d, true),
    steel = material(0x525c59);
  world.add(model, new T.HemisphereLight(0xfff9ed, 0xe1d8c9, 1.9));
  const light = new T.DirectionalLight(0xfff4e0, 2.3);
  light.position.set(650, 1350, 640);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    top: 1450,
    bottom: -1450,
    left: -1450,
    right: 1450,
    far: 3800,
  });
  light.shadow.normalBias = 1;
  world.add(light);
  const floor = new T.Mesh(
    new T.PlaneGeometry(9000, 9000),
    new T.ShadowMaterial({ opacity: 0.15 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.add(floor);
  let yaw = 0.61,
    pitch = 0.4,
    focus,
    auto,
    drag;
  function render() {
    const scale =
      Math.max(state.h * 1.48, state.w * 0.99 + state.d * 0.6) *
      (explode ? 1.34 : 1);
    const ratio = mount.clientWidth / Math.max(1, mount.clientHeight);
    cam.top = scale / 2;
    cam.bottom = -scale / 2;
    cam.left = (-scale * ratio) / 2;
    cam.right = -cam.left;
    cam.position.set(
      Math.sin(yaw) * Math.cos(pitch) * 3400,
      state.h / 2 + Math.sin(pitch) * 3400,
      Math.cos(yaw) * Math.cos(pitch) * 3400,
    );
    cam.lookAt(0, state.h / 2, 0);
    cam.updateProjectionMatrix();
    renderer.render(world, cam);
    const p = focus.clone().project(cam);
    hot.style.left = Math.min(85, Math.max(15, (p.x + 1) * 50)) + "%";
    hot.style.top = Math.min(85, Math.max(12, (1 - p.y) * 50)) + "%";
  }
  function part(x, y, z, w, h, d, m = wood, axis = "x") {
    const g = softened(w, h, d);
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    if (axis === "y") mesh.rotation.z = Math.PI / 2;
    if (axis === "z") mesh.rotation.y = Math.PI / 2;
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
  draw = () => {
    model.children.forEach((m) => m.geometry.dispose());
    model.clear();
    const { w, d, h, shelves, joint, species } = state;
    const kind = state.kind || "side-table";
    const isCase = kind === "bookcase";
    const isDesk = kind === "desk";
    const isCoffee = kind === "coffee-table";
    const e = explode ? Math.min(w * 0.14, 84) : 0,
      x = w / 2 - 36,
      z = d / 2 - 36,
      y = h - 46;
    wood.color.setHex(colors[species]);
    part(0, h - 12 + e * 1.6, 0, w, 24, d);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        if (!isCase) {
          part(
            a * (x + e),
            (h - 24) / 2,
            b * (z + e),
            h - 24,
            isDesk ? 38 : 32,
            32,
            wood,
            "y",
          );
          if (joint === 3) {
            part(a * (x - 22), y, b * (z - 23), 12, 28, 26, steel);
            part(a * (x - 33), y, b * (z - 14), 30, 28, 8, steel);
          } else {
            const len = [16, 32, 13][joint];
            part(a * (x - 16 + len / 2), y + 9, b * z, len, 14, 8, contrast);
            part(
              a * x,
              y - 9,
              b * (z - 16 + len / 2),
              len,
              14,
              8,
              contrast,
              "z",
            );
          }
        }
      }
      part(0, y, a * z, w - 104, isCoffee ? 54 : 44, 17);
      part(a * x, y, 0, d - 104, isCoffee ? 54 : 44, 17, wood, "z");
      for (let i = 0; i < shelves; i++) {
        const level = isCase
          ? 0.78 - i * 0.22
          : isCoffee
            ? 0.25
            : i
              ? 0.56
              : 0.23;
        part(
          a * x,
          h * level - 23,
          0,
          d - 104,
          isCase ? 34 : 28,
          20,
          wood,
          "z",
        );
      }
    }
    for (let i = 0; i < shelves; i++) {
      const level = isCase
        ? 0.78 - i * 0.22
        : isCoffee
          ? 0.25
          : i
            ? 0.56
            : 0.23;
      part(0, h * level, e * 1.8, w - 54, isCase ? 22 : 18, d - 106);
    }
    if (isCase) {
      part(-w / 2 + 18, h / 2, 0, 24, h - 24, d - 24, wood, "y");
      part(w / 2 - 18, h / 2, 0, 24, h - 24, d - 24, wood, "y");
    }
    focus = new T.Vector3(x, y, z);
    render();
  };
  function stop() {
    cancelAnimationFrame(auto);
  }
  mount.onpointerdown = (e) => {
    stop();
    stopSpin();
    drag = e;
    mount.setPointerCapture(e.pointerId);
  };
  mount.onpointermove = (e) => {
    if (!drag || !mount.hasPointerCapture(e.pointerId)) return;
    yaw -= (e.clientX - drag.clientX) * 0.012;
    pitch = Math.max(
      0.08,
      Math.min(1.4, pitch + (e.clientY - drag.clientY) * 0.01),
    );
    drag = e;
    render();
  };
  mount.onlostpointercapture = () => (drag = null);
  const observer = new ResizeObserver(() => {
    renderer.setSize(mount.clientWidth, mount.clientHeight, false);
    if (focus) render();
  });
  observer.observe(mount);
  return {
    update(next, expanded) {
      state = next;
      explode = expanded;
      draw();
    },
    spin(enabled) {
      stop();
      if (enabled) {
        function move() {
          yaw += 0.006;
          render();
          auto = requestAnimationFrame(move);
        }
        move();
      }
    },
    reset() {
      yaw = 0.61;
      pitch = 0.4;
      render();
    },
    rotate(x, y) {
      yaw += x;
      pitch = Math.max(0.08, Math.min(1.4, pitch + y));
      render();
    },
    destroy() {
      stop();
      observer.disconnect();
      mount.onpointerdown =
        mount.onpointermove =
        mount.onlostpointercapture =
          null;
      renderer.domElement.remove();
      tex.dispose();
      contrast.dispose();
      steel.dispose();
      dispose(world, renderer);
    },
  };
}
