import Script from "next/script";
import { Fragment, useEffect, useRef, useState } from "react";
import { works } from "./works";
import { species, sample } from "./knowledge";
import {
  connections,
  describe,
  dimensions,
  download,
  estimate,
  goals,
  limits,
  original,
  recommendedJoint,
  workJoints,
  type Design,
} from "./design";
import { Scene } from "./scene";
import { JointView } from "./joint-view";
import { Workshop } from "./workshop";
import { RecordsView, useRecords } from "./records";
import { muxuApi, type ApiMaterial } from "./api-client";
import "./studio.css";

function Timber({ apply }: { apply: (i: number) => void }) {
  const [pair, set] = useState([0, 1]);
  const samples = useRef<HTMLDivElement>(null);
  useEffect(() => {
    samples.current
      .querySelectorAll("canvas")
      .forEach((canvas, i) => sample(canvas, pair[i]));
  }, [pair]);
  return (
    <div id="woods">
      <small>05　/　WOOD NOTES</small>
      <h2>木材图鉴</h2>
      <p>
        先想想家具怎么用。每天放杯子的桌面，要考虑磕碰；准备染色的柜门，要先试一试吸色是否均匀。
      </p>
      <div ref={samples} className="samples">
        {pair.map((value, i) => (
          <div key={i}>
            <label>
              {i ? "对照" : "选材"}　
              <select
                value={value}
                onChange={(e) => {
                  const next = +e.target.value;
                  set(
                    pair.map((old, n) =>
                      n === i ? next : old === next ? value : old,
                    ),
                  );
                }}
              >
                {species.map(([name], n) => (
                  <option key={name} value={n}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <canvas width="700" height="190" aria-hidden="true" />
            <div aria-live="polite">
              <em>{species[value][1]}</em>
              <dl>
                {["辨认纹理", "常见用途", "加工提示"].map((title, n) => (
                  <Fragment key={title}>
                    <dt>{title}</dt>
                    <dd>{species[value][n + 3]}</dd>
                  </Fragment>
                ))}
              </dl>
            </div>
            <button onClick={() => apply(value)}>应用到家具 ↗</button>
          </div>
        ))}
      </div>
      <div className="note">
        木纹为示意。颜色会随板材、光照和涂装变化。延伸阅读：
        <a href="https://www.wood-database.com/" target="_blank" rel="noopener">
          The Wood Database
        </a>
      </div>
    </div>
  );
}
function Bill({ state, save }: { state: Design; save: (s: Design) => void }) {
  const [materials, setMaterials] = useState<ApiMaterial[] | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState("");
  useEffect(() => {
    muxuApi
      .materials()
      .then(setMaterials)
      .catch(() => setMaterials(null));
  }, []);
  const slug = ["white-oak", "black-walnut", "cherry", "ash", "beech", "pine"][
    state.species
  ];
  const price = materials?.find((m) => m.slug === slug)?.price_per_m3;
  const rate = price && price > 0 ? price : undefined;
  const { heading, parts, total, note, csv } = estimate(
    state,
    rate === undefined ? undefined : { [state.species]: rate },
  );
  const dialog = useRef<HTMLDialogElement>(null),
    wish = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <div className="spread summary">
        <div>
          <b id="total">{total}</b>
          <div className="note">
            {rate ? "目录材料单价" : "示例材料预算"}，含 15%
            余量，不含工时、运费与涂装
          </div>
        </div>
        <div>
          <button
            id="save"
            className="primary"
            onClick={() => {
              save(state);
              const token = sessionStorage.getItem("muxu-access-token");
              if (token) {
                window.dispatchEvent(
                  new CustomEvent("muxu-cloud-save", {
                    detail: { token, data: state },
                  }),
                );
              }
            }}
          >
            保存方案
          </button>
          <button id="ask" onClick={() => dialog.current.showModal()}>
            定制咨询 ↗
          </button>
        </div>
      </div>
      <details id="bill">
        <summary>零件尺寸、用料与估算</summary>
        <div id="parts">
          <table>
            <thead>
              <tr>
                {heading.map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parts.map((row) => (
                <tr key={row[0]}>
                  {row.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p>{note}</p>
        </div>
        <button id="export" onClick={() => download("木序-用料.csv", csv)}>
          下载 CSV
        </button>
        <button id="print" onClick={() => window.print()}>
          打印 / 存为 PDF
        </button>
      </details>
      <dialog id="inquiry" ref={dialog} aria-labelledby="brief-title">
        <form method="dialog">
          <button style={{ float: "right" }}>关闭 ×</button>
          <h3 id="brief-title">定制需求单</h3>
          <p id="brief">{describe(state)}</p>
          <textarea
            id="wish"
            ref={wish}
            aria-label="补充要求"
            placeholder="放置位置、可用空间、预算或其他要求"
            value={inquiryMessage}
            onChange={(event) => setInquiryMessage(event.target.value)}
          />
          <p>下载需求单可在本机完成。登录账户后也可提交到云端工作台。</p>
          <button
            type="button"
            onClick={async () => {
              const token = sessionStorage.getItem("muxu-access-token");
              if (!token) {
                setInquiryStatus("请先在“我的方案”登录云端账户");
                return;
              }
              try {
                await muxuApi.createInquiry(token, state, inquiryMessage);
                window.dispatchEvent(new Event("muxu-inquiry"));
                setInquiryMessage("");
                setInquiryStatus("咨询已保存到云端工作台");
              } catch {
                setInquiryStatus("云端提交失败，请检查登录状态和 API 连接");
              }
            }}
          >
            提交到云端工作台
          </button>
          {inquiryStatus && <p role="status">{inquiryStatus}</p>}
          <button
            id="download"
            className="primary"
            onClick={() =>
              download(
                "木序-定制需求.txt",
                describe(state) + "\n" + wish.current.value,
              )
            }
          >
            下载需求单
          </button>
        </form>
      </dialog>
    </>
  );
}
type Props = {
  state: Design;
  setState: (s: Design) => void;
  revision: number;
  reset: () => void;
  detail: boolean;
  inspect: (v: boolean) => void;
};
export function DesignStudio({
  state,
  setState,
  revision,
  reset,
  detail,
  inspect,
}: Props) {
  const records = useRecords();
  const [ready, setReady] = useState(false),
    [study, select] = useState(0);
  const [, , reason] = goals[state.goal];
  const joint = recommendedJoint(state.index, state.goal);
  const update = (patch: Partial<Design>) => setState({ ...state, ...patch });
  const back = () => {
    inspect(false);
    const el = document.getElementById("design");
    el.focus({ preventScroll: true });
    el.scrollIntoView();
  };
  function load(data: Design) {
    setState(data);
    reset();
    back();
  }
  useEffect(() => {
    if (detail) {
      document.getElementById("back").focus({ preventScroll: true });
      document.getElementById("detail").scrollIntoView({ block: "start" });
    }
  }, [detail]);
  const jointView = (
    <JointView
      ready={ready}
      mark={records.mark}
      selected={detail ? state.joint : study}
      onChoose={(i) => (detail ? update({ joint: i }) : select(i))}
      preview={detail}
    />
  );
  const choices = {
    species: ["木材", species.map((row) => row[0])],
    shelves: [
      "下层收纳",
      Array.from({ length: works[state.index].maxShelves + 1 }, (_, i) =>
        i ? `${i} 层` : "无层板",
      ),
    ],
    joint: ["围板与腿", workJoints(state.index).map((i) => connections[i])],
    goal: ["使用需求", goals.map((row) => row[0])],
  } as const;
  const bounds = limits(state.index);
  function menu(key: keyof typeof choices) {
    const [label, options] = choices[key];
    return (
      <label>
        {label}
        <select
          id={key}
          value={
            key === "joint"
              ? workJoints(state.index).indexOf(state.joint)
              : state[key]
          }
          onChange={(e) =>
            update({
              [key]:
                key === "joint"
                  ? workJoints(state.index)[+e.target.value]
                  : +e.target.value,
            })
          }
        >
          {options.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <Script src="/vendor/three.min.js" onReady={() => setReady(true)} />
      <section id="design" className="wrap" tabIndex={-1}>
        <small>03　/　DESIGN YOUR OWN</small>
        <div className="spread">
          <h2 className="studio-heading">
            <span className="studio-title">自由设计</span>
            <span id="product">{works[state.index].name}</span>
          </h2>
          <button id="defaults" onClick={() => load(original(state.index))}>
            恢复原款 ↺
          </button>
        </div>
        <div className="config">
          <div>
            <Scene
              key={revision}
              state={state}
              ready={ready}
              inspect={() => inspect(true)}
            />
            <p id="story">
              {works[state.index].note}　{works[state.index].structure}。
              {works[state.index].safety}　概念作品 · <span>拖动旋转</span>
            </p>
          </div>
          <div className="params">
            <div id="sizes">
              {dimensions.map(([key, label]) => {
                const [min, max] = bounds[key];
                return (
                  <label key={key}>
                    {label}
                    <input
                      id={"param" + key}
                      type="range"
                      min={min}
                      max={max}
                      step="10"
                      value={state[key]}
                      onChange={(e) => update({ [key]: +e.target.value })}
                    />
                    <output>{state[key]} mm</output>
                  </label>
                );
              })}
            </div>
            {menu("species")}
            {menu("shelves")}
            {menu("joint")}
            <details open>
              <summary>连接助手 · 按需求推荐</summary>
              {menu("goal")}
              <p id="suggest">
                {connections[joint]} · {reason}
                {joint !== goals[state.goal][1]
                  ? "（本款不提供该连接，已切换为可用方案）"
                  : ""}
              </p>
              <button
                id="accept"
                onClick={() => {
                  update({ joint });
                  inspect(true);
                }}
              >
                应用建议
              </button>
            </details>
            <aside id="structure" className="structure-note">
              <b>{works[state.index].structure}</b>
              <p>{works[state.index].safety}</p>
              <small>
                当前连接候选：
                {workJoints(state.index)
                  .map((i) => connections[i])
                  .join("、")}
              </small>
            </aside>
          </div>
        </div>
        {detail && (
          <div id="detail">
            <button id="back" onClick={back}>
              ← 返回整件
            </button>
            <div id="detailBody">{jointView}</div>
          </div>
        )}
        <Bill state={state} save={records.save} />
      </section>
      <Workshop
        ready={ready}
        done={records.db.done.length}
        mark={records.mark}
      />
      <section id="library">
        <Timber
          apply={(species) => {
            update({ species });
            back();
          }}
        />
        {!detail && jointView}
      </section>
      <RecordsView records={records} load={load} />
    </>
  );
}
