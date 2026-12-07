import ReactMarkdown from "react-markdown";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import "./Markdown.css";

interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
}

const MENTION_RE = /(@[^\s@，。、,.!?！？:：;；()（）]+)/g;

/** remark plugin: wrap "@Name" in <span class="pui-mention"> (yellow mention background). */
function remarkMentions() {
  const walk = (node: MdNode) => {
    if (!node.children) return;
    if (node.type === "code" || node.type === "inlineCode" || node.type === "link") return;
    const next: MdNode[] = [];
    for (const child of node.children) {
      if (child.type === "text" && child.value && MENTION_RE.test(child.value)) {
        MENTION_RE.lastIndex = 0;
        for (const part of child.value.split(MENTION_RE)) {
          if (!part) continue;
          if (part.startsWith("@") && part.length > 1)
            next.push({
              type: "mention",
              data: { hName: "span", hProperties: { className: ["pui-mention"] }, hChildren: [{ type: "text", value: part }] },
            });
          else next.push({ type: "text", value: part });
        }
      } else {
        walk(child);
        next.push(child);
      }
    }
    node.children = next;
  };
  return (tree: MdNode) => walk(tree);
}

const schema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    span: [...(defaultSchema.attributes?.span ?? []), ["className", "pui-mention"]],
  },
};

/** Sanitised GitHub-flavoured markdown for messages and thoughts (no raw HTML). */
export interface MarkdownRendererProps {
  /** Markdown source (GFM). Raw HTML is stripped. */
  children: string;
}

export default function MarkdownRenderer({ children }: MarkdownRendererProps) {
  return (
    <div className="pui-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMentions]}
        rehypePlugins={[[rehypeSanitize, schema]]}
        components={{
          a: ({ node: _n, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
