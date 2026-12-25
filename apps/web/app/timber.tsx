import { Fragment, useEffect, useState } from "react";
import { muxuApi, type ApiMaterial } from "./api-client";
import { species } from "./knowledge";
import { exampleRates } from "./design";
import { Choice } from "./ui/fields";
import { Action } from "./ui/controls";
import css from "./studio.module.css";
const slugs = ["white-oak", "black-walnut", "cherry", "ash", "beech", "pine"];
export function useMaterials() {
  const [attempt, retry] = useState(0);
  const [materials, store] = useState<ApiMaterial[] | null>(null);
  useEffect(() => {
    let live = true;
    muxuApi
      .materials()
      .then((data) => {
        if (live) store(data);
      })
      .catch(() => {
        if (live) store([]);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    loading: materials === null,
    rates: slugs.map((slug) => {
      const price = materials?.find((item) => item.slug === slug)?.price_per_m3;
      return price && price > 0 ? price : undefined;
    }),
    reload: () => {
      store(null);
      retry((n) => n + 1);
    },
  };
}
const care = [
  "及时擦干水迹",
  "避免局部暴晒",
  "均匀受光，定期挪动摆件",
  "软布除尘，避免积水",
  "避免湿度骤变",
  "加垫防止压痕",
];
export function Timber({
  apply,
  catalog,
}: {
  apply: (i: number) => void;
  catalog: ReturnType<typeof useMaterials>;
}) {
  const [pair, set] = useState([0, 1]);
  return (
    <div id="woods" className={css.woods}>
      <div className={css.heading}>
        <h2>木材图鉴</h2>
        <span>同一观察尺度 · 六种常用木材</span>
      </div>
      <div className={css.compare}>
        <span>选择木种</span>
        {pair.map((index, i) => (
          <div key={i}>
            <Choice
              id={"sample" + i}
              label={i ? "对照" : "选材"}
              items={species.map(([label], n) => ({ label, value: String(n) }))}
              value={String(index)}
              change={(v) =>
                set(
                  pair.map((old, n) =>
                    i === n ? +v : old === +v ? index : old,
                  ),
                )
              }
            />
            <div
              className={css.grain}
              role="img"
              aria-label={species[index][0] + "纹理示意"}
              style={{
                backgroundColor: species[index][2],
                backgroundImage: `url(/mu-v2/${index}.webp)`,
              }}
            />
            <em>{species[index][1]}</em>
          </div>
        ))}
        {["色泽与纹理", "适用部位", "加工特点", "日常保养", "每立方米"].map(
          (label, n) => (
            <Fragment key={label}>
              <span>{label}</span>
              {pair.map((index) => (
                <div key={index}>
                  {n < 3 ? (
                    species[index][n + 3]
                  ) : n === 3 ? (
                    care[index]
                  ) : (
                    <>
                      {catalog.rates[index] ? "目录" : "示例"} ¥
                      {(
                        catalog.rates[index] ?? exampleRates[index]
                      ).toLocaleString("zh-CN")}
                    </>
                  )}
                </div>
              ))}
            </Fragment>
          ),
        )}
        <span>自由设计</span>
        {pair.map((index) => (
          <div key={index}>
            <Action
              aria-label={"应用" + species[index][0]}
              onClick={() => apply(index)}
            >
              应用此木种
            </Action>
          </div>
        ))}
      </div>
      {catalog.loading ? (
        <p role="status">正在读取木材目录…</p>
      ) : (
        pair.some((i) => !catalog.rates[i]) && (
          <p role="status">
            部分目录价格暂不可用，已标明示例价。
            <Action onClick={catalog.reload}>重试加载目录</Action>
          </p>
        )
      )}
      <p>
        木纹为 AI 生成的概念样本，色差和涂装效果请以实物为准。延伸阅读：
        <a href="https://www.wood-database.com/" target="_blank" rel="noopener">
          The Wood Database
        </a>
      </p>
    </div>
  );
}
