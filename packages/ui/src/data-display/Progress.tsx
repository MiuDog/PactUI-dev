import { cx } from "../internal/cx";
import "./Progress.css";

export interface ProgressProps {
  /** 0–100 */
  value: number;
  /** Accessible name, e.g. "任務完成度". */
  label: string;
  /** Show "58%" after the bar. */
  showValue?: boolean;
  tone?: "accent" | "ok" | "info";
  className?: string;
}

export function Progress({ value, label, showValue = false, tone = "accent", className }: ProgressProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cx("pui-progress", className)}>
      <div className="pui-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} data-tone={tone}>
        <span className="pui-progress__bar" style={{ width: `${v}%` }} />
      </div>
      {showValue && <span className="pui-progress__value">{v}%</span>}
    </div>
  );
}
