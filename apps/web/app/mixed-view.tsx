import { mixed } from "./mixed";
import { download } from "./design";
export function MixedView({
  result,
  id,
}: {
  result: ReturnType<typeof mixed>;
  id: string;
}) {
  const { sheets, missing } = result;
  return (
    <details className="mixed">
      <summary>
        混合排料 · 用板 {sheets.length} 张 · 待配 {missing.length} 件
      </summary>
      <p>
        全单木件按厚度顺纹试排。锯缝 3 mm，单边余量
        0。优先利用已开板剩余空间，再用本单预留和较小库存板。请另核对已备好的成品件。试算不扣库存。
      </p>
      {sheets.map(({ source: s, pieces, defect }, i) => (
        <div key={i}>
          <b>
            板 {i + 1} · {s.length}×{s.width}×{s.thickness} mm ·{" "}
            {s.reserved ? "本单预留" : "可用库存"} · {s.id.slice(0, 8)}
          </b>
          <p>
            利用率{" "}
            {(
              (100 * pieces.reduce((a, p) => a + p.w * p.h, 0)) /
              (s.length * s.width)
            ).toFixed(1)}
            %
          </p>
          <svg
            role="img"
            aria-label={"混排板 " + (i + 1)}
            viewBox={"0 0 " + s.length + " " + s.width}
            style={{ width: "100%", maxHeight: 280 }}
          >
            <rect width={s.length} height={s.width} fill="#eeebe2" />
            {defect && (
              <rect
                x={defect.x}
                y={defect.y}
                width={defect.w}
                height={defect.h}
                fill="#974938"
              />
            )}
            {pieces.map((p, j) => (
              <g key={j}>
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  fill="#cfac84"
                  stroke="#405646"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={p.x + p.w / 2}
                  y={p.y + p.h / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={Math.min(p.h * 0.6, p.w * 0.4, s.length * 0.04)}
                >
                  {j + 1}
                </text>
              </g>
            ))}
          </svg>
          {pieces.map((p, j) => (
            <p key={j}>
              {j + 1}. {p.name} · {p.w}×{p.h} · 左上 ({p.x}, {p.y}) mm
            </p>
          ))}
        </div>
      ))}
      {missing.length > 0 && <p>待配：{missing.join("、")}</p>}
      <button
        type="button"
        onClick={() =>
          download(
            "混排-" + id.slice(0, 8) + ".csv",
            [
              [
                "板号",
                "库存记录",
                "板长",
                "板宽",
                "厚度",
                "零件",
                "X",
                "Y",
                "长",
                "宽",
              ],
              ...sheets.flatMap(({ source: s, pieces }, i) =>
                pieces.map((p) => [
                  i + 1,
                  s.id,
                  s.length,
                  s.width,
                  s.thickness,
                  p.name,
                  p.x,
                  p.y,
                  p.w,
                  p.h,
                ]),
              ),
              ...missing.map((m) => ["待配", "", "", "", "", m]),
            ]
              .map((r) => r.join(","))
              .join("\r\n"),
          )
        }
      >
        导出混排 CSV
      </button>
    </details>
  );
}
