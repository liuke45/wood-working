export type Part = [string, number, number, number, number];
type Box = { x: number; y: number; w: number; h: number };
type Piece = Box & { label: string; rotated: boolean };
export function layout(
  parts: Part[],
  length: number,
  width: number,
  available: number,
  kerf: number,
  edge: number,
  rotate: boolean,
) {
  const boards: { free: Box[]; pieces: Piece[]; area: number }[] = [];
  const oversize: string[] = [];
  const blanks = parts
    .flatMap(([name, n, x, y]) =>
      Array.from({ length: n }, (_, i) => ({
        label: name + " " + (i + 1),
        w: x + 2 * edge,
        h: y + 2 * edge,
      })),
    )
    .sort((a, b) => b.w * b.h - a.w * a.h);
  for (const blank of blanks) {
    const options = [{ w: blank.w, h: blank.h, rotated: false }];
    if (rotate) options.push({ w: blank.h, h: blank.w, rotated: true });
    if (!options.some((o) => o.w <= length && o.h <= width)) {
      oversize.push(blank.label);
      continue;
    }
    for (let i = 0; i <= boards.length; i++) {
      const sheet = boards[i] ?? {
        free: [{ x: 0, y: 0, w: length, h: width }],
        pieces: [] as Piece[],
        area: 0,
      };
      const index = sheet.free.findIndex((r) =>
        options.some((o) => o.w <= r.w && o.h <= r.h),
      );
      if (index < 0) continue;
      const [box] = sheet.free.splice(index, 1);
      const fit = options.find((o) => o.w <= box.w && o.h <= box.h)!;
      const { x, y } = box;
      const { w, h } = fit;
      sheet.pieces.push({ label: blank.label, x, y, ...fit });
      sheet.area += w * h;
      const right = { x: x + w + kerf, y, w: box.w - w - kerf, h };
      const below = { x, y: y + h + kerf, w: box.w, h: box.h - h - kerf };
      sheet.free.push(...[right, below].filter((r) => r.w > 0 && r.h > 0));
      boards[i] = sheet;
      break;
    }
  }
  return { boards, oversize, buy: Math.max(0, boards.length - available) };
}
