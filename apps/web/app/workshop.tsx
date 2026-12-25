import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mountShop } from "./shop";
import { muxuApi, type ApiTool } from "./api-client";
export function Workshop({ ready, done, mark }) {
  const ref = useRef<HTMLElement>(null);
  const [tools, setTools] = useState<ApiTool[]>([]);
  const reloadAnchor = useRef<{ target: HTMLElement; height: number } | null>(null);
  useEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const target = document.getElementById(location.hash.slice(1));
    if (navigation?.type === "reload" && target && ref.current) {
      reloadAnchor.current = { target, height: ref.current.offsetHeight };
    }
    muxuApi.tools().then(setTools).catch(() => setTools([]));
  }, []);
  useLayoutEffect(() => {
    const anchor = reloadAnchor.current;
    if (!tools.length || !anchor || !ref.current) return;
    reloadAnchor.current = null;
    const { target, height } = anchor;
    if (!target.isConnected || location.hash !== `#${target.id}`) return;
    // On reload Chromium can restore the previous scroll offset and then
    // compensate a second time when the tool catalog expands above it.
    const growth = ref.current.offsetHeight - height;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop);
    const offset = target.getBoundingClientRect().top - margin;
    if (growth > 0 && Math.abs(offset + growth) <= 2) {
      target.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [tools]);
  useEffect(() => mountShop(ref.current, ready, mark), [ready, mark]);
  return (
    <section ref={ref} id="studio">
      <svg viewBox="0 0 800 600" aria-label="工具墙与木工台">
        <defs>
          <linearGradient id="wall">
            <stop stopColor="#cbbfae" />
            <stop offset="1" stopColor="#f8f5e8" />
          </linearGradient>
          <filter id="soft">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          <filter id="fiber" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".008 .28"
              numOctaves="3"
              seed="12"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="3" intercept="-1.12" />
              <feFuncG type="linear" slope="2.5" intercept="-1" />
              <feFuncB type="linear" slope="2" intercept="-.88" />
            </feComponentTransfer>
          </filter>
          <pattern
            id="longGrain"
            patternUnits="userSpaceOnUse"
            width="440"
            height="110"
          >
            <rect width="440" height="110" filter="url(#fiber)" />
            <path
              d="M0 12Q120 5 208 15T440 12M0 32Q104 42 240 29T440 32M0 36Q104 46 240 31T440 36M0 66Q138 70 184 64T440 66"
              stroke="#6a3e20"
              fill="none"
            />
          </pattern>
          <pattern
            id="holes"
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="8" cy="8" r="1.6" fill="#916c48" />
          </pattern>
          <g id="plane">
            <rect
              x="-51"
              y="-28"
              width="102"
              height="28"
              rx="4"
              fill="#874732"
            />
            <path fill="#41463e" d="M-6-28l-11-32H4L14-28Z" />
          </g>
          <path id="square" fill="#404a43" d="M-40 0v-90h12v76h91V0Z" />
        </defs>
        <g id="camera">
          <rect width="800" height="600" fill="url(#wall)" />
          <rect y="414" width="800" height="186" fill="#b9a68e" />
          <rect
            x="30"
            y="45"
            width="182"
            height="269"
            fill="#fffbee"
            stroke="#af885f"
            strokeWidth="12"
          />
          <path stroke="#b69370" strokeWidth="7" d="M121 44v273M31 173h182" />
          <rect x="250" y="47" width="520" height="240" fill="#ceab7d" />
          <rect x="250" y="47" width="520" height="240" fill="url(#holes)" />
          <g strokeLinecap="round">
            <path
              stroke="#464c45"
              strokeWidth="11"
              d="M302 160v82m34-82v62m34-62v49M708 124v120"
            />
            <path
              stroke="#814b31"
              strokeWidth="21"
              d="M302 112v52m34-52v52m34-52v52M708 188v58"
            />
            <path stroke="#66412c" strokeWidth="38" d="M675 123h65" />
          </g>
          <use data-tool="square" href="#square" x="466" y="210" />
          <use data-tool="plane" href="#plane" x="593" y="202" />
          <path
            stroke="#70452b"
            strokeWidth="35"
            d="M162 430v141M636 430v141M230 390v126M577 390v126"
          />
          <rect x="105" y="418" width="590" height="43" fill="#985d37" />
          <path fill="#dbad79" d="M105 418l80-90h430l80 90Z" />
          <rect x="230" y="359" width="340" height="38" fill="#965f3c" />
          <rect x="230" y="355" width="340" height="19" fill="#f4cf95" />
          <path id="mark" d="M320 355v42" stroke="#483930" opacity="0" />
          <path
            id="curl"
            fill="none"
            stroke="#fff1c3"
            strokeWidth="6"
            opacity="0"
            d="M535 355q36-50 46-17t-16 4t39-27"
          />
          <use id="moving" opacity="0" />
        </g>
      </svg>
      <article>
        <small>04　/　WORKSHOP</small>
        <h2>木工房</h2>
        <p id="result" aria-live="polite">
          从墙上取下角尺或木刨，看看它在工作台上怎么用。
        </p>
        <button data-tool="square">角尺定位</button>
        <button data-tool="plane">木刨刨削</button>
        {tools.length > 0 && (
          <details id="tool-catalog">
            <summary>工具目录 · {tools.length} 件</summary>
            {tools.map((tool) => (
              <p key={tool.slug}>
                <b>{tool.name}</b> · {tool.category}：{tool.practice}
              </p>
            ))}
          </details>
        )}
        <button id="reset">归位 ↺</button>
        <details>
          <summary>入门练习 · 从划线到试装</summary>
          <p>
            依次使用角尺和木刨，再去结构库把盲直榫的榫厚调到 14
            mm，合拢观察阻挡。恢复标准尺寸后重新试装。
          </p>
          <a href="#joints">前往试装 →</a>
          <div id="progress">完成 {done} / 3</div>
        </details>
      </article>
    </section>
  );
}
