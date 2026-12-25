import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import css from "./fields.module.css";
export function Sheet({
  open,
  change,
  id,
  title,
  children,
}: {
  open: boolean;
  change: (v: boolean) => void;
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={change}>
      <Dialog.Portal>
        <Dialog.Backdrop className={css.backdrop} />
        <Dialog.Popup className={css.sheet} id={id}>
          <Dialog.Close className={css.close}>关闭 ×</Dialog.Close>
          <Dialog.Title>{title}</Dialog.Title>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
