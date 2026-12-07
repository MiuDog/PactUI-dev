import { X } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { cx } from "../internal/cx";
import "./Chip.css";

export interface ChipProps {
  children: ReactNode;
  icon?: ReactNode;
  /** Makes the chip a toggle/button (filters, context pickers). */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  /** Toggle state for filter chips. */
  selected?: boolean;
  /** Shows a remove button (labels on a task). */
  onRemove?: () => void;
  removeLabel?: string;
  className?: string;
}

export function Chip({ children, icon, onClick, selected, onRemove, removeLabel = "移除", className }: ChipProps) {
  const body = (
    <>
      {icon && <span className="pui-chip__icon">{icon}</span>}
      <span className="pui-chip__text">{children}</span>
    </>
  );
  return (
    <span className={cx("pui-chip", className)} data-selected={selected ? "" : undefined} data-clickable={onClick ? "" : undefined}>
      {onClick ? (
        <button type="button" className="pui-chip__main" onClick={onClick} aria-pressed={selected}>
          {body}
        </button>
      ) : (
        <span className="pui-chip__main">{body}</span>
      )}
      {onRemove && (
        <button type="button" className="pui-chip__remove" aria-label={`${removeLabel}：${typeof children === "string" ? children : ""}`} onClick={onRemove}>
          <X aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
