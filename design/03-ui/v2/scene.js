// 毫米坐标的平行投影。面板、围板、托枨和腿在移动视角时共享一组基向量。
const textures = Array.from({ length: 6 }, (_, i) => {
  const img = new Image();
  img.src = `assets/${i}.webp`;
  return img;
});
function drawFurniture(canvas, turn = 0) {
  const [id, w, d, h, n, m, explode, line] = canvas.dataset.shape
    .split(",")
    .map(Number);
  const c = canvas.getContext("2d"),
    tex = textures[m];
  const angle = 0.52 + turn,
    a = Math.cos(angle),
    b = Math.sin(angle),
    tilt = 0.32;
  const t = id === 4 ? 38 : 32,
    f = id === 2 ? 54 : id === 5 ? 34 : 44,
    gap = explode ? 85 : 0;
  const BW = w * a + d * b,
    BH = (w * b + d * a) * tilt + (h + gap) * 0.95;
  const S = Math.min(880 / (BW + gap * 2.8), 850 / (BH + gap * 0.46));
  c.resetTransform();
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.scale(canvas.width / 1000, canvas.height / 1000);
  c.translate(500, 500 + (S * ((h + gap) * 0.95 - gap * 0.46)) / 2);
  c.scale(S, S);
  const p = (x, y, z) => [a * x - b * z, (b * x + a * z) * tilt - y * 0.95];
  const shadow = (x, y, r, q, o) => {
    c.save();
    c.translate(x, y);
    c.scale(r, q);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(51,31,14,${o})`);
    g.addColorStop(1, "rgba(51,31,14,0)");
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  if (!line) {
    shadow(w * 0.06, -8, BW * 0.64, (b * w + a * d) * 0.23, 0.28);
    shadow(0, 0, w * 0.52, d * 0.2, 0.15);
  }
  let seed = 1;
  function face(A, B, C, light, vertical = false, shade = false) {
    const u = [B[0] - A[0], B[1] - A[1]],
      v = [C[0] - A[0], C[1] - A[1]];
    c.save();
    c.transform(...u, ...v, ...A);
    c.fillStyle = [
      "#d9b17e",
      "#78503b",
      "#bd7241",
      "#e0c492",
      "#ebbd8f",
      "#f1d9a3",
    ][m];
    c.fillRect(0, 0, 1, 1);
    if (!line && tex.naturalWidth) {
      c.save();
      if (vertical) {
        c.translate(1, 0);
        c.rotate(Math.PI / 2);
      }
      const cropH = vertical
        ? 85
        : Math.min(530, Math.max(50, Math.hypot(...v) * 2));
      c.drawImage(
        tex,
        (seed * 83) % 180,
        (seed++ * 43) % (538 - cropH),
        1030,
        cropH,
        0,
        0,
        1,
        1,
      );
      c.restore();
    }
    c.fillStyle = `rgba(48,24,8,${light})`;
    c.fillRect(0, 0, 1, 1);
    if (shade) {
      const g = c.createLinearGradient(0, 0, 0, 1);
      g.addColorStop(0, "#2a16097d");
      g.addColorStop(vertical ? 0.3 : 0.8, "#2a160900");
      c.fillStyle = g;
      c.fillRect(0, 0, 1, 1);
    }
    c.restore();
    c.beginPath();
    c.moveTo(...A);
    c.lineTo(...B);
    c.lineTo(B[0] + v[0], B[1] + v[1]);
    c.lineTo(...C);
    c.closePath();
    c.lineJoin = "round";
    c.lineWidth = line ? 1.6 : 0.7;
    c.strokeStyle = line ? "#303e33" : "#53301e55";
    c.stroke();
    c.strokeStyle = "#fff4d960";
    c.beginPath();
    c.moveTo(...A);
    c.lineTo(...B);
    c.stroke();
  }
  function plank(x, y, z, W, H, D, vertical = false, shade = false) {
    const pt = (i, j, k) => p(x + W * i, y - H * j, z + D * k);
    face(pt(0, 0, 1), pt(1, 0, 1), pt(0, 1, 1), 0.16, vertical, shade);
    face(pt(1, 0, 1), pt(1, 0, 0), pt(1, 1, 1), 0.39, vertical, shade);
    face(pt(0, 0, 0), pt(1, 0, 0), pt(0, 0, 1), 0.04);
  }
  const x = w / 2 - 20,
    z = d / 2 - 20;
  function leg(i, k) {
    const X = i * (x - t / 2 + gap) - t / 2,
      Z = k * (z - t / 2 + gap) - t / 2;
    const L = p(X + t / 2, 0, Z + t / 2);
    if (!line) shadow(...L, t * 1.42, t * 0.48, 0.64);
    plank(X, h - 24, Z, t, h - 24, t, true, true);
  }
  if (id !== 5) {
    leg(-1, -1);
    leg(1, -1);
  } else
    plank(-w / 2 - gap, h - 24, -d / 2 + 12, 24, h - 24, d - 24, true, true);
  const rail = (i) =>
    plank(
      -x + t,
      h - 26,
      i * (z - t / 2 + gap * 0.66) - 8.5,
      2 * (x - t),
      f,
      17,
      false,
      !explode,
    );
  const side = (i) =>
    plank(
      i * (x - t / 2 + gap * 0.66) - 8.5,
      h - 26,
      -z + t,
      17,
      f,
      2 * (z - t),
      false,
      !explode,
    );
  rail(-1);
  if (id !== 5) side(-1);
  for (let i = 0; i < n; i++) {
    const Y = (h - 24) * (0.165 + (i * 0.7) / n) + gap * 0.4;
    for (const j of [-1, 1])
      plank(
        j * (x - 18) - 10,
        Y - 18,
        -z + t,
        20,
        28,
        2 * (z - t),
        false,
        true,
      );
    plank(-w / 2 + 27, Y, -d / 2 + 53, w - 54, 18, d - 106);
  }
  if (id !== 5) {
    side(1);
    rail(1);
    leg(-1, 1);
    leg(1, 1);
  } else {
    rail(1);
    plank(
      w / 2 - 24 + gap,
      h - 24,
      -d / 2 + 12,
      24,
      h - 24,
      d - 24,
      true,
      true,
    );
  }
  plank(-w / 2, h + gap, -d / 2, w, 24, d);
}
function paint() {
  document.querySelectorAll("canvas[data-shape]").forEach((el) => {
    const draw = () =>
      drawFurniture(el, el.closest(".designModel") ? s.angle : 0);
    const img = textures[+el.dataset.shape.split(",")[5]];
    if (img.complete) draw();
    else {
      img.onload = () => paint();
      img.onerror = () => paint();
      draw();
    }
  });
}
