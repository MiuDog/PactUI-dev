import { Tabs as RT } from "radix-ui";
import type { ReactNode } from "react";
import { cx } from "../internal/cx";
import "./Tabs.css";

export interface TabItem {
  value: string;
  label: ReactNode;
  count?: number;
  disabled?: boolean;
  /** Panel content; omit to render panels yourself (or use Tabs only as a switcher). */
  content?: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** segmented: compact pill switcher (inspector tabs, view toggles); underline: page sections. */
  variant?: "segmented" | "underline";
  /** Accessible name of the tab list. */
  label: string;
  fullWidth?: boolean;
  className?: string;
}

export function Tabs({ items, value, defaultValue, onValueChange, variant = "segmented", label, fullWidth = false, className }: TabsProps) {
  const hasPanels = items.some((i) => i.content !== undefined);
  return (
    <RT.Root
      className={cx("pui-tabs", className)}
      data-variant={variant}
      value={value}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={onValueChange}
    >
      <RT.List className="pui-tabs__list" aria-label={label} data-full={fullWidth ? "" : undefined}>
        {items.map((it) => (
          <RT.Trigger key={it.value} value={it.value} disabled={it.disabled} className="pui-tabs__trigger">
            {it.label}
            {it.count !== undefined && <span className="pui-tabs__count">{it.count}</span>}
          </RT.Trigger>
        ))}
      </RT.List>
      {hasPanels &&
        items.map((it) => (
          <RT.Content key={it.value} value={it.value} className="pui-tabs__panel">
            {it.content}
          </RT.Content>
        ))}
    </RT.Root>
  );
}
