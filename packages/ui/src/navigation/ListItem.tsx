import type { MouseEvent, ReactNode, Ref } from "react";
import { cx } from "../internal/cx";
import "./ListItem.css";

export interface ListItemProps {
  label: ReactNode;
  /** Leading icon or avatar. */
  icon?: ReactNode;
  /** Second line (muted). */
  description?: ReactNode;
  /** Right side: count, status dot, time. */
  meta?: ReactNode;
  /** Currently selected object (aria-current). */
  active?: boolean;
  /** Renders an <a> when given; otherwise a <button>. */
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  className?: string;
  title?: string;
  ref?: Ref<HTMLElement>;
}

export function ListItem({ label, icon, description, meta, active = false, href, onClick, disabled, className, title, ref }: ListItemProps) {
  const content = (
    <>
      {icon && <span className="pui-list-item__icon">{icon}</span>}
      <span className="pui-list-item__body">
        <span className="pui-list-item__label">{label}</span>
        {description && <span className="pui-list-item__desc">{description}</span>}
      </span>
      {meta !== undefined && meta !== null && meta !== "" && <span className="pui-list-item__meta">{meta}</span>}
    </>
  );
  const common = {
    className: cx("pui-list-item", className),
    "aria-current": active ? ("page" as const) : undefined,
    "data-active": active ? "" : undefined,
    title,
  };
  if (href)
    return (
      <a {...common} ref={ref as Ref<HTMLAnchorElement>} href={href} onClick={onClick} aria-disabled={disabled || undefined}>
        {content}
      </a>
    );
  return (
    <button {...common} ref={ref as Ref<HTMLButtonElement>} type="button" onClick={onClick} disabled={disabled}>
      {content}
    </button>
  );
}
