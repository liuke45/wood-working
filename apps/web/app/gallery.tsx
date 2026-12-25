"use client";
import { useEffect, useState } from "react";
import css from "./gallery.module.css";
import { works } from "./works";
import { Action } from "./ui/controls";

export type PickWork = (
  index: number,
  species?: number,
  shelves?: number,
) => void;
export function Finish({
  dark,
  setDark,
  bare,
  toggle,
  measure,
  setMeasure,
}: {
  dark: boolean;
  setDark: (d: boolean) => void;
  bare: boolean;
  toggle: () => void;
  measure: boolean;
  setMeasure: (next: boolean) => void;
}) {
  return (
    <div className="controls">
      <Action aria-pressed={!dark} onClick={() => setDark(false)}>
        <i className="dot" />
        白橡木
      </Action>
      <Action aria-pressed={dark} onClick={() => setDark(true)}>
        <i className="dot walnut" />
        黑胡桃木
      </Action>
      <div className="v-pair">
        <Action aria-pressed={!bare} onClick={toggle}>
          下层板
        </Action>{" "}
        <Action
          className="measure"
          aria-pressed={measure}
          onClick={() => setMeasure(!measure)}
        >
          显示尺寸
        </Action>
      </div>
    </div>
  );
}
export function Hero({ choose }: { choose: PickWork }) {
  const [dark, setDark] = useState(false),
    [bare, setBare] = useState(false),
    [measure, setMeasure] = useState(false);
  return (
    <section className={`hero ${css.hero}`}>
      <div className="copy">
        <div className="v-caption">
          <i />
          窗边几<span>概念设计</span>
        </div>
        <h1>给窗边留一张小几</h1>
        <p>
          {bare
            ? "留出下方空间，让桌面更轻巧。"
            : "把书放在下层，桌面留给一杯茶。"}
        </p>
        <div className="v-size">
          420 × 320 × 480 mm<small>宽 × 深 × 高</small>
        </div>
        <Finish
          dark={dark}
          setDark={setDark}
          bare={bare}
          measure={measure}
          setMeasure={setMeasure}
          toggle={() => setBare(!bare)}
        />
        <Action className="primary" onClick={() => choose(0, +dark, +!bare)}>
          带入自由设计
        </Action>
      </div>
      <div
        className={
          "room " +
          (dark ? "dark " : "") +
          (bare ? "bare " : "") +
          (measure ? "measured" : "")
        }
      >
        <HeroModel
          key={Number(dark) * 2 + Number(bare)}
          dark={dark}
          bare={bare}
        />
        {measure && (
          <div className={css.dimensions}>
            <span>宽 420 mm</span>
            <span>深 320 mm</span>
            <span>高 480 mm</span>
          </div>
        )}
      </div>
    </section>
  );
}
export function Gallery({ choose }: { choose: PickWork }) {
  const [space, setSpace] = useState("全部");
  return (
    <section id="works" className={`section ${css.gallery}`}>
      <div className={css.head}>
        <h2>家具图录</h2>
        <div className="controls">
          {["全部", ...new Set(works.map((w) => w.space))].map((name) => (
            <Action
              key={name}
              onClick={() => setSpace(name)}
              aria-pressed={space === name}
            >
              {name}
            </Action>
          ))}
        </div>
      </div>
      <div className="grid">
        {works.map(({ name, space: place, w, d, h }, index) => {
          if (space !== "全部" && place !== space) return null;
          return (
            <Action key={name} className="tile" onClick={() => choose(index)}>
              <span className={css.visual}>
                <span>概念设计</span>
                <svg viewBox="0 0 320 270" aria-hidden="true">
                  <image
                    href={
                      index
                        ? "/mu-v2/work-" + index + ".webp"
                        : "/mu-v2/side-0-1.webp"
                    }
                    x="25"
                    width="270"
                    height="270"
                  />
                </svg>
              </span>
              <span className={css.name}>
                <strong>{name}</strong>
                <small>{place}</small>
              </span>
              <span className={css.size}>
                {w} × {d} × {h} mm
              </span>
              <span className={css.start}>开始设计</span>
            </Action>
          );
        })}
      </div>
    </section>
  );
}

export function HeroModel({ dark, bare }: { dark: boolean; bare: boolean }) {
  const [attempt, retry] = useState(0);
  const [state, set] = useState<"loading" | "ready" | "failed">("loading");
  const label =
    (dark ? "黑胡桃木" : "白橡木") +
    "窗边几，" +
    (bare ? "无层板" : "带下层板");
  const src =
    "/mu-v2/side-" +
    Number(dark) +
    "-" +
    Number(!bare) +
    ".webp" +
    (attempt ? "?retry=" + attempt : "");
  useEffect(() => {
    const image = new Image();
    image.onload = () => set("ready");
    image.onerror = () => set("failed");
    image.src = src;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [src]);
  return (
    <>
      <div
        className="v-model"
        role="img"
        aria-label={label}
        style={
          state === "ready"
            ? { backgroundImage: "url(" + src + ")" }
            : undefined
        }
      >
        {state === "failed" && (
          <svg
            viewBox="0 0 400 400"
            className="side-drawing"
            aria-hidden="true"
            fill={dark ? "#684331" : "#d6ac77"}
            stroke={dark ? "#39271f" : "#765438"}
            strokeWidth="2"
          >
            <path d="M94 135v182l12 4V136M289 137v184l12-4V126M158 94v165l12 4V94M342 94v164l12-4V94" />
            {!bare && <path d="M100 266l62-53h186l-53 53H100v8h195l53-53v-8" />}
            <path d="M72 132l75-62h223l-62 62H72v14h236l62-62V70M308 132v14" />
          </svg>
        )}
      </div>
      {state !== "ready" && (
        <div className="model-notice" role="status">
          {state === "loading" ? (
            "正在载入窗边几…"
          ) : (
            <>
              图片未能加载，已显示结构示意图。
              <Action
                type="button"
                onClick={() => {
                  set("loading");
                  retry((n) => n + 1);
                }}
              >
                重试加载
              </Action>
            </>
          )}
        </div>
      )}
    </>
  );
}
