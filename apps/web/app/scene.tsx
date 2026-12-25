import { Action } from "./ui/controls";
import { useEffect, useRef, useState } from "react";
import { mountModel } from "./model";
import { species } from "./knowledge";
import type { Design } from "./design";
const colors = [0xdcb17c, 0x855437, 0xcb8054, 0xe4c79a, 0xd9a47c, 0xebb978];
function Drawing({ state }: { state: Design }) {
  const { w, d, h, shelves } = state,
    depth = d * 0.4;
  function plank(y: number) {
    return (
      <g transform={`translate(0 ${y})`}>
        <path d={`M0 0h${w}l${depth} ${-depth / 2}H${depth}Z`} />
        <rect width={w} height={20} style={{ filter: "brightness(.82)" }} />
      </g>
    );
  }
  return (
    <svg
      viewBox={`-80 ${-depth / 2 - 80} ${w + depth + 160} ${h + depth / 2 + 160}`}
      fill={species[state.species][2]}
      role="img"
      aria-label={`${species[state.species][0]}，${shelves} 层板，尺寸示意`}
    >
      {[30, w - 62].map((x) => (
        <rect
          key={x}
          x={x + depth}
          y={-depth / 2}
          width={32}
          height={h}
          style={{ filter: "brightness(.7)" }}
        />
      ))}
      {Array.from({ length: shelves }, (_, i) => (
        <g key={i}>{plank((h * 0.77 * (i + 1)) / shelves)}</g>
      ))}
      {[30, w - 62].map((x) => (
        <rect key={x} x={x} width={32} height={h} />
      ))}
      {plank(0)}
    </svg>
  );
}
export function Scene({
  ready,
  state,
  inspect,
}: {
  ready: boolean;
  state: Design;
  inspect: () => void;
}) {
  const mount = useRef<HTMLDivElement>(null),
    hot = useRef<HTMLButtonElement>(null),
    api = useRef<ReturnType<typeof mountModel>>(null);
  const [spinning, spin] = useState(false),
    [expanded, expand] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const model = mountModel(mount.current, hot.current, colors, () =>
      spin(false),
    );
    api.current = model;
    return () => {
      model?.destroy();
      api.current = null;
    };
  }, [ready]);
  useEffect(() => {
    api.current?.update(state, expanded);
  }, [state, expanded, ready]);
  useEffect(() => {
    api.current?.spin(spinning);
  }, [spinning, ready]);
  return (
    <>
      <div id="viewport">
        <div
          id="mount"
          ref={mount}
          tabIndex={ready ? 0 : -1}
          aria-label="拖动或用方向键旋转家具"
          onKeyDown={(e) => {
            const delta = {
              ArrowLeft: [-0.15, 0],
              ArrowRight: [0.15, 0],
              ArrowUp: [0, 0.15],
              ArrowDown: [0, -0.15],
            }[e.key];
            if (delta && api.current) {
              e.preventDefault();
              spin(false);
              api.current.rotate(delta[0], delta[1]);
            }
          }}
        >
          <Drawing state={state} />
        </div>
        <Action id="hot" ref={hot} onClick={inspect}>
          ＋ 连接
        </Action>
        <span id="dims">
          {state.w} × {state.d} × {state.h} mm
        </span>
      </div>
      <div className="spread actions">
        <Action
          id="angle"
          onClick={() => {
            spin(false);
            api.current?.reset();
          }}
        >
          视角复位
        </Action>
        <Action
          id="explode"
          aria-pressed={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "重新组装" : "拆开构件"}
        </Action>
        <Action id="inspect" onClick={inspect}>
          连接特写
        </Action>
        <Action id="spin" onClick={() => spin(!spinning)}>
          {spinning ? "停止旋转" : "自动旋转"}
        </Action>
      </div>
    </>
  );
}
