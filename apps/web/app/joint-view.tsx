import { Action } from "./ui/controls";
import { useEffect, useRef } from "react";
import { mountFit } from "./fit";
import { joints } from "./knowledge";

export function JointView({
  ready,
  mark,
  selected,
  onChoose,
  preview,
  allowed,
}: {
  ready: boolean;
  mark: (x: string) => void;
  selected: number;
  onChoose: (i: number) => void;
  preview: boolean;
  allowed?: number[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const [name, principle, usage, check, size] = joints[selected] ?? joints[0];
  useEffect(() => {
    const el = root.current;
    const slider = el.querySelector<HTMLInputElement>("#assembly");
    const motion = el.querySelector<HTMLButtonElement>("#motion");
    const length = Number(size);
    for (const id of ["mortise", "tenon"]) {
      const shape = el.querySelector("#" + id);
      shape.setAttribute("x", String(234 - length));
      shape.setAttribute(
        "width",
        String(length + (id === "tenon" && selected === 2 ? 72 : 0)),
      );
    }
    let frame = 0;
    function draw(value: number) {
      slider.valueAsNumber = value;
      slider.dispatchEvent(new Event("fitprogress"));
      el.querySelector("#rail").setAttribute(
        "transform",
        `translate(${(1 - slider.valueAsNumber / 100) * 218} 0)`,
      );
      motion.textContent = frame
        ? "暂停"
        : value === 100
          ? "播放拆分"
          : "播放组装";
    }
    function stop(value: number) {
      cancelAnimationFrame(frame);
      frame = 0;
      draw(value);
    }
    slider.oninput = () => stop(slider.valueAsNumber);
    const controller = new AbortController();
    const { signal } = controller;
    el.querySelector<HTMLButtonElement>("#apart")?.addEventListener(
      "click",
      () => stop(0),
      { signal },
    );
    el.querySelector<HTMLButtonElement>("#together")?.addEventListener(
      "click",
      () => stop(100),
      { signal },
    );
    motion.addEventListener(
      "click",
      () => {
        const start = slider.valueAsNumber,
          end = start === 100 ? 0 : 100;
        if (frame) return stop(start);
        if (matchMedia("(prefers-reduced-motion: reduce)").matches)
          return stop(end);
        const now = performance.now();
        function tick(time: number) {
          const t = Math.min(1, (time - now) / 1300);
          if (t === 1) return stop(end);
          draw(start + (end - start) * t * t * (3 - 2 * t));
          frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
      },
      { signal },
    );
    draw(0);
    return () => {
      controller.abort();
      slider.oninput = null;
      cancelAnimationFrame(frame);
    };
  }, [selected, size]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cleanup =
      ready && selected < 3 ? mountFit(el, mark, selected) : undefined;
    return () => cleanup?.();
  }, [ready, mark, selected]);
  return (
    <div ref={root} id="joints">
      <small>06　/　JOINERY</small>
      <h2>连接结构</h2>
      <div id="jointTypes">
        {joints.map(([name], i) => (
          <Action
            key={name}
            disabled={allowed !== undefined && !allowed.includes(i)}
            onClick={() => onChoose(i)}
            aria-pressed={selected === i}
          >
            {name}
          </Action>
        ))}
        <Action
          disabled={allowed !== undefined && !allowed.includes(3)}
          onClick={() => onChoose(3)}
          aria-pressed={selected === 3}
        >
          拆装角码
        </Action>
      </div>
      <div className="joint-layout" hidden={selected === 3}>
        <div>
          <svg
            viewBox="0 0 600 350"
            role="img"
            aria-label="桌腿与围板的水平剖面"
          >
            <defs>
              <pattern
                id="fiberLines"
                width="78"
                height="12"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 4Q19 1 39 4T78 4"
                  fill="none"
                  stroke="#603918"
                  opacity=".2"
                />
              </pattern>
            </defs>
            <g fontSize="16" fill="#474b3e">
              <text x="42" y="43">
                桌腿
              </text>
              <text x="460" y="43">
                围板
              </text>
              <text x="42" y="318">
                水平剖面 · 从上往下看
              </text>
            </g>
            <rect
              x="40"
              y="74"
              width="194"
              height="194"
              rx="3"
              fill="#b88a5e"
            />
            <path
              d="M40 246Q195 258 210 74M40 225Q171 232 190 74M40 201Q150 215 164 74M40 183Q134 176 139 74M40 150Q102 160 112 74M40 125Q79 119 87 74"
              fill="none"
              stroke="#93653e"
              opacity=".55"
            />
            <rect id="mortise" y="152" height="38" fill="#66513c" />
            <g id="rail">
              <rect x="234" y="119" width="136" height="104" fill="#dcaf79" />
              <rect
                x="234"
                y="119"
                width="136"
                height="104"
                fill="url(#fiberLines)"
              />
              <rect id="tenon" y="152" height="38" fill="#8c4b2d" />
            </g>
          </svg>
          <input
            type="range"
            aria-label="装配进度"
            min="0"
            max="100"
            defaultValue="0"
            id="assembly"
          />
          <div className="ends">
            <Action id="apart">拆开</Action>
            <Action id="motion">播放组装</Action>
            <Action id="together">合拢</Action>
          </div>
        </div>
        <div aria-live="polite">
          <h3 id="jointName">{name}</h3>
          <p id="principle">{principle}</p>
          <b>适合用在</b>
          <p id="useCase">{usage}</p>
          <b>试装时看哪里</b>
          <p id="checkFit">{check}</p>
        </div>
      </div>
      <div className="note">
        深棕色表示榫头或独立榫片。剖面用于理解装配方向，比例不作为开料尺寸。
      </div>
      {!preview && <a href="#studio">去木工房练习</a>}
      <div id="hardware">
        <details open={selected === 3}>
          <summary>五金连接　/　拆装角码</summary>
          <svg viewBox="0 0 500 200" aria-label="角码与预埋螺母安装示意">
            <rect x="49" y="21" width="95" height="160" fill="#c29465" />
            <rect x="144" y="21" width="307" height="53" fill="#dbae79" />
            <g id="metal">
              <path fill="#777c76" d="M144 74h138v12H156v79h-12Z" />
              <path
                stroke="#3c463f"
                strokeWidth="9"
                d="M112 126h56M220 53v46"
              />
              <path stroke="#333" strokeWidth="16" d="M167 115v22M209 98h22" />
            </g>
          </svg>
          <label>
            拆装距离{" "}
            <input
              type="range"
              min="0"
              max="60"
              defaultValue="0"
              onInput={(e) => {
                const value = e.currentTarget.value;
                root.current
                  ?.querySelector("#metal")
                  ?.setAttribute(
                    "transform",
                    `translate(${value} ${Number(value) * 0.55})`,
                  );
              }}
            />
          </label>
          <p>
            示意剖面：短边固定桌腿，长边固定围板。实际安装先松开螺栓，再取角码。
          </p>
        </details>
      </div>
    </div>
  );
}
