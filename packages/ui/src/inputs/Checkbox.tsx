import { Check, Minus } from "lucide-react";
import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "../internal/cx";
import "./Checkbox.css";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "checked"> {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Mixed state (some children checked). */
  indeterminate?: boolean;
}

export function Checkbox({ label, description, checked, onCheckedChange, indeterminate = false, className, id: idProp, disabled, ...rest }: CheckboxProps) {
  const auto = useId();
  const id = idProp ?? auto;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  const descId = description ? `${id}-desc` : undefined;
  return (
    <div className={cx("pui-checkbox", className)} data-disabled={disabled ? "" : undefined}>
      <span className="pui-checkbox__box-wrap">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          className="pui-checkbox__input"
          checked={checked}
          disabled={disabled}
          aria-describedby={descId}
          onChange={(e) => onCheckedChange(e.target.checked)}
          {...rest}
        />
        <span className="pui-checkbox__box" aria-hidden="true">
          {indeterminate ? <Minus /> : checked ? <Check /> : null}
        </span>
      </span>
      <span className="pui-checkbox__text">
        <label htmlFor={id} className="pui-checkbox__label">
          {label}
        </label>
        {description && (
          <span id={descId} className="pui-checkbox__desc">
            {description}
          </span>
        )}
      </span>
    </div>
  );
}
