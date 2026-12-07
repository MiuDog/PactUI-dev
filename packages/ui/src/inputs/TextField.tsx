import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from "react";
import { cx } from "../internal/cx";
import "./field.css";

interface FieldBase {
  /** Visible label (required for accessibility; use hideLabel to hide visually). */
  label: string;
  hideLabel?: boolean;
  /** Helper text under the field. */
  hint?: ReactNode;
  /** Error message; marks the field invalid. */
  error?: ReactNode;
  className?: string;
}

export type TextFieldProps = FieldBase &
  (
    | ({ multiline?: false; ref?: Ref<HTMLInputElement> } & Omit<InputHTMLAttributes<HTMLInputElement>, "className">)
    | ({ multiline: true; ref?: Ref<HTMLTextAreaElement> } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">)
  );

export function TextField(props: TextFieldProps) {
  const { label, hideLabel, hint, error, className, id: idProp, ...rest } = props;
  const auto = useId();
  const id = idProp ?? auto;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    className: "pui-field__control",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };
  return (
    <div className={cx("pui-field", className)} data-invalid={error ? "" : undefined}>
      <label htmlFor={id} className={cx("pui-field__label", hideLabel && "pui-visually-hidden")}>
        {label}
        {rest.required && <span className="pui-field__req" aria-hidden="true"> *</span>}
      </label>
      {props.multiline ? (
        <textarea {...common} {...(stripMultiline(rest) as TextareaHTMLAttributes<HTMLTextAreaElement>)} ref={props.ref} />
      ) : (
        <input {...common} {...(stripMultiline(rest) as InputHTMLAttributes<HTMLInputElement>)} ref={props.ref} />
      )}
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

function stripMultiline(r: Record<string, unknown>) {
  const { multiline: _m, ref: _r, ...out } = r;
  return out;
}
