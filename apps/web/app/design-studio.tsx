import { muxuApi } from "./api-client";
import Script from "next/script";
import { useEffect, useState } from "react";
import { works } from "./works";
import { species } from "./knowledge";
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
import { Timber, useMaterials } from "./timber";
import { Action } from "./ui/controls";
import { Choice, Measure, Stepper, Memo } from "./ui/fields";
import { Sheet } from "./ui/sheet";
import css from "./studio.module.css";
import "./studio.css";

function Bill({
  state,
  save,
  rate,
  invalid,
}: {
  state: Design;
  save: (s: Design) => void;
  rate?: number;
  invalid: boolean;
}) {
  const [open, toggle] = useState(false);
  const [show, ask] = useState(false);
  const [busy, pending] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState("");
  const { heading, parts, total, note, csv } = estimate(
    state,
    rate === undefined ? undefined : { [state.species]: rate },
  );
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
          <Action
            aria-expanded={open}
            aria-controls="bill"
            id="show-bill"
            onClick={() => toggle(!open)}
          >
            {open ? "收起用料" : "查看用料"}
          </Action>
          <Action
            id="save"
            disabled={invalid}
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
          </Action>
          <Action
            id="ask"
            disabled={invalid}
            onClick={() => {
              setInquiryStatus("");
              ask(true);
            }}
          >
            定制咨询
          </Action>
        </div>
      </div>
      {invalid && (
        <p role="alert">请先修正尺寸。预算和用料按上次有效尺寸显示。</p>
      )}
      <div id="bill" hidden={!open} className={css.bill}>
        <h3>零件清单</h3>
        <p>{describe(state)}</p>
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
        <Action
          id="export"
          disabled={invalid}
          onClick={() => download("木序-用料.csv", csv)}
        >
          下载 CSV
        </Action>
        <Action id="print" disabled={invalid} onClick={() => window.print()}>
          打印 / 存为 PDF
        </Action>
      </div>
      <a href="#works" className={css.returnLink}>
        返回家具图录
      </a>
      <Sheet open={show} change={ask} title="定制需求单" id="inquiry">
        <p id="brief">{describe(state)}</p>
        <label>
          补充要求
          <Memo
            id="wish"
            placeholder="放置位置、可用空间、预算或其他要求"
            value={inquiryMessage}
            disabled={busy}
            onChange={(e) => {
              setInquiryMessage(e.target.value);
              setInquiryStatus("");
            }}
          />
        </label>
        <p>下载需求单可在本机完成。登录后可提交到自己的云端工作台。</p>
        <Action
          disabled={busy}
          onClick={async () => {
            const token = sessionStorage.getItem("muxu-access-token");
            if (!token) {
              setInquiryStatus("请先在“我的方案”登录云端账户");
              return;
            }
            pending(true);
            setInquiryStatus("正在提交…");
            try {
              await muxuApi.createInquiry(token, state, inquiryMessage);
              window.dispatchEvent(new Event("muxu-inquiry"));
              setInquiryMessage("");
              setInquiryStatus("咨询已保存到云端工作台");
            } catch {
              setInquiryStatus("云端提交失败，请检查登录状态和 API 连接后重试");
            } finally {
              pending(false);
            }
          }}
        >
          提交到云端工作台
        </Action>
        <Action
          id="download"
          className="primary"
          onClick={() =>
            download(
              "木序-定制需求.txt",
              describe(state) + "\n" + inquiryMessage,
            )
          }
        >
          下载需求单
        </Action>
        <p role="status">{inquiryStatus}</p>
      </Sheet>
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
  const catalog = useMaterials();
  const [draft, setDraft] = useState<{
    revision: number;
    fields: Partial<Record<"w" | "h" | "d", string>>;
  }>({ revision, fields: {} });
  const fields = draft.revision === revision ? draft.fields : {};
  const invalid = dimensions.some(([key]) => fields[key] !== undefined);
  const [ready, setReady] = useState(false),
    [study, select] = useState(0);
  const [, , reason] = goals[state.goal];
  const joint = recommendedJoint(state.index, state.goal);
  const update = (patch: Partial<Design>) => setState({ ...state, ...patch });
  const back = () => {
    inspect(false);
    const el = document.getElementById("design");
    el?.focus({ preventScroll: true });
    el?.scrollIntoView();
  };
  function load(data: Design) {
    setState(data);
    reset();
    back();
  }
  useEffect(() => {
    if (detail) {
      document.getElementById("back")?.focus({ preventScroll: true });
      document.getElementById("detail")?.scrollIntoView({ block: "start" });
    }
  }, [detail]);
  const jointView = (
    <JointView
      ready={ready}
      mark={records.mark}
      selected={detail ? state.joint : study}
      onChoose={(i) => (detail ? update({ joint: i }) : select(i))}
      preview={detail}
      allowed={detail ? workJoints(state.index) : undefined}
    />
  );
  const choices = {
    species: ["木种", species.map((row) => row[0])],
    joint: ["连接方式", workJoints(state.index).map((i) => connections[i])],
    goal: ["连接目标", goals.map((row) => row[0])],
  } as const;
  const bounds = limits(state.index);
  function menu(key: keyof typeof choices) {
    const [label, options] = choices[key];
    const ids =
      key === "joint" ? workJoints(state.index) : options.map((_, i) => i);
    return (
      <div className={css.field}>
        <span>{label}</span>
        <Choice
          id={key}
          label={label}
          grain={key === "species" ? state.species : undefined}
          items={options.map((label, i) => ({ label, value: String(ids[i]) }))}
          value={String(state[key])}
          change={(v) => update({ [key]: +v })}
        />
      </div>
    );
  }
  return (
    <>
      <Script src="/vendor/three.min.js" onReady={() => setReady(true)} />
      <section id="design" className={`wrap ${css.editor}`} tabIndex={-1}>
        <div className={css.heading}>
          <h2>自由设计</h2>
          <div>
            <Choice
              id="product"
              label="选择家具"
              items={works.map(({ name }, i) => ({
                label: name,
                value: String(i),
              }))}
              value={String(state.index)}
              change={(v) => load(original(+v))}
            />
          </div>
          <Action id="defaults" onClick={() => load(original(state.index))}>
            恢复原款
          </Action>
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
              {works[state.index].note}{" "}
              <span id="structure">
                {works[state.index].structure}。{works[state.index].safety}
              </span>
              　概念作品 · <span>拖动旋转</span>
            </p>
          </div>
          <div className="params">
            <div id="sizes">
              <div className={css.unit}>
                <b>外形尺寸</b>
                <span>单位 mm</span>
              </div>
              {dimensions.map(([key, label]) => {
                const [min, max] = bounds[key];
                return (
                  <Measure
                    key={key}
                    id={"param" + key}
                    label={label}
                    min={min}
                    max={max}
                    value={state[key]}
                    draft={fields[key]}
                    edit={(raw) => {
                      const valid =
                        /^[0-9]+$/.test(raw) && +raw >= min && +raw <= max;
                      setDraft({
                        revision,
                        fields: { ...fields, [key]: valid ? undefined : raw },
                      });
                      if (valid) update({ [key]: +raw });
                    }}
                  />
                );
              })}
            </div>
            {menu("species")}
            <div className={css.field}>
              <span>层板</span>
              <Stepper
                value={state.shelves}
                max={works[state.index].maxShelves}
                change={(shelves) => update({ shelves })}
              />
            </div>
            {menu("goal")}
            {menu("joint")}
            <div className={css.advice}>
              <p id="suggest">
                {connections[joint]} · {reason}
                {joint !== goals[state.goal][1]
                  ? "（本款不提供该连接，已切换为可用方案）"
                  : ""}
              </p>
              <Action
                id="accept"
                onClick={() => {
                  update({ joint });
                  inspect(true);
                }}
              >
                应用建议
              </Action>
            </div>
          </div>
        </div>
        {detail && (
          <div id="detail">
            <Action id="back" onClick={back}>
              返回整件
            </Action>
            <div id="detailBody">{jointView}</div>
          </div>
        )}
        <Bill
          rate={catalog.rates[state.species]}
          invalid={invalid}
          state={state}
          save={records.save}
        />
      </section>
      <Workshop
        ready={ready}
        done={records.db.done.length}
        mark={records.mark}
      />
      <section id="library">
        <Timber
          catalog={catalog}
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
