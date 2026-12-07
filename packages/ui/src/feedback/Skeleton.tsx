import type { CSSProperties } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Skeleton.css";

export interface SkeletonProps {
  /** text: line(s) of text; block: rectangle (card, image); circle: avatar. */
  variant?: "text" | "block" | "circle";
  width?: string;
  height?: string;
  /** Number of text lines (variant="text"). */
  lines?: number;
  /** When set, wraps in role=status with this visually hidden label (use once per region). */
  label?: string;
  className?: string;
}

const WIDTHS = ["92%", "78%", "86%", "64%", "72%"];

export function Skeleton({ variant = "text", width, height, lines = 1, label, className }: SkeletonProps) {
  const s = useUiStrings();
  const style: CSSProperties = { width, height };
  const body =
    variant === "text" ? (
      <span className="pui-skeleton__lines" aria-hidden="true">
        {Array.from({ length: lines }).map((_, i) => (
          <span key={i} className="pui-skeleton" data-variant="text" style={{ width: width ?? WIDTHS[i % WIDTHS.length], height }} />
        ))}
      </span>
    ) : (
      <span className="pui-skeleton" data-variant={variant} style={style} aria-hidden="true" />
    );
  if (label === undefined) return <span className={cx("pui-skeleton-root", className)}>{body}</span>;
  return (
    <span className={cx("pui-skeleton-root", className)} role="status" aria-live="polite">
      <span className="pui-visually-hidden">{label || s.loading}</span>
      {body}
    </span>
  );
}
