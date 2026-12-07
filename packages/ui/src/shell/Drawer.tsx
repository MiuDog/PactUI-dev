import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Drawer.css";

export interface DrawerProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional trigger element (Button). */
  trigger?: ReactElement;
  /** Required heading (accessible name). */
  title: ReactNode;
  description?: ReactNode;
  side?: "right" | "left" | "bottom";
  /** CSS width for left/right drawers. */
  width?: string;
  /** Pinned footer (actions). */
  footer?: ReactNode;
  children: ReactNode;
  /** Portal container (defaults to document.body). */
  container?: HTMLElement | null;
  /** Keep the page behind interactive (non-modal). */
  modal?: boolean;
  className?: string;
}

/**
 * Slide-over panel for secondary tasks (theme editor, filters, create forms on mobile).
 * Not for approvals: external effects go through DecisionCard.
 */
export function Drawer({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  side = "right",
  width,
  footer,
  children,
  container,
  modal = true,
  className,
}: DrawerProps) {
  const s = useUiStrings();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={modal}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal container={container ?? undefined}>
        {modal && <Dialog.Overlay className="pui-drawer__overlay" />}
        <Dialog.Content
          className={cx("pui-drawer", className)}
          data-side={side}
          style={width ? { width } : undefined}
          {...(description ? {} : { "aria-describedby": undefined })}
          onInteractOutside={modal ? undefined : (e) => e.preventDefault()}
        >
          <div className="pui-drawer__head">
            <div className="pui-drawer__titles">
              <Dialog.Title className="pui-drawer__title">{title}</Dialog.Title>
              {description && <Dialog.Description className="pui-drawer__desc">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="pui-drawer__close" aria-label={s.close}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="pui-drawer__body">{children}</div>
          {footer && <div className="pui-drawer__footer">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
