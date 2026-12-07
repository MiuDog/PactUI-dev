import { Tabs as RT } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "../actions/IconButton";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { useOptionalShell } from "./context";
import "../navigation/Tabs.css";
import "./Inspector.css";

export interface InspectorTab {
  id: string;
  /** ≤ 6 CJK characters (manifest inspectorTabs rule). */
  label: string;
  content: ReactNode;
}

export interface InspectorProps {
  /** Title when there are no tabs (defaults to "詳情"). */
  title?: ReactNode;
  /** Tabs: whiteboard first (when installed), then the package's details, then panel tabs. */
  tabs?: InspectorTab[];
  value?: string;
  onValueChange?: (id: string) => void;
  /** Content when there are no tabs. */
  children?: ReactNode;
  /** Hide the close button (rare). */
  hideClose?: boolean;
  className?: string;
}

/** Inspector zone content: header (tabs or title + close) and a scrolling body of cards. */
export function Inspector({ title, tabs, value, onValueChange, children, hideClose = false, className }: InspectorProps) {
  const s = useUiStrings();
  const shell = useOptionalShell();
  const close = !hideClose && shell ? (
    <IconButton label={s.close} icon={<X />} variant="ghost" size="sm" tooltip={false} onClick={shell.hideInspector} />
  ) : null;

  if (tabs && tabs.length > 0) {
    return (
      <RT.Root className={cx("pui-inspector", className)} value={value} defaultValue={value === undefined ? tabs[0]!.id : undefined} onValueChange={onValueChange}>
        <div className="pui-inspector__head">
          <div className="pui-tabs" data-variant="segmented">
            <RT.List className="pui-tabs__list" aria-label={s.details}>
              {tabs.map((t) => (
                <RT.Trigger key={t.id} value={t.id} className="pui-tabs__trigger">
                  {t.label}
                </RT.Trigger>
              ))}
            </RT.List>
          </div>
          <div className="pui-inspector__grow" />
          {close}
        </div>
        {tabs.map((t) => (
          <RT.Content key={t.id} value={t.id} className="pui-inspector__body">
            {t.content}
          </RT.Content>
        ))}
      </RT.Root>
    );
  }
  return (
    <div className={cx("pui-inspector", className)}>
      <div className="pui-inspector__head">
        <h2 className="pui-inspector__title">{title ?? s.details}</h2>
        <div className="pui-inspector__grow" />
        {close}
      </div>
      <div className="pui-inspector__body">{children}</div>
    </div>
  );
}
