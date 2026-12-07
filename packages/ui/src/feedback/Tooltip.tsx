import { Tooltip as RT } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import "./Tooltip.css";

export interface TooltipProps {
  /** Short supplementary text. Never the only place important information lives. */
  content: ReactNode;
  /** The trigger: a single focusable element (button, link). */
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
  /** Delay before showing, in ms. */
  delay?: number;
  /** Optional keyboard shortcut shown after the text. */
  shortcut?: string;
}

export function Tooltip({ content, children, side = "top", delay = 400, shortcut }: TooltipProps) {
  return (
    <RT.Provider delayDuration={delay} skipDelayDuration={200}>
      <RT.Root>
        <RT.Trigger asChild>{children}</RT.Trigger>
        <RT.Portal>
          <RT.Content className="pui-tooltip" side={side} sideOffset={6} collisionPadding={8}>
            {content}
            {shortcut && <kbd className="pui-tooltip__kbd">{shortcut}</kbd>}
          </RT.Content>
        </RT.Portal>
      </RT.Root>
    </RT.Provider>
  );
}
