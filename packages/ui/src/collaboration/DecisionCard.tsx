import { CheckCircle2, Clock, Info } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../data-display/Badge";
import { Button } from "../actions/Button";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./DecisionCard.css";

export interface DecisionOption {
  id: string;
  label: string;
}

export interface DecisionCardProps {
  /** Type label shown as a warn badge (權限、提問、審查、對外動作). */
  kindLabel: string;
  /** Where it came from: "新版結帳流程 · Run #41". */
  source?: ReactNode;
  /** The question the person must answer. */
  question: ReactNode;
  /** Extra context (tool call, policy) under the question. */
  context?: ReactNode;
  options: DecisionOption[];
  /** The shell answers the Decision; the same Decision shown elsewhere updates in sync. */
  onAnswer?: (optionId: string) => void;
  status?: "open" | "answered" | "expired";
  /** Which option was chosen (status="answered"). */
  answeredOptionId?: string;
  /** Who answered / when ("chiayu · 21:20"). */
  answeredBy?: ReactNode;
  /** Overrides the result line (e.g. "已取消：Run 已結束", or a free-text answer). */
  resultLabel?: ReactNode;
  /** Inline note above the options or result, e.g. "已在 Zed 回答" after a 409. */
  notice?: ReactNode;
  /** Answer in flight for this option id. */
  pendingOptionId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * A pending decision for a person (permission request, question, review, external effect).
 * The only sanctioned approval UI: packages must not build their own confirm dialogs (D-0019).
 */
export function DecisionCard({
  kindLabel,
  source,
  question,
  context,
  options,
  onAnswer,
  status = "open",
  answeredOptionId,
  answeredBy,
  resultLabel,
  notice,
  pendingOptionId,
  compact = false,
  className,
}: DecisionCardProps) {
  const s = useUiStrings();
  const answered = options.find((o) => o.id === answeredOptionId);
  return (
    <article className={cx("pui-decision", className)} data-status={status} data-compact={compact ? "" : undefined}>
      <header className="pui-decision__head">
        <Badge tone={status === "open" ? "warn" : status === "answered" ? "ok" : "dim"}>{kindLabel}</Badge>
        {source && <span className="pui-decision__source">{source}</span>}
      </header>
      <div className="pui-decision__question">{question}</div>
      {context && <div className="pui-decision__context">{context}</div>}
      {notice && (
        <div className="pui-decision__notice" role="status">
          <Info aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {status === "open" ? (
        <div className="pui-decision__options" role="group" aria-label={typeof question === "string" ? question : kindLabel}>
          {options.map((o, i) => (
            <Button
              key={o.id}
              size={compact ? "sm" : "md"}
              variant={i === 0 ? "primary" : "secondary"}
              loading={pendingOptionId === o.id}
              disabled={!!pendingOptionId && pendingOptionId !== o.id}
              onClick={() => onAnswer?.(o.id)}
            >
              {o.label}
            </Button>
          ))}
        </div>
      ) : (
        <div className="pui-decision__result" role="status">
          {status === "answered" ? <CheckCircle2 aria-hidden="true" /> : <Clock aria-hidden="true" />}
          <span>
            {resultLabel ?? (status === "answered" ? `${s.answered}：${answered?.label ?? ""}` : s.expired)}
            {answeredBy && <span className="pui-decision__by"> · {answeredBy}</span>}
          </span>
        </div>
      )}
    </article>
  );
}
