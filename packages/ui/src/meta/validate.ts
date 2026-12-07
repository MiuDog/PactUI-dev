import { TOKEN_DEFS } from "@pactui/tokens";
import { ComponentMetaSchema, type ComponentMeta } from "./schema";

export interface MetaProblem {
  id: string;
  message: string;
}

const TOKEN_PATHS = new Set(TOKEN_DEFS.map((d) => d.path));

/** Schema + cross-reference checks shared by catalog:build and the tests. */
export function validateMetas(metas: readonly unknown[]): MetaProblem[] {
  const problems: MetaProblem[] = [];
  const parsed: ComponentMeta[] = [];
  metas.forEach((raw, i) => {
    const r = ComponentMetaSchema.safeParse(raw);
    const id = (raw as { id?: string })?.id ?? `#${i}`;
    if (!r.success) {
      for (const issue of r.error.issues) problems.push({ id, message: `${issue.path.join(".") || "(root)"}: ${issue.message}` });
    } else parsed.push(r.data);
  });

  const ids = new Set<string>();
  const names = new Set<string>();
  for (const m of parsed) {
    if (ids.has(m.id)) problems.push({ id: m.id, message: "duplicate id" });
    if (names.has(m.name)) problems.push({ id: m.id, message: `duplicate name ${m.name}` });
    ids.add(m.id);
    names.add(m.name);
  }
  for (const m of parsed) {
    for (const rel of m.related) if (!ids.has(rel)) problems.push({ id: m.id, message: `related id "${rel}" does not exist` });
    for (const t of m.tokens) if (!TOKEN_PATHS.has(t)) problems.push({ id: m.id, message: `token "${t}" is not in TOKEN_DEFS` });
    for (const req of m.props.required)
      if (!(req in m.props.properties)) problems.push({ id: m.id, message: `required prop "${req}" is not described` });
    for (const [name, p] of Object.entries(m.props.properties))
      if (p.enum && p.default !== undefined && !p.enum.includes(p.default as string))
        problems.push({ id: m.id, message: `prop "${name}" default is not one of its enum values` });
  }
  return problems;
}
