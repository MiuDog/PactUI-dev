/**
 * The whole public contract, read from code: every protocol schema (as a named type), every route the
 * server registers (with the schema it actually parses, its success status and the role it checks),
 * the event types, and the roles table. Pages render from this; prose lives in docs/.
 */
import * as P from "@pactui/protocol";
import { z } from "zod";
import { ROUTE_FILES, serverRoutes, type Route } from "./extract.js";
import { DocsError, read, walk, type Loc } from "./source.js";

/* ---------- zod helpers ---------- */

export type Z = z.ZodType;
const def = (s: Z) => (s as unknown as { _zod: { def: Record<string, unknown> & { type: string } } })._zod.def;
export const kindOf = (s: Z) => def(s).type;

/** Peels optional / nullable / default wrappers; reports what was peeled. */
export function peel(s: Z): { inner: Z; optional: boolean; nullable: boolean; dflt: unknown; hasDefault: boolean } {
  let optional = false;
  let nullable = false;
  let dflt: unknown;
  let hasDefault = false;
  let cur = s;
  for (;;) {
    const d = def(cur);
    if (d.type === "optional") optional = true;
    else if (d.type === "nullable") nullable = true;
    else if (d.type === "default" || d.type === "prefault") {
      hasDefault = true;
      const v = d.defaultValue;
      dflt = typeof v === "function" ? (v as () => unknown)() : v;
    } else if (d.type === "readonly" || d.type === "catch" || d.type === "nonoptional") {
      /* transparent */
    } else if (d.type === "pipe") {
      // z.preprocess(fn, schema): the schema is `out`
      cur = (kindOf(d.in as Z) === "transform" ? d.out : d.in) as Z;
      continue;
    } else break;
    cur = d.innerType as Z;
  }
  return { inner: cur, optional, nullable, dflt, hasDefault };
}

export const shapeOf = (s: Z): Record<string, Z> | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "object" ? ((inner as unknown as { shape: Record<string, Z> }).shape ?? null) : null;
};
export const unionOptions = (s: Z): Z[] | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "union" ? (def(inner).options as Z[]) : null;
};
export const enumValues = (s: Z): string[] | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "enum" ? Object.values(def(inner).entries as Record<string, string>) : null;
};
export const arrayElement = (s: Z): Z | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "array" ? (def(inner).element as Z) : null;
};
export const recordValue = (s: Z): Z | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "record" ? (def(inner).valueType as Z) : null;
};
export const literalValues = (s: Z): unknown[] | null => {
  const inner = peel(s).inner;
  return kindOf(inner) === "literal" ? (def(inner).values as unknown[]) : null;
};

/* ---------- named types ---------- */

export interface TypeInfo {
  name: string;
  schema: Z;
  at: Loc;
  /** object | union | enum | string | … */
  kind: string;
}

const PROTO_FILES = walk("packages/protocol/src", [".ts"]).filter((f) => !f.endsWith(".test.ts"));
/** Runner ↔ server wire messages: internal, not part of the API a harness uses. */
export const INTERNAL_FILES = ["packages/protocol/src/runner-protocol.ts"];

function declaredAt(name: string): Loc | null {
  for (const file of PROTO_FILES) {
    const lines = read(file).split(/\r?\n/);
    const i = lines.findIndex((l) => new RegExp(`^export const ${name}\\b`).test(l));
    if (i >= 0) return { file, line: i + 1 };
  }
  return null;
}

/** Aliases (`export const TeamRole = WorkspaceRole`) are documented under the original. */
function aliasOf(name: string): string | null {
  for (const file of PROTO_FILES) {
    const m = new RegExp(`^export const ${name} = ([A-Z][A-Za-z]+);`, "m").exec(read(file));
    if (m) return m[1]!;
  }
  return null;
}

export const TYPES: TypeInfo[] = [];
export const INTERNAL_TYPES: TypeInfo[] = [];
export const ALIASES = new Map<string, string>();
for (const [name, v] of Object.entries(P)) {
  if (!(v instanceof z.ZodType)) continue;
  const alias = aliasOf(name);
  if (alias) {
    ALIASES.set(name, alias);
    continue;
  }
  const at = declaredAt(name);
  if (!at) throw new DocsError(`protocol export ${name}: declaration not found`);
  const info = { name, schema: v, at, kind: kindOf(peel(v).inner) };
  (INTERNAL_FILES.includes(at.file) ? INTERNAL_TYPES : TYPES).push(info);
}
TYPES.sort((a, b) => a.name.localeCompare(b.name));

/** Schema instance → its exported name (identity), for linking. */
export const NAME_OF = new Map<Z, string>(TYPES.map((t) => [t.schema, t.name]));
/** `page(X)` responses: `{ items: X[], nextCursor }`. */
export function pageItem(s: Z): Z | null {
  const sh = shapeOf(s);
  if (!sh || !sh.items || !("nextCursor" in sh)) return null;
  return arrayElement(sh.items);
}

/** Named types a schema references directly (one level, through wrappers, arrays, records, unions). */
export function refs(s: Z, seen = new Set<Z>(), top = true): Set<string> {
  const out = new Set<string>();
  const walkZ = (x: Z, isTop: boolean) => {
    if (seen.has(x)) return;
    seen.add(x);
    const name = NAME_OF.get(x);
    if (name && !isTop) {
      out.add(name);
      return;
    }
    const { inner } = peel(x);
    if (inner !== x) return walkZ(inner, isTop);
    const sh = shapeOf(x);
    if (sh) for (const f of Object.values(sh)) walkZ(f, false);
    for (const o of unionOptions(x) ?? []) walkZ(o, isTop);
    const el = arrayElement(x);
    if (el) walkZ(el, false);
    const rv = recordValue(x);
    if (rv) walkZ(rv, false);
  };
  walkZ(s, top);
  return out;
}

/* ---------- roles ---------- */

const ACCESS = "apps/server/src/core/access.ts";
export function roleTable(): { action: string; roles: string[]; comment: string; at: Loc }[] {
  const text = read(ACCESS);
  const block = /const ALLOWED: Record<WorkspaceAction, readonly WorkspaceRole\[\]> = \{([\s\S]*?)\};/.exec(text);
  if (!block) throw new DocsError(`${ACCESS}: ALLOWED not found`);
  const comments = new Map([...text.matchAll(/\| "([a-z_]+)"(?:;)? \/\/ (.+)/g)].map((m) => [m[1]!, m[2]!.trim()]));
  const base = text.slice(0, block.index).split("\n").length;
  return [...block[1]!.matchAll(/(\w+): \[([^\]]*)\]/g)].map((m) => ({
    action: m[1]!,
    roles: [...m[2]!.matchAll(/"([a-z]+)"/g)].map((r) => r[1]!),
    comment: comments.get(m[1]!) ?? "",
    at: { file: ACCESS, line: base + block[1]!.slice(0, m.index).split("\n").length - 1 },
  }));
}

/* ---------- routes with what their handlers do ---------- */

export interface ApiRoute extends Route {
  /** Key in ENDPOINTS, or null when the server has a route ENDPOINTS does not list. */
  key: string | null;
  /** Schema the handler parses the body with. */
  body: { name: string; schema: Z; exported: boolean } | null;
  query: { name: string; schema: Z; exported: boolean } | null;
  /** Declared response (ENDPOINTS `res`). */
  res: Z | null;
  status: number;
  /** Workspace action checked, found in the handler or the service method it calls. */
  perm: { action: string; at: Loc } | null;
  /** Pre-M2.5 `/teams` alias. */
  legacy: boolean;
  /** Body is a raw zip (or JSON packageBase64). */
  binary: boolean;
}

const SERVICE_FILES = [...walk("apps/server/src/core", [".ts"]), ...walk("apps/server/src/modules", [".ts"]), ...walk("apps/server/src/harness", [".ts"])];
const ACTIONS = /"(read|write_task|manage_project|manage_workspace|manage_members|run|manage_agents)"/;

/** Evaluates a route file's local `const X = z.object(...)` with zod and the protocol in scope. */
function localSchema(file: string, name: string): Z | null {
  const text = read(file);
  const m = new RegExp(`const ${name} = ([\\s\\S]*?);\\n`).exec(text);
  if (!m) return null;
  const scope: Record<string, unknown> = { ...P, z };
  try {
    return new Function(...Object.keys(scope), `return (${m[1]});`)(...Object.values(scope)) as Z;
  } catch (err) {
    throw new DocsError(`${file}: cannot evaluate ${name}: ${(err as Error).message}`);
  }
}

function resolveSchema(file: string, name: string): { name: string; schema: Z; exported: boolean } {
  const v = (P as Record<string, unknown>)[name];
  if (v instanceof z.ZodType) return { name: ALIASES.get(name) ?? name, schema: v, exported: true };
  const local = localSchema(file, name);
  if (!local) throw new DocsError(`${file}: schema ${name} not found`);
  return { name, schema: local, exported: false };
}

const OWNER: Record<string, string> = {
  mods: "apps/server/src/modules/module-services.ts",
  disp: "apps/server/src/core/dispatch-services.ts",
  agents: "apps/server/src/core/agent-services.ts",
  engine: "apps/server/src/harness/engine.ts",
  transfer: "apps/server/src/core/transfer.ts",
};
function methodPerm(obj: string, routeFile: string, name: string): { action: string; at: Loc } | null {
  const owner = obj === "svc" ? (routeFile.endsWith("workspace-routes.ts") ? "apps/server/src/core/core-services.ts" : "apps/server/src/core/services.ts") : OWNER[obj];
  return owner ? permIn(owner, name, 0) : null;
}

/** First role check in a method, following `this.helper(` calls two levels deep. */
function permIn(file: string, name: string, depth: number): { action: string; at: Loc } | null {
  const lines = read(file).split(/\r?\n/);
  const start = lines.findIndex((l) => new RegExp(`^  (?:private |public )?(?:async )?${name}\\(`).test(l));
  if (start < 0) return null;
  const helpers: string[] = [];
  for (let i = start; i < lines.length; i++) {
    if (i > start && (/^  (?:async |private |public |get )*[A-Za-z]+\(/.test(lines[i]!) || /^}/.test(lines[i]!))) break;
    const l = lines[i]!;
    if (i > start && /require\w*\(|loadRunFor\(/.test(l)) {
      const m = ACTIONS.exec(l);
      if (m) return { action: m[1]!, at: { file, line: i + 1 } };
    }
    if (i > start) for (const h of l.matchAll(/this\.(\w+)\(/g)) helpers.push(h[1]!);
  }
  if (depth >= 2) return null;
  for (const h of helpers) {
    const r = permIn(file, h, depth + 1);
    if (r) return r;
  }
  return null;
}

export function apiRoutes(): ApiRoute[] {
  const routes = serverRoutes();
  const eps = P.ENDPOINTS as Record<string, { method: string; path: string; req?: Z; res?: Z }>;
  const shapeKey = (m: string, p: string) => `${m} ${p.replace(/\{[^}]+\}/g, "{}")}`;
  const byShape = new Map(Object.entries(eps).map(([k, e]) => [shapeKey(e.method, e.path), k]));
  const out: ApiRoute[] = [];
  for (const r of routes) {
    const lines = read(r.at.file).split(/\r?\n/);
    const body: string[] = [];
    for (let i = r.at.line - 1; i < lines.length; i++) {
      const l = lines[i]!;
      if (i > r.at.line - 1 && /\bapp\.(get|post|put|patch|delete|route)\b/.test(l)) break;
      const indent = /^\s*/.exec(lines[r.at.line - 1]!)![0].length;
      if (i > r.at.line - 1 && new RegExp(`^ {${indent}}\\S`).test(l)) {
        if (/^\s*[})]/.test(l)) body.push(l);
        break;
      }
      body.push(l);
    }
    const text = body.join("\n");
    const pb = /parseInput\((\w+)(?:\.shape\.\w+)?, req\.body\)/.exec(text);
    const pq = /parseInput\((\w+), req\.query\)/.exec(text);
    const st = /reply\.code\((\d{3})\)/.exec(text);
    let perm: ApiRoute["perm"] = null;
    const direct = text.split("\n").findIndex((l) => /require(Workspace|Project|ScopeRead)\(/.test(l) && ACTIONS.test(l));
    if (direct >= 0) perm = { action: ACTIONS.exec(text.split("\n")[direct]!)![1]!, at: { file: r.at.file, line: r.at.line + direct } };
    else if (/requireScopeRead\(/.test(text)) perm = { action: "read", at: { file: r.at.file, line: r.at.line + text.split("\n").findIndex((l) => l.includes("requireScopeRead(")) } };
    else if (/readableRun\(req/.test(text)) perm = { action: "read", at: { file: r.at.file, line: lines.findIndex((l) => l.includes("const readableRun")) + 1 } };
    else {
      const call = /\b(svc|mods|disp|agents|engine|transfer)\.(\w+)\(/.exec(text);
      if (call) perm = methodPerm(call[1]!, r.at.file, call[2]!);
    }
    const key = byShape.get(shapeKey(r.method, r.path)) ?? null;
    // `/workspaces/{W}/…` routes ENDPOINTS still lists only under their `/teams/{T}/…` name
    const twin = key ?? (r.path.startsWith("/workspaces/") ? byShape.get(shapeKey(r.method, r.path.replace(/^\/workspaces\//, "/teams/"))) ?? null : null);
    const e = twin ? eps[twin]! : null;
    out.push({
      ...r,
      key,
      body: pb ? resolveSchema(r.at.file, pb[1]!) : null,
      query: pq ? resolveSchema(r.at.file, pq[1]!) : null,
      res: e?.res ?? null,
      status: st ? Number(st[1]) : 200,
      perm,
      legacy: r.path.startsWith("/teams") || r.path === "/projects/{projectId}/workspace",
      binary: /Buffer\.isBuffer\(req\.body\)/.test(text),
    });
  }
  return out;
}

export { ROUTE_FILES };
