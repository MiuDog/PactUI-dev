import { AlertTriangle, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../actions/Button";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./states.css";

export interface ErrorStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** Shows a retry button. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Retry in flight. */
  retrying?: boolean;
  /** Technical details (error code, request id) in a collapsed section. */
  details?: string;
  size?: "sm" | "md";
  className?: string;
}

export function ErrorState({ title, description, onRetry, retryLabel, retrying = false, details, size = "md", className }: ErrorStateProps) {
  const s = useUiStrings();
  return (
    <div className={cx("pui-state", className)} data-size={size} data-tone="danger" role="alert">
      <div className="pui-state__icon" aria-hidden="true">
        <AlertTriangle />
      </div>
      <div className="pui-state__title">{title}</div>
      {description && <div className="pui-state__desc">{description}</div>}
      {onRetry && (
        <div className="pui-state__action">
          <Button icon={<RotateCw />} onClick={onRetry} loading={retrying} size={size === "sm" ? "sm" : "md"}>
            {retryLabel ?? s.retry}
          </Button>
        </div>
      )}
      {details && (
        <details className="pui-state__details">
          <summary>{s.technicalDetails}</summary>
          <pre>{details}</pre>
        </details>
      )}
    </div>
  );
}
