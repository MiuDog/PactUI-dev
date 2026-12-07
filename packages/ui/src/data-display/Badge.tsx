import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "../internal/cx";
import "./Badge.css";

/** Fixed semantics: ok = done, warn = pending decision / waiting approval, danger = failed / offline, info = running / task, dim = neutral. */
export type BadgeTone = "ok" | "warn" | "danger" | "info" | "dim";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** Leading status dot. */
  dot?: boolean;
  /** Solid count badge (rail / tab counters). */
  count?: number;
  children?: ReactNode;
}

export function Badge({ tone = "dim", dot = false, count, className, children, ...rest }: BadgeProps) {
  if (count !== undefined) {
    return (
      <span className={cx("pui-badge pui-badge--count", className)} data-tone={tone} {...rest}>
        {count > 99 ? "99+" : count}
      </span>
    );
  }
  return (
    <span className={cx("pui-badge", className)} data-tone={tone} {...rest}>
      {dot && <span className="pui-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
