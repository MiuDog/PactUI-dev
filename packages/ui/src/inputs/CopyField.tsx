import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./CopyField.css";

export interface CopyFieldProps {
  /** The exact text to copy (a command, a one-time code, a URL). */
  value: string;
  /** Accessible name, e.g. "配對指令". */
  label: string;
  /** Show the label above the field. */
  showLabel?: boolean;
  /** lg: a short code shown big (pairing code). */
  size?: "md" | "lg";
  /** Called after a successful copy. */
  onCopied?: () => void;
  className?: string;
}

async function writeClipboard(text: string, fallbackEl: HTMLElement | null): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to selection */
  }
  if (!fallbackEl) return false;
  const range = document.createRange();
  range.selectNodeContents(fallbackEl);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

/** Read-only text with a copy button: commands to paste in a terminal, one-time codes, tokens shown once. */
export function CopyField({ value, label, showLabel = false, size = "md", onCopied, className }: CopyFieldProps) {
  const s = useUiStrings();
  const codeRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  useEffect(() => setCopied(false), [value]);

  const copy = async () => {
    if (!(await writeClipboard(value, codeRef.current))) return;
    setCopied(true);
    onCopied?.();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={cx("pui-copy", className)} data-size={size}>
      {showLabel && <span className="pui-copy__label">{label}</span>}
      <div className="pui-copy__box">
        <code ref={codeRef} className="pui-copy__value" aria-label={label}>
          {value}
        </code>
        <button type="button" className="pui-copy__btn" onClick={() => void copy()} aria-label={`${s.copy}：${label}`} data-copied={copied ? "" : undefined}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span>{copied ? s.copied : s.copy}</span>
        </button>
      </div>
      <span className="pui-visually-hidden" role="status" aria-live="polite">
        {copied ? s.copied : ""}
      </span>
    </div>
  );
}
