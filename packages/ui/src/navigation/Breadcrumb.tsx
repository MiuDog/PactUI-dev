import type { MouseEvent, ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Breadcrumb.css";

export interface BreadcrumbItem {
  label: ReactNode;
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

/** Path above a stage title, e.g. "新版結帳流程 / 設定". The last item is the current location. */
export function Breadcrumb({ items, className }: BreadcrumbProps) {
  const s = useUiStrings();
  return (
    <nav aria-label={s.breadcrumb} className={cx("pui-breadcrumb", className)}>
      <ol>
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i}>
              {!last && (it.href || it.onClick) ? (
                it.href ? (
                  <a href={it.href} onClick={it.onClick}>
                    {it.label}
                  </a>
                ) : (
                  <button type="button" onClick={it.onClick}>
                    {it.label}
                  </button>
                )
              ) : (
                <span aria-current={last ? "page" : undefined}>{it.label}</span>
              )}
              {!last && (
                <span className="pui-breadcrumb__sep" aria-hidden="true">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
