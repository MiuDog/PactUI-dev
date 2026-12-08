import { Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Countdown.css";

export interface CountdownProps {
  /** Deadline: ISO string, Date or epoch ms. */
  until: string | Date | number;
  /** Called once when the time runs out. */
  onExpire?: () => void;
  /** Text before the time (default "剩餘"). */
  label?: string;
  /** Text shown after expiry (default "已逾時"). */
  expiredLabel?: string;
  /** Turn warn under this many seconds (default 60). */
  warnBelow?: number;
  className?: string;
}

function toMs(v: string | Date | number): number {
  return typeof v === "number" ? v : typeof v === "string" ? new Date(v).getTime() : v.getTime();
}

export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Time left until a deadline (one-time codes, decision timeouts). Updates every second. */
export function Countdown({ until, onExpire, label, expiredLabel, warnBelow = 60, className }: CountdownProps) {
  const s = useUiStrings();
  const deadline = toMs(until);
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  const left = deadline - now;
  const expired = left <= 0;

  useEffect(() => {
    fired.current = false;
    setNow(Date.now());
  }, [deadline]);

  useEffect(() => {
    if (expired) {
      if (!fired.current) {
        fired.current = true;
        onExpire?.();
      }
      return;
    }
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expired, onExpire]);

  const tone = expired ? "danger" : left < warnBelow * 1000 ? "warn" : undefined;
  return (
    <span className={cx("pui-countdown", className)} role="timer" data-tone={tone}>
      <Timer aria-hidden="true" />
      {expired ? (
        <span>{expiredLabel ?? s.expired}</span>
      ) : (
        <span>
          {label ?? s.remaining} <b>{formatRemaining(left)}</b>
        </span>
      )}
    </span>
  );
}
