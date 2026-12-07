import { Menu as MenuIcon, PanelRight } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "../actions/IconButton";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { useOptionalShell } from "./context";
import "./StageHeader.css";

export interface StageHeaderProps {
  title: ReactNode;
  /** Usually a <Breadcrumb>. */
  breadcrumb?: ReactNode;
  /** Right-side actions; at most one primary Button. */
  actions?: ReactNode;
  /** Extra content after the title (e.g. PresenceDots, RunStatus). */
  meta?: ReactNode;
  /** Shell-owned inspector toggle at the far right (hidden when the shell has no inspector). */
  inspectorToggle?: boolean;
  className?: string;
}

/** 60px stage header: [menu (narrow)] breadcrumb + title … actions [inspector toggle]. */
export function StageHeader({ title, breadcrumb, actions, meta, inspectorToggle = true, className }: StageHeaderProps) {
  const s = useUiStrings();
  const shell = useOptionalShell();
  const showMenu = shell?.hasSidebar && (shell.layout === "tablet" || shell.layout === "mobile");
  return (
    <header className={cx("pui-stage-header", className)}>
      {showMenu && (
        <IconButton
          label={s.openSidebar}
          icon={<MenuIcon />}
          variant="ghost"
          tooltip={false}
          aria-expanded={shell.sidebarOpen}
          onClick={shell.toggleSidebar}
        />
      )}
      <div className="pui-stage-header__titles">
        {breadcrumb && <div className="pui-stage-header__crumb">{breadcrumb}</div>}
        <h1 className="pui-stage-header__title">{title}</h1>
      </div>
      {meta && <div className="pui-stage-header__meta">{meta}</div>}
      <div className="pui-stage-header__grow" />
      {actions && <div className="pui-stage-header__actions">{actions}</div>}
      {inspectorToggle && shell?.hasInspector && (
        <IconButton
          className="pui-stage-header__insp"
          label={s.toggleInspector}
          icon={<PanelRight />}
          pressed={shell.inspectorVisible}
          onClick={shell.toggleInspector}
        />
      )}
    </header>
  );
}
