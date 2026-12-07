import type { KeyboardEvent, ReactNode } from "react";
import { cx } from "../internal/cx";
import "./Table.css";

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  /** Cell renderer; defaults to String(row[key]). */
  render?: (row: T) => ReactNode;
  align?: "start" | "end" | "center";
  /** CSS width, e.g. "30%" or "120px". */
  width?: string;
  /** Hidden in narrow containers (≤ 640px). */
  hideOnNarrow?: boolean;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Accessible caption (visually hidden unless showCaption). */
  caption: string;
  showCaption?: boolean;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  /** Rendered in place of rows when there are none (use EmptyState). */
  empty?: ReactNode;
  density?: "comfortable" | "compact";
  className?: string;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  caption,
  showCaption = false,
  onRowClick,
  selectedKey,
  empty,
  density = "comfortable",
  className,
}: TableProps<T>) {
  const onKey = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (onRowClick && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onRowClick(row);
    }
  };
  return (
    <div className={cx("pui-table-wrap", className)}>
      <table className="pui-table" data-density={density}>
        <caption className={showCaption ? "pui-table__caption" : "pui-visually-hidden"}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" style={{ width: c.width, textAlign: c.align }} data-narrow-hide={c.hideOnNarrow ? "" : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty ? (
            <tr>
              <td colSpan={columns.length} className="pui-table__empty">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const k = rowKey(row);
              return (
                <tr
                  key={k}
                  tabIndex={onRowClick ? 0 : undefined}
                  aria-selected={onRowClick ? selectedKey === k : undefined}
                  data-clickable={onRowClick ? "" : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={(e) => onKey(e, row)}
                >
                  {columns.map((c) => (
                    <td key={c.key} style={{ textAlign: c.align }} data-narrow-hide={c.hideOnNarrow ? "" : undefined}>
                      {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "")}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
