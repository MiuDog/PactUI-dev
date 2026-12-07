import type { ComponentMeta, PropSchema } from "@pactui/ui/meta";

export type Control =
  | { kind: "select"; name: string; options: string[]; description: string }
  | { kind: "toggle"; name: string; description: string }
  | { kind: "text"; name: string; description: string; multiline: boolean }
  | { kind: "number"; name: string; description: string };

/** Map a prop's JSON Schema to a playground control: enum → select, boolean → toggle, string → text, number → number. */
export function controlFor(name: string, p: PropSchema): Control | null {
  if (p.enum && p.enum.length) return { kind: "select", name, options: p.enum.map(String), description: p.description };
  if (p.type === "boolean") return { kind: "toggle", name, description: p.description };
  if (p.type === "string") return { kind: "text", name, description: p.description, multiline: typeof p.default === "string" && p.default.includes("\n") };
  if (p.type === "number") return { kind: "number", name, description: p.description };
  return null;
}

export function controlsFor(meta: ComponentMeta): Control[] {
  return Object.entries(meta.props.properties)
    .map(([name, p]) => controlFor(name, p))
    .filter((c): c is Control => c !== null);
}

/** Initial playground values: meta defaults, plus a readable sample for required strings. */
export function initialValues(meta: ComponentMeta): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(meta.props.properties)) {
    if (p.default !== undefined) out[name] = p.default;
    else if (meta.props.required.includes(name) && p.type === "string") out[name] = SAMPLE[name] ?? name;
    else if (meta.props.required.includes(name) && p.type === "number") out[name] = SAMPLE_NUM[name] ?? 1;
  }
  return out;
}

const SAMPLE: Record<string, string> = {
  label: "標籤",
  title: "標題",
  kindLabel: "權限",
  question: "Claude Code 要 push 到 feature/checkout，允許嗎？",
  caption: "Projects",
  name: "chiayu",
  content: "提示文字",
  text: "請 @小林 確認驗收條件。",
};
const SAMPLE_NUM: Record<string, number> = { number: 12, value: 58 };
