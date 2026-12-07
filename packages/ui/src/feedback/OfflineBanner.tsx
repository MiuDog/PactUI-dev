import { RotateCw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./OfflineBanner.css";

export interface OfflineBannerProps {
  /** offline: no connection; reconnecting: trying again; unavailable: a dependency (Host Runner, environment) is down. */
  kind?: "offline" | "reconnecting" | "unavailable";
  /** What is unavailable and why (e.g. "lab-gpu-01 離線，相關動作已停用"). */
  message?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function OfflineBanner({ kind = "offline", message, onRetry, retryLabel, className }: OfflineBannerProps) {
  const s = useUiStrings();
  const text = message ?? (kind === "reconnecting" ? s.reconnecting : s.offline);
  return (
    <div className={cx("pui-offline", className)} data-kind={kind} role="status" aria-live="polite">
      {kind === "reconnecting" ? <span className="pui-spinner" aria-hidden="true" /> : <WifiOff aria-hidden="true" />}
      <span className="pui-offline__text">{text}</span>
      {onRetry && (
        <button type="button" className="pui-offline__retry" onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          {retryLabel ?? s.retry}
        </button>
      )}
    </div>
  );
}
