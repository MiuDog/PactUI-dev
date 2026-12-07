import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "../internal/cx";
import { Tooltip } from "../feedback/Tooltip";
import "./IconButton.css";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  /** Required: icon-only buttons must have an accessible name (design-guidelines §5). */
  label: string;
  /** lucide-react icon element. */
  icon: ReactNode;
  variant?: "secondary" | "ghost" | "primary";
  size?: "md" | "sm";
  shape?: "square" | "round";
  /** Show the label as a tooltip on hover/focus. */
  tooltip?: boolean;
  /** Keyboard shortcut displayed in the tooltip. */
  shortcut?: string;
  /** Toggle buttons: sets aria-pressed. */
  pressed?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({
  label,
  icon,
  variant = "secondary",
  size = "md",
  shape = "square",
  tooltip = true,
  shortcut,
  pressed,
  className,
  type = "button",
  ref,
  ...rest
}: IconButtonProps) {
  const btn = (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      className={cx("pui-icon-button", className)}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      {...rest}
    >
      {icon}
    </button>
  );
  return tooltip ? (
    <Tooltip content={label} shortcut={shortcut}>
      {btn}
    </Tooltip>
  ) : (
    btn
  );
}
