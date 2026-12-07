import { useId, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./KanbanColumn.css";

export type KanbanStatus = "todo" | "in_progress" | "blocked" | "in_review" | "done" | "cancelled";

export interface KanbanColumnProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: ReactNode;
  /** Drives the colour dot (color.task.*). */
  status?: KanbanStatus;
  count?: number;
  /** Header action (e.g. "add task" IconButton). */
  action?: ReactNode;
  /** Bottom area (e.g. inline "+ 新增任務"). */
  footer?: ReactNode;
  /** A dragged card is over this column and may be dropped. */
  dropActive?: boolean;
  /** A dragged card is over this column but the transition is not allowed. */
  dropRejected?: boolean;
  /** Text when there are no cards. */
  emptyLabel?: ReactNode;
  children?: ReactNode;
  /** Ref of the card list (droppable area). */
  listRef?: Ref<HTMLDivElement>;
  ref?: Ref<HTMLElement>;
}

export function KanbanColumn({
  title,
  status,
  count,
  action,
  footer,
  dropActive = false,
  dropRejected = false,
  emptyLabel,
  children,
  listRef,
  className,
  ref,
  ...rest
}: KanbanColumnProps) {
  const s = useUiStrings();
  const titleId = useId();
  const empty = !children || (Array.isArray(children) && children.length === 0);
  return (
    <section
      ref={ref}
      className={cx("pui-kanban-col", className)}
      data-status={status}
      data-drop={dropRejected ? "rejected" : dropActive ? "active" : undefined}
      aria-labelledby={titleId}
      {...rest}
    >
      <header className="pui-kanban-col__head">
        {status && <span className="pui-kanban-col__dot" aria-hidden="true" />}
        <h3 id={titleId} className="pui-kanban-col__title">{title}</h3>
        {count !== undefined && <span className="pui-kanban-col__count">{count}</span>}
        {action && <span className="pui-kanban-col__action">{action}</span>}
      </header>
      <div ref={listRef} className="pui-kanban-col__list">
        {empty ? <div className="pui-kanban-col__empty">{emptyLabel ?? s.emptyColumn}</div> : children}
      </div>
      {footer && <div className="pui-kanban-col__footer">{footer}</div>}
    </section>
  );
}
