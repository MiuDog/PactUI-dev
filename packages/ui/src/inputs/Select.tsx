import { ChevronDown } from "lucide-react";
import { useId, type ReactNode, type Ref, type SelectHTMLAttributes } from "react";
import { cx } from "../internal/cx";
import "./field.css";
import "./Select.css";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value" | "className" | "size"> {
  label: string;
  hideLabel?: boolean;
  options: SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  hint?: ReactNode;
  error?: ReactNode;
  size?: "md" | "sm";
  className?: string;
  ref?: Ref<HTMLSelectElement>;
}

/** Native <select> styled with tokens: best keyboard, screen-reader and mobile behaviour for free. */
export function Select({
  label,
  hideLabel,
  options,
  value,
  onValueChange,
  hint,
  error,
  size = "md",
  className,
  id: idProp,
  ref,
  ...rest
}: SelectProps) {
  const auto = useId();
  const id = idProp ?? auto;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  return (
    <div className={cx("pui-field", className)} data-invalid={error ? "" : undefined}>
      <label htmlFor={id} className={cx("pui-field__label", hideLabel && "pui-visually-hidden")}>
        {label}
      </label>
      <div className="pui-select" data-size={size}>
        <select
          ref={ref}
          id={id}
          className="pui-select__control"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[errId, hintId].filter(Boolean).join(" ") || undefined}
          {...rest}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pui-select__chevron" aria-hidden="true" />
      </div>
      {error && (
        <div id={errId} className="pui-field__error">
          {error}
        </div>
      )}
      {hint && (
        <div id={hintId} className="pui-field__hint">
          {hint}
        </div>
      )}
    </div>
  );
}
