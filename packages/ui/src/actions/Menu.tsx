import { DropdownMenu as DM } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import "./Menu.css";

export type MenuEntry =
  | {
      type?: "item";
      id: string;
      label: string;
      icon?: ReactNode;
      shortcut?: string;
      /** Destructive item: shown in color.danger. */
      danger?: boolean;
      disabled?: boolean;
      onSelect?: () => void;
    }
  | { type: "separator"; id: string }
  | { type: "label"; id: string; label: string };

export interface MenuProps {
  /** The trigger: a Button or IconButton. */
  trigger: ReactElement;
  items: MenuEntry[];
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  /** Accessible name of the menu (defaults to the trigger's name). */
  label?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Menu({ trigger, items, align = "end", side = "bottom", label, open, onOpenChange }: MenuProps) {
  return (
    <DM.Root open={open} onOpenChange={onOpenChange}>
      <DM.Trigger asChild>{trigger}</DM.Trigger>
      <DM.Portal>
        <DM.Content className="pui-menu" align={align} side={side} sideOffset={6} collisionPadding={8} aria-label={label}>
          {items.map((it) => {
            if (it.type === "separator") return <DM.Separator key={it.id} className="pui-menu__sep" />;
            if (it.type === "label")
              return (
                <DM.Label key={it.id} className="pui-menu__label">
                  {it.label}
                </DM.Label>
              );
            return (
              <DM.Item
                key={it.id}
                className="pui-menu__item"
                data-danger={it.danger || undefined}
                disabled={it.disabled}
                onSelect={it.onSelect}
              >
                {it.icon && <span className="pui-menu__icon">{it.icon}</span>}
                <span className="pui-menu__text">{it.label}</span>
                {it.shortcut && <span className="pui-menu__shortcut">{it.shortcut}</span>}
              </DM.Item>
            );
          })}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}
