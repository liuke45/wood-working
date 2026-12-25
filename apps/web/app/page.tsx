"use client";
import { useRef, useState, useEffect } from "react";
import { Gallery, Hero, type PickWork } from "./gallery";
import { original } from "./design";
import { DesignStudio } from "./design-studio";
const links = [
  ["works", "家具"],
  ["design", "自由设计"],
  ["woods", "木材"],
  ["joints", "连接"],
  ["studio", "入坊"],
  ["notes", "手记"],
  ["desk", "我的方案"],
];
export default function Home() {
  const [state, setState] = useState(() => original());
  const [revision, reset] = useState(0);
  const [detail, inspect] = useState(false);
  const origin = useRef<HTMLElement>(null);
  useEffect(() => {
    function leave(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        (e.target instanceof Element &&
          e.target.closest(
            '[role="dialog"], [role="listbox"], [aria-expanded="true"][role="combobox"], dialog[open]',
          ))
      )
        return;
      if (detail) {
        inspect(false);
        document.getElementById("inspect")?.focus();
        return;
      }
      origin.current?.focus();
      origin.current = null;
    }
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, [detail]);
  const choose: PickWork = (...args) => {
    origin.current = document.activeElement as HTMLElement;
    setState(original(...args));
    reset((n) => n + 1);
    inspect(false);
    const target = document.getElementById("design");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView();
  };
  return (
    <>
      <header id="top" className="row">
        <a className="brand" href="#top">
          <svg viewBox="0 0 36 36" aria-hidden="true">
            <path d="M2 32V4h32v28H2Zm6 0V12l9-8m-3 28V15l12-11m-6 28V18l14-13M26 32V21l8-7M32 32v-8l2-2" />
          </svg>
          木序<small>MU XU</small>
        </a>
        <nav>
          {links.map(([id, label]) => (
            <a
              key={id}
              href={"#" + id}
              onClick={(e) => {
                if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
                origin.current = e.currentTarget;
                inspect(false);
              }}
            >
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <Hero choose={choose} />
        <Gallery choose={choose} />
        <DesignStudio
          state={state}
          setState={setState}
          revision={revision}
          reset={() => reset((n) => n + 1)}
          detail={detail}
          inspect={inspect}
        />
      </main>
      <footer className="row">
        木序　MU XU<a href="#top">回到页首</a>
      </footer>
    </>
  );
}
