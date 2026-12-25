"use client";
import Link from "next/link";
import { useState } from "react";
import { Finish } from "../gallery";
export default function System() {
  const [measure, setMeasure] = useState(false);
  const [dark, setDark] = useState(false),
    [bare, setBare] = useState(false);
  return (
    <main className="section">
      <Link href="/">← 木序</Link>
      <h1>设计系统</h1>
      <small>01 / COLOUR</small>
      <h2>自然色板</h2>
      <div className="swatches">
        {["paper", "oat", "rule", "ink"].map((k) => (
          <div
            key={k}
            style={{
              background: "var(--" + k + ")",
              color: k === "ink" ? "white" : "inherit",
            }}
          >
            {k}
          </div>
        ))}
      </div>
      <h2>窗边几</h2>
      <p>
        420 × 320 × 480 mm　／　{dark ? "黑胡桃木" : "白橡木"}　
        {bare ? "单层" : "双层"}
      </p>
      <Finish
        measure={measure}
        setMeasure={setMeasure}
        dark={dark}
        setDark={setDark}
        bare={bare}
        toggle={() => setBare(!bare)}
      />
      <Link className="primary" href="/#works">
        浏览作品 →
      </Link>
      <h2>动效与间距</h2>
      <p>
        控件 220 ms · 场景 650 ms · 页面边距 6vw（20–106
        px）。跟随系统减少动态效果。
      </p>
    </main>
  );
}
