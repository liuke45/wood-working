export function materials(T) {
  function grain() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const p = c.getContext("2d");
    p.fillStyle = "#f9eede";
    p.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 3900; i++) {
      const y = Math.random() * 560 - 24;
      p.beginPath();
      p.strokeStyle = `rgba(100,56,22,${Math.random() * 0.14})`;
      p.lineWidth = Math.random() * 2;
      for (let x = 0; x <= 1024; x += 8)
        p.lineTo(
          x,
          y +
            5 * Math.sin(x / 120 + y * 0.03) +
            18 * Math.exp(-((x - 570) ** 2 + (y - 310) ** 2) / 23000),
        );
      p.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const tex = grain();
  function material(color, wood = false) {
    return new T.MeshStandardMaterial({
      color,
      map: wood ? tex : null,
      roughness: wood ? 0.56 : 0.8,
      bumpMap: wood ? tex : null,
      bumpScale: wood ? 0.19 : 0,
    });
  }
  function softened(w, h, d) {
    const min = Math.min(w, h, d);
    if (min < 8 || Math.max(w, h, d) > 1000) return new T.BoxGeometry(w, h, d);
    const radius = Math.min(5, min * 0.17),
      half = new T.Vector3(w, h, d).multiplyScalar(0.5);
    const core = half.clone().subScalar(radius),
      low = core.clone().negate();
    const g = new T.BoxGeometry(w, h, d, 7, 7, 7),
      { position, normal, uv } = g.attributes;
    const point = new T.Vector3(),
      center = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      for (const axis of ["x", "y", "z"]) {
        const length = half[axis],
          value = point[axis] / length;
        point[axis] =
          Math.sign(value) * (length - radius * (1 - Math.abs(value)) * 3.5);
      }
      const face = i >> 6;
      const u = face < 2 ? point.z / d : point.x / w,
        v = face === 2 || face === 3 ? point.z / d : point.y / h;
      uv.setXY(i, 0.5 + u, 0.5 + v);
      center.copy(point).clamp(low, core);
      point.sub(center).normalize();
      normal.setXYZ(i, point.x, point.y, point.z);
      point.multiplyScalar(radius).add(center);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    return g;
  }
  return { tex, material, softened };
}
export function dispose(scene, renderer) {
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
    o.shadow?.dispose();
  });
  renderer.dispose();
}
