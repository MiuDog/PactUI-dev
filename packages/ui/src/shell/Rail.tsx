import { createContext, useContext, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref } from "react";
import { cx } from "../internal/cx";
import { Tooltip } from "../feedback/Tooltip";
import "./Rail.css";

type Orientation = "vertical" | "horizontal";
const RailCtx = createContext<Orientation>("vertical");

export interface RailProps {
  /** Accessible name, e.g. "功能". */
  label: string;
  /** Top: logo and Team/Project switcher. Vertical only. */
  brand?: ReactNode;
  /** Bottom: settings, theme, account. Vertical only. */
  footer?: ReactNode;
  /** vertical: the desktop rail; horizontal: the mobile bottom tab bar (≤ 5 items). */
  orientation?: Orientation;
  children: ReactNode;
  className?: string;
}

/** Global navigation between packages. Owned by the shell; packages only declare icon, label and badge. */
export function Rail({ label, brand, footer, orientation = "vertical", children, className }: RailProps) {
  return (
    <RailCtx.Provider value={orientation}>
      <nav className={cx("pui-rail", className)} data-orientation={orientation} aria-label={label}>
        {orientation === "vertical" && brand && <div className="pui-rail__brand">{brand}</div>}
        <div className="pui-rail__items">{children}</div>
        {orientation === "vertical" && footer && (
          <>
            <div className="pui-rail__spacer" />
            <div className="pui-rail__footer">{footer}</div>
          </>
        )}
      </nav>
    </RailCtx.Provider>
  );
}

export interface RailItemProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onClick" | "aria-label"> {
  icon: ReactNode;
  /** Package name; tooltip on the vertical rail, caption in the bottom tab bar. */
  label: string;
  /** The current package (aria-current="page"). */
  active?: boolean;
  /** none | count | dot — manifest `rail.badge`. */
  badge?: number | "dot";
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  className?: string;
  ref?: Ref<HTMLElement>;
}

export function RailItem({ icon, label, active = false, badge, href, onClick, className, ref, ...rest }: RailItemProps) {
  const orientation = useContext(RailCtx);
  const badgeEl =
    badge === "dot" ? (
      <span className="pui-rail-item__dot" aria-hidden="true" />
    ) : badge ? (
      <span className="pui-rail-item__count" aria-hidden="true">
        {badge > 99 ? "99+" : badge}
      </span>
    ) : null;
  const a11yLabel = typeof badge === "number" && badge > 0 ? `${label}（${badge}）` : label;
  const content = (
    <>
      <span className="pui-rail-item__icon">{icon}</span>
      {orientation === "horizontal" && <span className="pui-rail-item__label">{label}</span>}
      {badgeEl}
    </>
  );
  const common = {
    ...rest,
    className: cx("pui-rail-item", className),
    "aria-current": active ? ("page" as const) : undefined,
    "aria-label": a11yLabel,
    onClick,
  };
  const el = href ? (
    <a {...common} href={href} ref={ref as Ref<HTMLAnchorElement>}>
      {content}
    </a>
  ) : (
    <button {...common} type="button" ref={ref as Ref<HTMLButtonElement>}>
      {content}
    </button>
  );
  return orientation === "vertical" ? (
    <Tooltip content={label} side="right">
      {el}
    </Tooltip>
  ) : (
    el
  );
}
