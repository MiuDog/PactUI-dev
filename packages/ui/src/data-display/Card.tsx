import type { HTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "../internal/cx";
import "./Card.css";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card heading (one topic per card). */
  title?: ReactNode;
  /** Muted text next to the title (count, source). */
  subtitle?: ReactNode;
  /** Header actions (ghost buttons, menu). */
  actions?: ReactNode;
  /** padding: md (12px) default, sm for dense lists, none for media/tables. */
  padding?: "none" | "sm" | "md" | "lg";
  /** interactive cards highlight on hover; pass onClick and make the inner title a button/link for keyboard users. */
  interactive?: boolean;
  /** Selected state (e.g. the card shown in the inspector). */
  selected?: boolean;
  as?: "section" | "div" | "article" | "li";
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function Card({
  title,
  subtitle,
  actions,
  padding = "md",
  interactive = false,
  selected = false,
  as: As = "section",
  className,
  children,
  ref,
  ...rest
}: CardProps) {
  const Tag = As as "section";
  return (
    <Tag
      ref={ref}
      className={cx("pui-card", className)}
      data-padding={padding}
      data-interactive={interactive ? "" : undefined}
      data-selected={selected ? "" : undefined}
      {...rest}
    >
      {(title || actions) && (
        <header className="pui-card__header">
          {title && (
            <h3 className="pui-card__title">
              {title}
              {subtitle && <span className="pui-card__subtitle">{subtitle}</span>}
            </h3>
          )}
          {actions && <div className="pui-card__actions">{actions}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}
