import { FileDiff } from "lucide-react";
import { useMemo } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./CodeDiff.css";

export type DiffOp = "eq" | "add" | "del";
export interface DiffLine {
  op: DiffOp;
  text: string;
}

/** Above this many cells the LCS table is skipped and the change shown as a full replacement. */
const MAX_CELLS = 250_000;

/** Line diff (LCS). `oldText` null = new file (every line added). Pure; exported for tests. */
export function diffLines(oldText: string | null, newText: string): DiffLine[] {
  const b = newText.split("\n");
  if (oldText === null) return b.map((text) => ({ op: "add", text }));
  const a = oldText.split("\n");
  // Trim the common prefix and suffix so the table only covers the changed middle.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const head: DiffLine[] = a.slice(0, start).map((text) => ({ op: "eq", text }));
  const tail: DiffLine[] = a.slice(endA).map((text) => ({ op: "eq", text }));
  const ma = a.slice(start, endA);
  const mb = b.slice(start, endB);
  const n = ma.length;
  const m = mb.length;
  let mid: DiffLine[];
  if (n * m > MAX_CELLS) {
    mid = [...ma.map((text) => ({ op: "del" as const, text })), ...mb.map((text) => ({ op: "add" as const, text }))];
  } else {
    // lcs[i][j] = LCS length of ma[i..] and mb[j..]
    const lcs: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--) lcs[i]![j] = ma[i] === mb[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
    mid = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (ma[i] === mb[j]) {
        mid.push({ op: "eq", text: ma[i]! });
        i++;
        j++;
      } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) mid.push({ op: "del", text: ma[i++]! });
      else mid.push({ op: "add", text: mb[j++]! });
    }
    while (i < n) mid.push({ op: "del", text: ma[i++]! });
    while (j < m) mid.push({ op: "add", text: mb[j++]! });
  }
  return [...head, ...mid, ...tail];
}

export interface CodeDiffProps {
  /** File path shown in the header. */
  path: string;
  /** Previous content; null = a new file. */
  oldText: string | null;
  newText: string;
  /** Unchanged lines kept around each change; longer unchanged runs collapse. */
  context?: number;
  /** Hide the header (when the surrounding card already names the file). */
  hideHeader?: boolean;
  className?: string;
}

type Row = { kind: "line"; line: DiffLine } | { kind: "gap"; count: number };

function collapse(lines: DiffLine[], context: number): Row[] {
  const keep = new Array<boolean>(lines.length).fill(false);
  lines.forEach((l, i) => {
    if (l.op === "eq") return;
    for (let k = Math.max(0, i - context); k <= Math.min(lines.length - 1, i + context); k++) keep[k] = true;
  });
  const rows: Row[] = [];
  let gap = 0;
  lines.forEach((line, i) => {
    if (keep[i]) {
      if (gap) rows.push({ kind: "gap", count: gap });
      gap = 0;
      rows.push({ kind: "line", line });
    } else gap++;
  });
  if (gap) rows.push({ kind: "gap", count: gap });
  return rows;
}

const SIGN: Record<DiffOp, string> = { add: "+", del: "−", eq: " " };

/** A file change from an agent tool call: path, +/− counts and a line diff with unchanged runs collapsed. */
export function CodeDiff({ path, oldText, newText, context = 3, hideHeader = false, className }: CodeDiffProps) {
  const s = useUiStrings();
  const lines = useMemo(() => diffLines(oldText, newText), [oldText, newText]);
  const rows = useMemo(() => collapse(lines, context), [lines, context]);
  const additions = lines.filter((l) => l.op === "add").length;
  const deletions = lines.filter((l) => l.op === "del").length;
  return (
    <figure className={cx("pui-codediff", className)}>
      {!hideHeader && (
        <figcaption className="pui-codediff__head">
          <FileDiff aria-hidden="true" />
          <span className="pui-codediff__path" title={path}>
            {path}
          </span>
          {oldText === null && <span className="pui-codediff__new">{s.newFile}</span>}
          <span className="pui-codediff__stat">
            <span data-tone="ok">+{additions}</span>
            <span data-tone="danger">−{deletions}</span>
          </span>
        </figcaption>
      )}
      <pre className="pui-codediff__body" aria-label={path}>
        {rows.map((r, i) =>
          r.kind === "gap" ? (
            <span key={i} className="pui-codediff__gap">
              ⋯ {s.unchangedLines(r.count)}
              {"\n"}
            </span>
          ) : (
            <span key={i} className="pui-codediff__line" data-op={r.line.op === "eq" ? undefined : r.line.op}>
              <span className="pui-codediff__sign">{SIGN[r.line.op]}</span>
              {r.line.text || " "}
              {"\n"}
            </span>
          ),
        )}
      </pre>
    </figure>
  );
}
