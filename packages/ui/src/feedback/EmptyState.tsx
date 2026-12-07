import type { ReactNode } from "react";
import { cx } from "../internal/cx";
import "./states.css";

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** Large muted icon (lucide-react). */
  icon?: ReactNode;
  /** The next step: usually one Button. */
  action?: ReactNode;
  size?: "sm" | "md";
  className?: string;
}

export function EmptyState({ title, description, icon, action, size = "md", className }: EmptyStateProps) {
  return (
    <div className={cx("pui-state", className)} data-size={size}>
      {icon && (
        <div className="pui-state__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="pui-state__title">{title}</div>
      {description && <div className="pui-state__desc">{description}</div>}
      {action && <div className="pui-state__action">{action}</div>}
    </div>
  );
}
