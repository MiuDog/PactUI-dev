import { lazy, Suspense } from "react";
import "./Markdown.css";

// The markdown pipeline (react-markdown + remark/rehype) is ~170 kB; load it only when something renders markdown.
const MarkdownRenderer = lazy(() => import("./MarkdownRenderer"));

/** Sanitised GitHub-flavoured markdown for messages and thoughts (no raw HTML). */
export interface MarkdownProps {
  /** Markdown source (GFM). Raw HTML is stripped. */
  children: string;
}

export function Markdown({ children }: MarkdownProps) {
  return (
    <Suspense fallback={<div className="pui-md pui-md-pending">{children}</div>}>
      <MarkdownRenderer>{children}</MarkdownRenderer>
    </Suspense>
  );
}
