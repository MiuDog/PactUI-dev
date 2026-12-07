import { AlertCircle } from "lucide-react";
import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { Avatar, type AvatarKind } from "./Avatar";
import "./TaskCard.css";

export interface TaskCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Per-project number shown as #12. */
  number: number;
  title: string;
  assignee?: { kind: AvatarKind; name: string } | null;
  labels?: string[];
  /** Extra status badges (Run 執行中, 待決). */
  badges?: ReactNode;
  /** Shown in the inspector right now. */
  selected?: boolean;
  /** Being dragged (the original stays as a placeholder). */
  dragging?: boolean;
  /** Drag overlay copy following the pointer. */
  overlay?: boolean;
  /** Inline reason after a rejected move (F-23 AC-2). */
  error?: ReactNode;
  /** Just changed by someone else (realtime) — brief highlight. */
  flash?: boolean;
  ref?: Ref<HTMLDivElement>;
}

/**
 * A task on the board. Focusable and activatable (Enter / click) to open the detail in the inspector.
 * Spread dnd-kit's `attributes`/`listeners` onto it to make it draggable.
 */
export function TaskCard({
  number,
  title,
  assignee,
  labels = [],
  badges,
  selected = false,
  dragging = false,
  overlay = false,
  error,
  flash = false,
  className,
  ref,
  onKeyDown,
  ...rest
}: TaskCardProps) {
  const s = useUiStrings();
  // role=button on a div: Enter activates (Space too, unless a drag handler such as dnd-kit claims it).
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.target !== e.currentTarget) return;
    if (e.key === "Enter" || (e.key === " " && !onKeyDown)) {
      e.preventDefault();
      e.currentTarget.click();
    }
  };
  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      className={cx("pui-task-card", flash && "pui-flash", className)}
      data-selected={selected ? "" : undefined}
      data-dragging={dragging ? "" : undefined}
      data-overlay={overlay ? "" : undefined}
      data-error={error ? "" : undefined}
      {...rest}
      onKeyDown={handleKeyDown}
    >
      <div className="pui-task-card__title">
        <span className="pui-task-card__num">#{number}</span> {title}
      </div>
      {labels.length > 0 && (
        <div className="pui-task-card__labels">
          {labels.map((l) => (
            <span key={l} className="pui-task-card__label">
              {l}
            </span>
          ))}
        </div>
      )}
      <div className="pui-task-card__foot">
        <span className="pui-task-card__who">
          {assignee ? (
            <>
              <Avatar kind={assignee.kind} name={assignee.name} size="xs" decorative />
              <span className="pui-task-card__who-name">{assignee.name}</span>
            </>
          ) : (
            <>
              <span className="pui-task-card__nobody" aria-hidden="true">
                ?
              </span>
              <span className="pui-task-card__who-name">{s.unassigned}</span>
            </>
          )}
        </span>
        {badges && <span className="pui-task-card__badges">{badges}</span>}
      </div>
      {error && (
        <div className="pui-task-card__error" role="alert">
          <AlertCircle aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
