import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "../internal/cx";
import "./Button.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: the one main action of a zone; secondary: default; ghost: low emphasis; danger: destructive. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon (lucide-react element). */
  icon?: ReactNode;
  /** Trailing icon. */
  iconEnd?: ReactNode;
  /** Shows a spinner, disables the button and sets aria-busy. */
  loading?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  iconEnd,
  loading = false,
  fullWidth = false,
  disabled,
  className,
  children,
  type = "button",
  ref,
  ...rest
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx("pui-button", fullWidth && "pui-button--full", className)}
      data-variant={variant}
      data-size={size}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="pui-spinner" aria-hidden="true" /> : icon}
      {children !== undefined && <span className="pui-button__label">{children}</span>}
      {iconEnd}
    </button>
  );
}
