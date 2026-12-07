import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "../actions/IconButton";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { useOptionalShell } from "./context";
import "./Sidebar.css";

export interface SidebarProps {
  /** Package name or current object, in font.display at 1.75em. */
  title: ReactNode;
  /** Small actions next to the title (rare; "new" actions belong in the stage header). */
  actions?: ReactNode;
  /** Usually a <SearchField>. */
  search?: ReactNode;
  /** Grouped lists: <SectionHeader> + <ListItem>. */
  children: ReactNode;
  /** Pinned bottom area. */
  footer?: ReactNode;
  className?: string;
}

/** Left sidebar content: title → optional search → grouped object lists (design-guidelines §3.1). */
export function Sidebar({ title, actions, search, children, footer, className }: SidebarProps) {
  const s = useUiStrings();
  const shell = useOptionalShell();
  return (
    <div className={cx("pui-sidebar", className)}>
      <div className="pui-sidebar__head">
        <h2 className="pui-sidebar__title">{title}</h2>
        {actions && <div className="pui-sidebar__actions">{actions}</div>}
        {shell?.sidebarOpen && (
          <IconButton className="pui-sidebar__close" label={s.close} icon={<X />} variant="ghost" size="sm" tooltip={false} onClick={shell.closeSidebar} />
        )}
      </div>
      {search && <div className="pui-sidebar__search">{search}</div>}
      <div className="pui-sidebar__body">{children}</div>
      {footer && <div className="pui-sidebar__footer">{footer}</div>}
    </div>
  );
}
