"use client";
import { Input } from "@base-ui/react/input";
import { Select } from "@base-ui/react/select";
import { Slider } from "@base-ui/react/slider";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps } from "react";
import { Action } from "./controls";
import css from "./fields.module.css";
export { Input as TextField };
export function Memo(props: ComponentProps<"textarea">) {
  return useRender({
    defaultTagName: "textarea",
    props: { ...props, className: css.memo },
  });
}
type Item = { value: string; label: string };
export function Choice({
  id,
  label,
  value,
  items,
  change,
  placeholder,
  grain,
}: {
  id: string;
  label: string;
  value: string;
  items: Item[];
  change: (v: string) => void;
  placeholder?: string;
  grain?: number;
}) {
  return (
    <Select.Root
      items={items}
      value={value || null}
      onValueChange={(v) => {
        if (v !== null) change(v);
      }}
    >
      <Select.Trigger id={id} aria-label={label} className={css.choice}>
        {grain !== undefined && (
          <i style={{ backgroundImage: `url(/mu-v2/${grain}.webp)` }} />
        )}
        <Select.Value placeholder={placeholder} />
        <Select.Icon aria-hidden className={css.chevron}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className={css.layer}
          sideOffset={5}
          alignItemWithTrigger={false}
        >
          <Select.Popup className={css.popup}>
            <Select.List className={css.list}>
              {items.map((item) => (
                <Select.Item
                  className={css.option}
                  key={item.value}
                  value={item.value}
                >
                  <Select.ItemText>{item.label}</Select.ItemText>
                  <Select.ItemIndicator>✓</Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
export function Measure({
  id,
  label,
  min,
  max,
  value,
  draft,
  edit,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  value: number;
  draft?: string;
  edit: (s: string) => void;
}) {
  const hint = id + "-hint";
  return (
    <div className={css.measure}>
      <label htmlFor={id}>{label}</label>
      <Slider.Root
        className={css.slider}
        min={min}
        max={max}
        step={1}
        value={value}
        onValueChange={(v) => edit(String(v))}
      >
        <Slider.Control className={css.rail}>
          <Slider.Track className={css.track}>
            <Slider.Indicator className={css.fill} />
            <Slider.Thumb className={css.thumb} aria-label={label + "滑块"} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
      <span>
        <Input
          id={id}
          inputMode="numeric"
          value={draft ?? String(value)}
          aria-invalid={draft !== undefined}
          aria-describedby={hint}
          onChange={(e) => edit(e.target.value)}
        />{" "}
        mm
      </span>
      <small id={hint} aria-live="polite">
        {draft !== undefined ? "请输入整数，范围 " : ""}
        {min}–{max} mm{draft !== undefined ? `，预览保留 ${value} mm` : ""}
      </small>
    </div>
  );
}
export function Stepper({
  value,
  max,
  change,
}: {
  value: number;
  max: number;
  change: (n: number) => void;
}) {
  return (
    <div id="shelves" className={css.stepper} role="group" aria-label="层板">
      <Action
        aria-label="减少层板"
        disabled={value <= 0}
        onClick={() => change(value - 1)}
      >
        −
      </Action>
      <output>{value} 层</output>
      <Action
        aria-label="增加层板"
        disabled={value >= max}
        onClick={() => change(value + 1)}
      >
        ＋
      </Action>
    </div>
  );
}
