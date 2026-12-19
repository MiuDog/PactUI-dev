import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Modal.css";

export interface ModalProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional trigger element (Button). */
  trigger?: ReactElement;
  /** Required heading (accessible name). */
  title: ReactNode;
  description?: ReactNode;
  /** Width: sm 420px · md 560px (default) · lg 760px; always capped to the viewport. */
  size?: "sm" | "md" | "lg" | "full";
  /** Pinned footer (actions). */
  footer?: ReactNode;
  children: ReactNode;
  /** Portal container (defaults to document.body). */
  container?: HTMLElement | null;
  className?: string;
}

/**
 * Centred dialog for secondary tasks (create forms, pairing, settings panels).
 * On phones (≤ 640px viewport) it docks to the bottom as a sheet.
 * Not for approvals: external effects go through DecisionCard.
 */
export function Modal({ open, onOpenChange, trigger, title, description, size = "md", footer, children, container, className }: ModalProps) {
  const s = useUiStrings();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal container={container ?? undefined}>
        <Dialog.Overlay className="pui-modal__overlay" />
        <Dialog.Content className={cx("pui-modal", className)} data-size={size} {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="pui-modal__head">
            <div className="pui-modal__titles">
              <Dialog.Title className="pui-modal__title">{title}</Dialog.Title>
              {description && <Dialog.Description className="pui-modal__desc">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="pui-modal__close" aria-label={s.close}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="pui-modal__body">{children}</div>
          {footer && <div className="pui-modal__footer">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
