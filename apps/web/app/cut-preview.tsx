import { useState } from "react";
import { layout } from "./cutting";
import type { ApiOrder } from "./api-client";
import { download } from "./design";
type Bill = NonNullable<ApiOrder["bill"]>;
export function CutPreview({
  initial,
  bill,
  id,
}: {
  initial?: {
    length: number;
    width: number;
    thickness: number;
    available: number;
  };
  bill: Omit<Bill, "version">;
  id: string;
}) {
  const [params, setParams] = useState({
    length: 2440,
    width: 1220,
    kerf: 3,
    edge: 0,
    available: 0,
    thickness: bill.parts[0][4],
    rotate: false,
    ...initial,
  });
  const { length, width, available, kerf, edge, rotate, thickness } = params;
  const result = layout(
    bill.parts.filter((p) => p[4] === thickness),
    length,
    width,
    available,
    kerf,
    edge,
    rotate,
  );
  const rows = result.boards.flatMap((b, i) =>
    b.pieces.map((p, j) => [
      i + 1,
      j + 1,
      p.label,
      p.x,
      p.y,
      p.w,
      p.h,
      p.rotated ? "是" : "否",
    ]),
  );
  return (
    <details open={!!initial} className="inventory cuts">
      <summary>
        {initial ? "库存试算" : "板材排料"} · {bill.wood}
      </summary>
      <p>
        按厚度分别试算，板长方向为顺纹。请填可用净尺寸与实际张数，核对缺陷和榫头余量。试算不扣库存。
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const n = (key: string) => Number(data.get(key));
          setParams({
            length: n("length"),
            width: n("width"),
            available: n("available"),
            thickness: n("thickness"),
            edge: n("edge"),
            kerf: n("kerf"),
            rotate: data.has("rotate"),
          });
        }}
      >
        <label>
          厚度（mm）
          <select name="thickness" defaultValue={thickness}>
            {(initial
              ? [initial.thickness]
              : Array.from(new Set(bill.parts.map((p) => p[4])))
            ).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {(
          [
            ["length", "板长 mm"],
            ["width", "板宽 mm"],
            ["available", "可用张数"],
            ["kerf", "锯缝 mm"],
            ["edge", "单边余量 mm"],
          ] as const
        ).map(([key, text]) => (
          <label key={key}>
            {text}
            <input
              required
              type="number"
              name={key}
              min={key === "length" || key === "width" ? 1 : 0}
              max={100000}
              step={key === "kerf" || key === "edge" ? 0.1 : 1}
              readOnly={
                !!initial &&
                (key === "width" || key === "length" || key === "available")
              }
              defaultValue={params[key]}
            />
          </label>
        ))}
        <label>
          <input style={{ width: 22 }} type="checkbox" name="rotate" />
          允许旋转 90°
        </label>
        <button>计算排料</button>
      </form>
      <div aria-live="polite">
        <p>
          试算 · {length}×{width}×{thickness} mm · 锯缝 {kerf} mm · 单边 {edge}{" "}
          mm · {rotate ? "可旋转" : "顺纹"} · 可用 {available} 张
        </p>
        <b>
          用板 {result.boards.length} 张 · 需增购 {result.buy} 张
        </b>
        {result.oversize.length > 0 && (
          <p>超出板幅，未计入采购量：{result.oversize.join("、")}</p>
        )}
      </div>
      {result.boards.map((board, i) => (
        <div key={i}>
          <p>
            板 {i + 1} · 毛坯面积利用率{" "}
            {((100 * board.area) / (length * width)).toFixed(1)}%
          </p>
          <svg
            role="img"
            aria-label={"板 " + (i + 1) + " 排料图"}
            viewBox={"0 0 " + length + " " + width}
            style={{ width: "100%", maxHeight: 360 }}
          >
            <rect width={length} height={width} fill="#eeebe2" />
            {board.pieces.map((p, j) => (
              <g key={j}>
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  fill="#d6b38a"
                  stroke="#405646"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={p.x + p.w / 2}
                  y={p.y + p.h / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={Math.min(p.h * 0.6, p.w * 0.45, length * 0.04)}
                >
                  {j + 1}
                </text>
              </g>
            ))}
          </svg>
          <ol>
            {board.pieces.map((p) => (
              <li key={p.label}>
                {p.label} · {p.w}×{p.h} mm · 左上 ({p.x}, {p.y}){" "}
                {p.rotated ? "旋转" : ""}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {rows.length > 0 && (
        <button
          onClick={() =>
            download(
              "排料-" + id.slice(0, 8) + "-" + thickness + ".csv",
              [
                [
                  bill.wood,
                  length,
                  width,
                  thickness,
                  "锯缝",
                  kerf,
                  "单边余量",
                  edge,
                ],
                ["板号", "顺序", "零件", "X", "Y", "毛坯长", "毛坯宽", "旋转"],
                ...rows,
                ...result.oversize.map((n) => ["超幅", n]),
              ]
                .map((r) => r.join(","))
                .join("\r\n"),
            )
          }
        >
          导出排料 CSV
        </button>
      )}
    </details>
  );
}
