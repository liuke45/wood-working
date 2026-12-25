"use client";

import { Button } from "@base-ui/react/button";
import { Switch } from "@base-ui/react/switch";
import styles from "./controls.module.css";

export function Action({ type = "button", ...props }: Button.Props) {
  return <Button type={type} {...props} />;
}

export function Setting({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Switch.Root
      className={styles.setting}
      checked={checked}
      onCheckedChange={onChange}
    >
      {label}
      <span className={styles.track}>
        <Switch.Thumb className={styles.thumb} />
      </span>
    </Switch.Root>
  );
}
