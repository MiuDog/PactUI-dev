import { useState, type HTMLAttributes } from "react";
import { cx } from "../internal/cx";
import "./Avatar.css";

export type AvatarKind = "person" | "worker";
export type AvatarSize = "xs" | "sm" | "md" | "lg";

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  /** person = round; worker = square on color.accent (design-guidelines §5). */
  kind?: AvatarKind;
  name: string;
  src?: string;
  size?: AvatarSize;
  /** Decorative avatars next to a visible name should be hidden from screen readers. */
  decorative?: boolean;
}

/** First visible character(s): CJK → first char; Latin → initials of first two words. */
export function initials(name: string): string {
  const n = name.trim();
  if (!n) return "?";
  const first = Array.from(n)[0]!;
  if (/[぀-鿿가-힯]/.test(first)) return first;
  const words = n.split(/[\s_-]+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]![0]! + words[1]![0]! : n.slice(0, 1);
  return letters.toUpperCase();
}

export function Avatar({ kind = "person", name, src, size = "sm", decorative = false, className, ...rest }: AvatarProps) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cx("pui-avatar", className)}
      data-kind={kind}
      data-size={size}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      title={decorative ? undefined : name}
      {...rest}
    >
      {src && !broken ? (
        <img src={src} alt="" onError={() => setBroken(true)} />
      ) : (
        <span className="pui-avatar__initials" aria-hidden="true">
          {initials(kind === "worker" ? name.replace(/\s*worker$/i, "") || name : name)}
        </span>
      )}
    </span>
  );
}
