import type { Part } from "./cutting";
type Source = {
  item: { id: string; available: number };
  size: { length: number; width: number; thickness: number };
  own: number;
};
type Rect = { x: number; y: number; w: number; h: number };
export function mixed(
  parts: Part[],
  sources: Source[],
  kerf = 3,
  defects: Record<string, Rect> = {},
) {
  const pool = sources
    .flatMap(({ item, size, own }) => [
      { id: item.id, ...size, reserved: true, count: own },
      { id: item.id, ...size, reserved: false, count: item.available },
    ])
    .sort(
      (a, b) =>
        Number(b.reserved) - Number(a.reserved) ||
        a.length * a.width - b.length * b.width ||
        a.id.localeCompare(b.id),
    );
  const sheets: {
    source: (typeof pool)[number];
    free: Rect[];
    defect?: Rect;
    pieces: (Rect & { name: string })[];
  }[] = [];
  const missing: string[] = [];
  const cuts = parts
    .flatMap(([label, n, w, h, t]) =>
      Array.from({ length: n }, (_, i) => ({
        name: label + " " + (i + 1),
        w,
        h,
        t,
      })),
    )
    .sort((a, b) => b.w * b.h - a.w * a.h);
  for (const { name, w, h, t } of cuts) {
    const fits = (r: Rect) => r.w >= w && r.h >= h;
    let sheet = sheets.find(
      (b) => b.source.thickness === t && b.free.some(fits),
    );
    if (!sheet) {
      const source = pool.find(
        (b) =>
          b.thickness === t &&
          b.count > 0 &&
          b.length >= w &&
          b.width >= h &&
          zones(b.length, b.width, defects[b.id], kerf).some(fits),
      );
      if (!source) {
        missing.push(name + " · " + w + "×" + h + "×" + t + " mm");
        continue;
      }
      source.count--;
      sheet = {
        source,
        defect: defects[source.id],
        free: zones(source.length, source.width, defects[source.id], kerf),
        pieces: [],
      };
      sheets.push(sheet);
    }
    const [r] = sheet.free.splice(sheet.free.findIndex(fits), 1);
    const { x, y } = r;
    sheet.pieces.push({ name, x, y, w, h });
    sheet.free.push(
      ...[
        { x: x + w + kerf, y, w: r.w - w - kerf, h },
        { x, y: y + h + kerf, w: r.w, h: r.h - h - kerf },
      ].filter((a) => a.w > 0 && a.h > 0),
    );
  }
  return { sheets, missing };
}

function zones(w: number, h: number, d: Rect | undefined, k: number) {
  if (!d) return [{ x: 0, y: 0, w, h }];
  return [
    { x: 0, y: 0, w, h: d.y - k },
    { x: 0, y: d.y + d.h + k, w, h: h - d.y - d.h - k },
    { x: 0, y: d.y, w: d.x - k, h: d.h },
    { x: d.x + d.w + k, y: d.y, w: w - d.x - d.w - k, h: d.h },
  ].filter((r) => r.w > 0 && r.h > 0);
}
