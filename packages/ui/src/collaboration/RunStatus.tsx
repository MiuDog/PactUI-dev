import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { Badge, type BadgeTone } from "../data-display/Badge";
import "./RunStatus.css";

export type RunState = "pending" | "running" | "waiting_decision" | "completed" | "failed" | "cancelled";

export const RUN_TONE: Record<RunState, BadgeTone> = {
  pending: "dim",
  running: "info",
  waiting_decision: "warn",
  completed: "ok",
  failed: "danger",
  cancelled: "dim",
};

export interface RunStatusProps {
  status: RunState;
  /** badge: pill with text; dot: status dot only (labelled for screen readers); inline: dot + text. */
  variant?: "badge" | "dot" | "inline";
  /** Override the default label (e.g. "Run 執行中"). */
  label?: string;
  className?: string;
}

export function RunStatus({ status, variant = "badge", label, className }: RunStatusProps) {
  const s = useUiStrings();
  const text = label ?? s.run[status];
  const tone = RUN_TONE[status];
  if (variant === "badge")
    return (
      <Badge tone={tone} dot className={cx("pui-run-status", className)} data-status={status}>
        {text}
      </Badge>
    );
  return (
    <span className={cx("pui-run-status", "pui-run-status--plain", className)} data-status={status} data-tone={tone} role={variant === "dot" ? "img" : undefined} aria-label={variant === "dot" ? text : undefined} title={variant === "dot" ? text : undefined}>
      <span className="pui-run-status__dot" aria-hidden="true" />
      {variant === "inline" && <span className="pui-run-status__text">{text}</span>}
    </span>
  );
}
