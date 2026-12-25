"use client";
import Link from "next/link";
import { useState } from "react";
import { Finish, HeroModel } from "../gallery";
import { Setting } from "../ui/controls";
import styles from "./system.module.css";

const palette = [
  ["paper", "暖白"],
  ["oat", "燕麦"],
  ["rule", "细砂"],
  ["ink", "炭绿"],
];
export default function System() {
  const [measure, setMeasure] = useState(false);
  const [codes, setCodes] = useState(false);
  const [dark, setDark] = useState(false),
    [bare, setBare] = useState(false);
  return (
    <main className={styles.system}>
      <Link href="/">← 木序　MU XU</Link>
      <h1>设计系统</h1>
      <div className={styles.heading}>
        <h2>自然色板</h2>
        <Setting label="显示变量名" checked={codes} onChange={setCodes} />
      </div>
      <div className={styles.palette}>
        {palette.map(([key, name]) => (
          <div
            key={key}
            style={{
              background: `var(--${key})`,
              color: key === "ink" ? "var(--paper)" : "var(--ink)",
            }}
          >
            {name}
            {codes && <code>--{key}</code>}
          </div>
        ))}
      </div>
      <div className={styles.sample}>
        <div>
          <small>01　/　概念设计</small>
          <h2>窗边几</h2>
          <p aria-live="polite">
            {dark ? "黑胡桃木" : "白橡木"}　／　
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
        </div>
        <div className={styles.preview}>
          <HeroModel key={`${dark}-${bare}`} dark={dark} bare={bare} />
          {measure && (
            <span className={styles.dimensions}>
              宽 420 × 深 320 × 高 480 mm
            </span>
          )}
        </div>
      </div>
      <h2>动效与间距</h2>
      <p>
        控件 220 ms · 场景 650 ms · 页面边距 6vw（20–106
        px）。跟随系统减少动态效果。
      </p>
    </main>
  );
}
