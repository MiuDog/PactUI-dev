/** Facts read from server and runner source (not exported as values, so they are parsed). */
import { DocsError, lineOf, read, walk, type Loc } from "./source.js";

/* ---------- HTTP routes the server actually registers ---------- */

export interface Route {
  method: string;
  /** With `{param}` placeholders, as in ENDPOINTS. */
  path: string;
  at: Loc;
}

export const ROUTE_FILES = ["apps/server/src/http/routes.ts", "apps/server/src/http/agent-routes.ts", "apps/server/src/http/workspace-routes.ts", "apps/server/src/http/admin-routes.ts"];

/** `app.get<…>("/x/:id", …)` and the `/${base}/…` loop in routes.ts / agent-routes.ts. */
export function serverRoutes(): Route[] {
  const out: Route[] = [];
  for (const file of ROUTE_FILES) {
    const lines = read(file).split(/\r?\n/);
    // `for (const base of ["workspaces", "teams"])` style loops
    const bases = /for \(const base of \[([^\]]+)\]/.exec(read(file))?.[1]?.match(/"([^"]+)"/g)?.map((s) => s.slice(1, -1)) ?? [];
    lines.forEach((l, i) => {
      const m = /\bapp\.(get|post|put|patch|delete)\b[^(]*\(\s*(["`])([^"`]+)\2/.exec(l);
      if (!m) return;
      const method = m[1]!.toUpperCase();
      const raw = m[3]!;
      const paths = raw.includes("${base}") ? bases.map((b) => raw.replace("${base}", b)) : [raw];
      for (const p of paths) out.push({ method, path: p.replace(/:([A-Za-z]+)/g, "{$1}"), at: { file, line: i + 1 } });
    });
  }
  if (out.length < 40) throw new DocsError(`only ${out.length} routes found; the route parser needs updating`);
  return out;
}

/** Path shape without parameter names, for comparing ENDPOINTS with the server. */
export const shape = (method: string, p: string) => `${method} ${p.replace(/\{[^}]+\}/g, "{}")}`;

/* ---------- MCP tools ---------- */

export interface McpToolSource {
  name: string;
  description: string;
  at: Loc;
}

const TOOLS_FILE = "apps/server/src/mcp/tools.ts";

export function mcpTools(): McpToolSource[] {
  const text = read(TOOLS_FILE);
  const out: McpToolSource[] = [];
  const re = /tool\(\s*"(pactui_[a-z_]+)",\s*("(?:[^"\\]|\\.)*"|`[^`]*`)/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const name = m[1]!;
    if (out.some((t) => t.name === name)) continue;
    const description = m[2]!.startsWith('"') ? (JSON.parse(m[2]!) as string) : m[2]!.slice(1, -1);
    out.push({ name, description, at: { file: TOOLS_FILE, line: text.slice(0, m.index).split("\n").length } });
  }
  return out;
}
export const MCP_ACTION_TOOLS_AT = (): Loc => ({ file: TOOLS_FILE, line: lineOf(TOOLS_FILE, "actions of attached modules") });

/* ---------- where each capability is checked ---------- */

/** Lines in server code (not the built-in manifests) that mention the capability literal. */
export function capabilityChecks(caps: readonly string[]): Map<string, Loc[]> {
  const files = walk("apps/server/src", [".ts"]).filter((f) => !f.endsWith("modules/builtin.ts"));
  const out = new Map<string, Loc[]>(caps.map((c) => [c, []]));
  for (const file of files) {
    read(file)
      .split(/\r?\n/)
      .forEach((l, i) => {
        if (l.trim().startsWith("//") || l.trim().startsWith("*")) return;
        for (const c of caps) if (l.includes(`"${c}"`)) out.get(c)!.push({ file, line: i + 1 });
      });
  }
  return out;
}

/* ---------- sandbox numbers ---------- */

const SANDBOX = "apps/server/src/modules/sandbox.ts";
const HARNESS = "apps/server/src/modules/harness-api.ts";

function num(file: string, re: RegExp, what: string): { value: number; at: Loc } {
  const text = read(file);
  const m = re.exec(text);
  if (!m) throw new DocsError(`${file}: ${what} not found`);
  return { value: Number(m[1]!.replace(/_/g, "")), at: { file, line: text.slice(0, m.index).split("\n").length } };
}

export function sandboxLimits() {
  return {
    hookTimeoutMs: num(SANDBOX, /readonly timeoutMs = ([\d_]+)/, "hook timeout"),
    loadTimeoutMs: num(SANDBOX, /runInContext\(context, \{ timeout: ([\d_]+) \}\)/, "load timeout"),
    recordsListMax: num(HARNESS, /Math\.min\(Number\(o\.limit \?\? (\d+)\)/, "records.list limit"),
  };
}

export const SOURCES = { SANDBOX, HARNESS, TOOLS_FILE };

/* ---------- which code reads a manifest field ---------- */

const USAGE_ROOTS = ["apps/server/src", "apps/web/src", "apps/runner/src"];
const usageFiles = () =>
  USAGE_ROOTS.flatMap((r) => walk(r, [".ts", ".tsx"])).filter(
    (f) => !/\.test\.tsx?$/.test(f) && !f.includes("/test/") && !f.includes("/i18n/") && !f.endsWith("modules/builtin.ts"),
  );

/** Code lines matching the needle (the manifest-reading code, not the schema). */
export function usage(needle: RegExp): Loc[] {
  const out: Loc[] = [];
  for (const file of usageFiles()) {
    read(file)
      .split(/\r?\n/)
      .forEach((l, i) => {
        const t = l.trim();
        if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
        if (needle.test(l)) out.push({ file, line: i + 1 });
      });
  }
  return out;
}
