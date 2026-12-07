import type { ReactNode } from "react";
import { cx } from "../internal/cx";
import "./SectionHeader.css";

export interface SectionHeaderProps {
  label: ReactNode;
  /** Count of what the label names (hugs the label). */
  count?: number;
  /** Optional trailing action (an IconButton size="sm"). */
  action?: ReactNode;
  /** Heading level for document outline (rendered visually the same). */
  level?: 2 | 3 | 4;
  className?: string;
}

export function SectionHeader({ label, count, action, level = 3, className }: SectionHeaderProps) {
  const H = `h${level}` as const;
  return (
    <div className={cx("pui-section-header", className)}>
      <H className="pui-section-header__label">
        {label}
        {count !== undefined && <span className="pui-section-header__count">{count}</span>}
      </H>
      {action && <span className="pui-section-header__action">{action}</span>}
    </div>
  );
}
