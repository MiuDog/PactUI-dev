import { Search, X } from "lucide-react";
import type { InputHTMLAttributes, Ref } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./SearchField.css";

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "value"> {
  value: string;
  onValueChange: (value: string) => void;
  /** Accessible name; defaults to the placeholder or "搜尋". */
  label?: string;
  /** Optional shortcut hint shown on the right (e.g. "⌘K"). */
  shortcut?: string;
  ref?: Ref<HTMLInputElement>;
}

export function SearchField({ value, onValueChange, label, shortcut, placeholder, className, ref, ...rest }: SearchFieldProps) {
  const s = useUiStrings();
  return (
    <div className={cx("pui-search", className)}>
      <Search className="pui-search__icon" aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        className="pui-search__input"
        aria-label={label ?? placeholder ?? s.search}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.stopPropagation();
            onValueChange("");
          }
        }}
        {...rest}
      />
      {value ? (
        <button type="button" className="pui-search__clear" aria-label={s.clearSearch} onClick={() => onValueChange("")}>
          <X aria-hidden="true" />
        </button>
      ) : (
        shortcut && (
          <kbd className="pui-kbd" aria-hidden="true">
            {shortcut}
          </kbd>
        )
      )}
    </div>
  );
}
