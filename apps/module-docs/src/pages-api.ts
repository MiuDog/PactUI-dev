/**
 * Pages for people building on the workspace: guides, the REST reference by function, one page per
 * protocol type, the event catalogue, realtime, and what is planned. Facts come from catalog.ts; words
 * from docs/.
 */
import * as P from "@pactui/protocol";
import { z } from "zod";
import { CAPABILITY_DOCS, CORE_KIND_DOCS, ERROR_DOCS, FIELD_DOCS } from "./content.js";
import {
  ALIASES,
  INTERNAL_TYPES,
  NAME_OF,
  TYPES,
  apiRoutes,
  arrayElement,
  enumValues,
  kindOf,
  literalValues,
  pageItem,
  peel,
  recordValue,
  refs,
  roleTable,
  shapeOf,
  unionOptions,
  type ApiRoute,
  type TypeInfo,
  type Z,
} from "./catalog.js";
import { API_GROUPS, ENDPOINT_DOCS } from "./docs/endpoints.js";
import { EVENT_DOCS, EVENT_DOMAINS } from "./docs/events.js";
import { FIELD_DOCS_BY_TYPE, FIELD_GENERIC } from "./docs/fields.js";
import { PLANNED } from "./docs/planned.js";
import { ENUM_DOCS, TYPE_DOCS, TYPE_GROUPS } from "./docs/types.js";
import { mcpTools } from "./extract.js";
import { code, constraints, esc, h2, h3, jsonSchema, md, member, memberIndex, names, note, p, pin, table, tag, typeSummary, ul, type Page, type Param } from "./html.js";
import { problems } from "./pages.js";
import { loc, read, type Loc } from "./source.js";

type JS = Record<string, unknown>;
const PROTO_API = "packages/protocol/src/api.ts";

/* ---------- facts computed once ---------- */

export const ROUTES: ApiRoute[] = apiRoutes().map((r) => ({ ...r, path: r.path.replace(/^\/(workspaces|teams)\/\{id\}/, "/$1/{workspaceId}") }));
const LIVE = ROUTES.filter((r) => !r.legacy);
const routeKey = (r: ApiRoute) => `${r.method} ${r.path}`;
const routeAnchor = (r: ApiRoute) => `${r.method.toLowerCase()}-${r.path.replace(/[{}]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
export const routeHref = (r: ApiRoute) => `api-${ENDPOINT_DOCS[routeKey(r)]?.group ?? "legacy"}.html#${routeAnchor(r)}`;

const TYPE_BY_NAME = new Map(TYPES.map((t) => [t.name, t]));
const PUBLIC_ROUTES = (() => {
  const m = /const PUBLIC = new Set\(\[([^\]]+)\]\)/.exec(read("apps/server/src/app.ts"));
  return new Set([...(m?.[1] ?? "").matchAll(/\$\{API_BASE\}(\/[a-z/]+)/g)].map((x) => x[1]!));
})();
const ROLES = roleTable();

/* ---------- type rendering ---------- */

export const typeLink = (name: string) => `<a class="tl" href="type-${esc(name)}.html"><code>${esc(name)}</code></a>`;

/** A compact, linked type expression for a zod schema. */
export function ty(s: Z, top = false): string {
  const name = NAME_OF.get(s);
  if (name && !top) return typeLink(name);
  const pe = peel(s);
  if (pe.inner !== s) {
    const inner = ty(pe.inner);
    return pe.nullable ? `${inner} | null` : inner;
  }
  const k = kindOf(s);
  const en = enumValues(s);
  if (en) return en.length > 6 ? `<span title="${esc(en.join(", "))}">${en.length} 個值之一</span>` : en.map((v) => `<code>"${esc(v)}"</code>`).join(" | ");
  const lit = literalValues(s);
  if (lit) return lit.map((v) => `<code>${esc(JSON.stringify(v))}</code>`).join(" | ");
  const el = arrayElement(s);
  if (el) {
    const inner = ty(el);
    return /\|/.test(inner) && !NAME_OF.get(el) ? `(${inner})[]` : `${inner}[]`;
  }
  const rv = recordValue(s);
  if (rv) return `Record&lt;string, ${ty(rv)}&gt;`;
  const opts = unionOptions(s);
  if (opts) return opts.map((o) => ty(o)).join(" | ");
  if (k === "object") return "object";
  if (k === "unknown" || k === "any") return "any";
  if (k === "string" || k === "number" || k === "boolean" || k === "int") return esc(typeSummary(jsonSchema(s)));
  return esc(k);
}

const consOf = (s: Z) => {
  try {
    return constraints(jsonSchema(s));
  } catch {
    return "";
  }
};

/** Field description: module types from content.ts, then `Type.path`, then the generic name. */
function fieldDoc(type: string, path: string, leaf: string, required: boolean): string {
  const mod = FIELD_DOCS[`${type}.${path}`];
  if (mod) return mod.text;
  const d = FIELD_DOCS_BY_TYPE[`${type}.${path}`] ?? FIELD_GENERIC[leaf];
  if (d === undefined && required) problems.push(`docs/fields.ts: 缺少 ${type}.${path}（或通用的 ${leaf}）`);
  return d ?? "";
}
const usedDocKeys = new Set<string>();

interface Row {
  path: string;
  schema: Z;
  required: boolean;
  depth: number;
}

/** Fields of an object schema, with inline nested objects expanded one level. */
function rows(s: Z): Row[] {
  const out: Row[] = [];
  const sh = shapeOf(s) ?? {};
  for (const [k, f] of Object.entries(sh)) {
    const pe = peel(f);
    out.push({ path: k, schema: f, required: !pe.optional && !pe.hasDefault, depth: 0 });
    if (NAME_OF.has(f) || NAME_OF.has(pe.inner)) continue;
    const el = arrayElement(f);
    const nested = el && !NAME_OF.has(el) && !NAME_OF.has(peel(el).inner) ? shapeOf(el) : !el ? (kindOf(pe.inner) === "object" ? shapeOf(pe.inner) : null) : null;
    if (nested) for (const [c, cf] of Object.entries(nested)) out.push({ path: `${k}.${c}`, schema: cf, required: !peel(cf).optional && !peel(cf).hasDefault, depth: 1 });
  }
  return out;
}

/** Request-side types mark required fields; response-side types mark fields that may be absent. */
const isInput = (type: string) => /Request$|Query$|^ModuleManifest$|^InterfaceContribution$|^CollectionDecl$|^ActionDecl$|^FieldRead$|^ClientMessage$/.test(type);
const presence = (type: string, r: Row) =>
  isInput(type) ? (r.required ? ` ${tag("必填", "accent")}` : "") : !r.required && !peel(r.schema).hasDefault ? ` ${tag("可能沒有", "mute")}` : "";

function fieldTable(type: string, s: Z, withUse: boolean, usage?: (path: string) => string): string {
  const rs = rows(s);
  return table(
    ["欄位", "型別", "限制", "說明", ...(withUse ? ["讀取這個欄位的程式（自動掃描）"] : [])],
    rs.map((r) => {
      const leaf = r.path.split(".").pop()!;
      const key = `${type}.${r.path}`;
      usedDocKeys.add(key);
      return [
        `<code class="k${r.depth ? " sub" : ""}">${esc(r.depth ? `└ ${leaf}` : r.path)}</code>${presence(type, r)}`,
        `<span class="ty">${ty(r.schema)}</span>`,
        consOf(r.schema),
        md(fieldDoc(type, r.path, leaf, true)),
        ...(withUse ? [usage ? usage(r.path) : ""] : []),
      ];
    }),
    "fields",
  );
}

/** Default value of a field, when the schema has one. */
function defaultOf(s: Z): string | null {
  try {
    const d = (jsonSchema(s) as { default?: unknown }).default;
    return d === undefined ? null : JSON.stringify(d);
  } catch {
    return null;
  }
}

const anchorOf = (path: string) => `p-${path.replace(/[^a-zA-Z0-9]+/g, "-")}`;

/** Properties of an object type, one entry each (name, `name?: Type;`, text, 型別, notes). */
export function propertyEntries(type: string, s: Z, usage?: (path: string) => string, docOf?: (path: string, leaf: string) => string): string {
  const rs = rows(s);
  const index = memberIndex(rs.map((r) => ({ name: r.path, id: anchorOf(r.path) })));
  const entries = rs.map((r) => {
    const leaf = r.path.split(".").pop()!;
    usedDocKeys.add(`${type}.${r.path}`);
    const optional = !r.required;
    const def = peel(r.schema).hasDefault ? defaultOf(r.schema) : null;
    const input = isInput(type);
    const notes: string[] = [];
    if (input) notes.push(r.required ? "必填。" : def !== null ? `可省略，省略時是 \`${def}\`。` : "可省略。");
    else if (optional && !peel(r.schema).hasDefault) notes.push("可能沒有這個欄位。");
    const cons = consOf(r.schema);
    if (cons) notes.push(`<span>限制：${cons}</span>`);
    const use = usage?.(r.path);
    if (use) notes.push(`<span>讀取這個欄位的程式：${use}</span>`);
    return member({
      id: anchorOf(r.path),
      name: r.path,
      sig: [`${esc(r.path.split(".").pop()!)}${optional ? "?" : ""}: ${ty(r.schema)};`],
      text: docOf ? docOf(r.path, leaf) : fieldDoc(type, r.path, leaf, true),
      type: `<span class="ty">${ty(r.schema)}</span>`,
      notes,
    });
  });
  return index + entries.join("\n");
}

/** Parameters for a call: one per field of an object schema (nested fields under their parent). */
export function paramsOf(owner: string, s: Z, docOf?: (path: string, leaf: string) => string): Param[] {
  const rs = rows(s);
  const top = rs.filter((r) => r.depth === 0);
  const sub = (k: string): Param[] =>
    rs
      .filter((r) => r.depth === 1 && r.path.startsWith(`${k}.`))
      .map((r) => ({ name: r.path.split(".").pop()!, type: ty(r.schema), optional: !r.required, text: (docOf ?? ((pa, l) => fieldDoc(owner, pa, l, false)))(r.path, r.path.split(".").pop()!) + (consOf(r.schema) ? `（${stripTags(consOf(r.schema))}）` : "") }));
  return top.map((r) => {
    const kids = sub(r.path);
    const text = (docOf ?? ((pa, l) => fieldDoc(owner, pa, l, false)))(r.path, r.path);
    const cons = consOf(r.schema);
    return {
      name: r.path,
      type: ty(r.schema),
      optional: !r.required,
      text: text + (cons ? `（${stripTags(cons)}）` : ""),
      more: kids.length ? `<ul class="params">${kids.map((k) => `<li><b>${esc(k.name)}${k.optional ? "?" : ""}</b>：<i class="ty">${k.type}</i>${k.text ? `<div class="pd">${md(k.text)}</div>` : ""}</li>`).join("")}</ul>` : undefined,
    };
  });
}
export const paramList = (ps: Param[]) =>
  `<ul class="params plain">${ps.map((k) => `<li><b>${esc(k.name)}${k.optional ? "?" : ""}</b>：<i class="ty">${k.type}</i>${k.text ? `<div class="pd">${md(k.text)}</div>` : ""}${k.more ?? ""}</li>`).join("")}</ul>`;
const stripTags = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"');

/** Plain table for local (server-only) schemas and payloads: docs are best-effort. */
function looseTable(owner: string, s: Z, input = !owner.startsWith("event:")): string {
  const opts = unionOptions(s);
  if (opts) return opts.map((o, i) => `<p class="src">形式 ${i + 1}</p>` + looseTable(owner, o, input)).join("");
  return table(
    ["欄位", "型別", "限制", "說明"],
    rows(s).map((r) => {
      const leaf = r.path.split(".").pop()!;
      return [
        `<code class="k${r.depth ? " sub" : ""}">${esc(r.depth ? `└ ${leaf}` : r.path)}</code>${input ? (r.required ? ` ${tag("必填", "accent")}` : "") : !r.required && !peel(r.schema).hasDefault ? ` ${tag("可能沒有", "mute")}` : ""}`,
        `<span class="ty">${ty(r.schema)}</span>`,
        consOf(r.schema),
        md(FIELD_DOCS_BY_TYPE[`${owner}.${r.path}`] ?? FIELD_GENERIC[leaf] ?? ""),
      ];
    }),
    "fields",
  );
}

/* ---------- where types are used ---------- */

const reqUse = new Map<string, ApiRoute[]>();
const resUse = new Map<string, ApiRoute[]>();
const typeUse = new Map<string, Set<string>>();
const eventUse = new Map<string, string[]>();
const add = <V>(m: Map<string, V[]>, k: string, v: V) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);

for (const r of LIVE) {
  for (const s of [r.body?.schema, r.query?.schema]) {
    if (!s) continue;
    const n = NAME_OF.get(s) ?? (r.body?.exported && s === r.body.schema ? r.body.name : null);
    if (n) add(reqUse, n, r);
    for (const x of refs(s)) add(reqUse, x, r);
  }
  if (r.res) {
    const item = pageItem(r.res);
    const n = NAME_OF.get(r.res) ?? (item ? NAME_OF.get(item) : undefined);
    if (n) add(resUse, n, r);
    for (const x of refs(item ?? r.res)) if (x !== n) add(resUse, x, r);
  }
}
for (const t of TYPES) for (const x of refs(t.schema)) (typeUse.get(x) ?? typeUse.set(x, new Set()).get(x)!).add(t.name);
for (const [ev, s] of Object.entries(P.EventSchemas as Record<string, Z>)) for (const x of refs(s, new Set(), false)) add(eventUse, x, ev);

/* ---------- type pages ---------- */

const groupOfType = (t: TypeInfo) => TYPE_DOCS[t.name]?.group ?? "misc";
const groupTitle = (id: string) => TYPE_GROUPS.find((g) => g.id === id)?.title ?? id;

function enumTable(t: TypeInfo, values: string[]): string {
  const docs: Record<string, string> =
    t.name === "ErrorCode" ? ERROR_DOCS : t.name === "Capability" ? CAPABILITY_DOCS : t.name === "CoreKind" ? CORE_KIND_DOCS : (ENUM_DOCS[t.name] ?? {});
  if (!["ErrorCode", "Capability", "CoreKind"].includes(t.name)) {
    for (const v of values) if (!(v in docs)) problems.push(`docs/types.ts: ENUM_DOCS.${t.name} 缺少 ${v}`);
    for (const k of Object.keys(docs)) if (!values.includes(k)) problems.push(`docs/types.ts: ENUM_DOCS.${t.name}.${k} 已不在程式裡`);
  }
  return table(
    ["值", "意思", ...(t.name === "ErrorCode" ? ["HTTP"] : [])],
    values.map((v) => [`<code class="k">${esc(v)}</code>`, md(docs[v] ?? ""), ...(t.name === "ErrorCode" ? [String(P.ERROR_STATUS[v as P.ErrorCode])] : [])]),
  );
}

/** Enum values as constants: `"value"`, what it means, and (for error codes) the HTTP status. */
export function enumEntries(t: TypeInfo, values: string[]): string {
  const docs: Record<string, string> =
    t.name === "ErrorCode" ? ERROR_DOCS : t.name === "Capability" ? CAPABILITY_DOCS : t.name === "CoreKind" ? CORE_KIND_DOCS : (ENUM_DOCS[t.name] ?? {});
  if (!["ErrorCode", "Capability", "CoreKind"].includes(t.name)) {
    for (const v of values) if (!(v in docs)) problems.push(`docs/types.ts: ENUM_DOCS.${t.name} 缺少 ${v}`);
    for (const k of Object.keys(docs)) if (!values.includes(k)) problems.push(`docs/types.ts: ENUM_DOCS.${t.name}.${k} 已不在程式裡`);
  }
  const id = (v: string) => `v-${v.replace(/[^a-zA-Z0-9]+/g, "-")}`;
  return (
    memberIndex(values.map((v) => ({ name: v, id: id(v) }))) +
    values
      .map((v) =>
        member({
          id: id(v),
          name: v,
          sig: [`${esc(t.name)}: <span class="ty">"${esc(v)}"</span>`],
          text: docs[v] ?? "",
          notes: t.name === "ErrorCode" ? [`HTTP 狀態 ${P.ERROR_STATUS[v as P.ErrorCode]}。`] : [],
        }),
      )
      .join("\n")
  );
}

function transitions(): string {
  const st = P.TaskStatus.options;
  return table(
    ["從＼到", ...st.map((s) => `<code>${s}</code>`)],
    st.map((from) => [`<code class="k">${from}</code>`, ...st.map((to) => (P.TASK_TRANSITIONS[from].includes(to) ? "✓" : ""))]),
    "matrix",
  );
}

function usedBy(name: string): string {
  const out: string[] = [];
  const rq = [...new Set(reqUse.get(name) ?? [])];
  const rs = [...new Set(resUse.get(name) ?? [])];
  const ep = (r: ApiRoute) => `<li><a href="${routeHref(r)}"><span class="m m-${r.method.toLowerCase()}">${r.method}</span> <code class="path">${esc(r.path)}</code></a></li>`;
  if (rq.length) out.push(h3("請求用到它的端點"), `<ul class="eps">${rq.map(ep).join("")}</ul>`);
  if (rs.length) out.push(h3("回應用到它的端點"), `<ul class="eps">${rs.map(ep).join("")}</ul>`);
  const tu = [...(typeUse.get(name) ?? [])].filter((n) => n !== name).sort();
  if (tu.length) out.push(h3("引用它的型別"), `<p class="kw">${tu.map(typeLink).join(" ")}</p>`);
  const ev = eventUse.get(name) ?? [];
  if (ev.length) out.push(h3("出現在這些事件"), `<p class="kw">${ev.map((e) => `<a href="${eventHref(e)}"><code>${esc(e)}</code></a>`).join(" ")}</p>`);
  const aliases = [...ALIASES].filter(([, v]) => v === name).map(([k]) => k);
  if (aliases.length) out.push(h3("別名"), p(`${aliases.map((a) => `\`${a}\``).join("、")} 和它是同一個 schema。`));
  return out.length ? h2("used", "在哪裡用到") + out.join("\n") : "";
}

/** Per-type extra notes (planned fields, transitions, guides). */
function extras(name: string): string {
  const out: string[] = [];
  if (name === "TaskStatus") out.push(h2("transitions", "允許的狀態轉換"), transitions(), `<p class="src">出處：${pin(loc("packages/protocol/src/task-transitions.ts", "export const TASK_TRANSITIONS"))}</p>`);
  const plannedFor = (field: "manifestField" | "actionField") =>
    PLANNED.flatMap((d) => d.items.filter((i) => i.probe && field in i.probe).map((i) => `**${d.id}**：${i.what}`));
  if (name === "ModuleManifest") {
    const items = plannedFor("manifestField");
    if (items.length) out.push(`<div class="planned"><div class="planned-head">規劃中（尚未實作，見 <a href="planned.html">規劃中</a>）</div><ul>${items.map((i) => `<li>${md(i)}</li>`).join("")}</ul></div>`);
  }
  if (name === "ActionDecl") {
    const items = plannedFor("actionField");
    if (items.length) out.push(`<div class="planned"><div class="planned-head">規劃中（尚未實作）</div><ul>${items.map((i) => `<li>${md(i)}</li>`).join("")}</ul></div>`);
  }
  if (name === "InterfaceContribution") out.push(`<div class="planned"><div class="planned-head">規劃中（D-0031）</div>${md("`stage`、`sidebar` 會改成宣告式視圖，stage 也可以是 iframe app；見 [規劃中](planned.html)。")}</div>`);
  if (name === "LlmCompleteRequest") out.push(p("完整流程見 [取得核心能力](guide-core.html#llm)。"));
  if (name === "WorkspaceContext") out.push(p("怎麼用見 [給 harness 開發者](guide-harness.html)。"));
  if (name === "EventEnvelopeBase") out.push(p("讀取與訂閱見 [事件與即時](realtime.html)。"));
  return out.join("\n");
}

export function typePage(t: TypeInfo): Page {
  const doc = TYPE_DOCS[t.name];
  if (!doc) problems.push(`docs/types.ts: TYPE_DOCS 缺少 ${t.name}`);
  const s = t.schema;
  const body: string[] = [];
  body.push(`<p class="src">定義：${pin(t.at)}</p>`);
  const en = enumValues(s);
  const opts = unionOptions(s);
  const sh = shapeOf(s);
  const isModuleType = Object.keys(FIELD_DOCS).some((k) => k.startsWith(`${t.name}.`));
  if (en) body.push(h2("constants", "常數"), enumEntries(t, en));
  else if (sh) {
    body.push(h2("properties", "屬性"));
    body.push(
      propertyEntries(
        t.name,
        s,
        isModuleType
          ? (path) => {
              const d = FIELD_DOCS[`${t.name}.${path}`];
              if (!d) return "";
              if (d.use === null) return "由 schema 驗證，沒有另外讀取。";
              const used = usageOf(d.use);
              return used.length ? used.slice(0, 2).map((l) => pin(l)).join(" ") + (used.length > 2 ? ` <span class="more">另 ${used.length - 2} 處</span>` : "") : tag("目前沒有程式讀取", "warn");
            }
          : undefined,
      ),
    );
  } else if (opts) {
    body.push(h2("variants", "形式"));
    opts.forEach((o, i) => {
      const osh = shapeOf(o);
      const named = NAME_OF.get(o);
      const disc = osh ? Object.entries(osh).find(([, f]) => literalValues(f)) : undefined;
      const label = named ? typeLink(named) : disc ? `<code>${esc(disc[0])}: ${esc(JSON.stringify(literalValues(disc[1])![0]))}</code>` : `形式 ${i + 1}`;
      body.push(`<h3>${label}</h3>`);
      if (named) body.push(p(TYPE_DOCS[named]?.text ?? ""));
      else if (osh) body.push(paramList(paramsOf(t.name, o)));
      else body.push(`<p><span class="ty">${ty(o)}</span> ${consOf(o)}</p>`);
    });
  } else {
    body.push(h2("shape", "定義"), `<p class="sigline"><code>type ${esc(t.name)} = ${ty(s, true)}</code></p>`, consOf(s) ? `<p class="cons">限制：${consOf(s)}</p>` : "");
  }
  body.push(extras(t.name));
  body.push(usedBy(t.name));
  let js = "";
  try {
    js = JSON.stringify(z.toJSONSchema(s, { io: "input", unrepresentable: "any" }), null, 2);
  } catch {
    js = "";
  }
  if (js) body.push(`<details class="js"><summary>JSON Schema（請求方向，預設值的欄位可省略）</summary>${code(js, "json")}</details>`);
  return { slug: `type-${t.name}`, title: t.name, group: `型別 · ${groupTitle(groupOfType(t))}`, lead: doc?.text ?? "", body: body.join("\n") };
}

let usageCache: Map<string, Loc[]> | null = null;
let usageFn: ((re: RegExp) => Loc[]) | null = null;
export const setUsage = (fn: (re: RegExp) => Loc[]) => (usageFn = fn);
function usageOf(re: RegExp): Loc[] {
  usageCache ??= new Map();
  const k = re.source;
  if (!usageCache.has(k)) usageCache.set(k, usageFn ? usageFn(re) : []);
  return usageCache.get(k)!;
}

const kindLabel = (t: TypeInfo) => ({ object: "物件", enum: "列舉", union: "聯集", string: "字串" })[t.kind] ?? t.kind;

/* ---------- REST pages ---------- */

const permCell = (r: ApiRoute) => {
  const d = ENDPOINT_DOCS[routeKey(r)];
  if (d?.auth) return esc(d.auth);
  if (r.perm) {
    const role = ROLES.find((x) => x.action === r.perm!.action);
    return `<code>${esc(r.perm.action)}</code>：${(role?.roles ?? []).join("、")} ${pin(r.perm.at)}`;
  }
  if (PUBLIC_ROUTES.has(r.path)) return "不需要 token";
  problems.push(`docs/endpoints.ts: ${routeKey(r)} 找不到權限檢查，請寫 auth`);
  return "";
};

function schemaRef(x: { name: string; schema: Z; exported: boolean }, owner: string): string {
  if (x.exported) {
    const t = TYPE_BY_NAME.get(x.name);
    return typeLink(x.name) + (t && shapeOf(t.schema) ? fieldTable(x.name, t.schema, false) : "");
  }
  return `<code>${esc(x.name)}</code>（伺服器內部）` + looseTable(owner, x.schema);
}

function resCell(r: ApiRoute): string {
  const d = ENDPOINT_DOCS[routeKey(r)];
  if (r.status === 204) return "204，無內容";
  if (r.res) {
    const item = pageItem(r.res);
    if (item) return `${r.status}，分頁：<code>{ items: </code>${ty(item)}<code>[], nextCursor }</code>`;
    const sh = shapeOf(r.res);
    if (!NAME_OF.has(r.res) && sh) return `${r.status}，<code>{ ${Object.entries(sh).map(([k, f]) => `${esc(k)}: ${ty(f)}`).join(", ")} }</code>`;
    return `${r.status}，${ty(r.res)}`;
  }
  if (d?.res) return `${r.status}，${md(d.res)}`;
  problems.push(`docs/endpoints.ts: ${routeKey(r)} 沒有回應格式（ENDPOINTS 沒寫 res），請寫 res`);
  return String(r.status);
}

/** Method name of a route: its ENDPOINTS key, or one made from the path. */
export const methodName = (r: ApiRoute) =>
  r.key ??
  `${r.method.toLowerCase()}${r.path
    .split("/")
    .filter((x) => x && !x.startsWith("{"))
    .map((x) => x.replace(/(^|[-_])([a-z])/g, (_m, _d, c: string) => c.toUpperCase()))
    .join("")}`;

/** `projectId` → "專案的 ID（`prj_…`）". */
function pathParam(name: string): Param {
  const kind = name.replace(/Id$/, "");
  const prefix = (P.ID_PREFIX as Record<string, string>)[kind];
  const label = FIELD_GENERIC[name] ?? (prefix ? `ID（\`${prefix}_…\`）。` : "");
  return { name, type: "string", text: label || (name === "source" ? "讀取來源：`workspace`、`core`、`project` 等，或 `collection:<模組>:<集合>`。" : name === "version" ? "模組版本（整數）。" : name === "actionId" ? "`<模組 ID>.<動作名稱>`。" : name === "collectionId" ? "`<模組 ID>:<集合名稱>`。" : "") };
}

function returnsOf(r: ApiRoute): string {
  const d = ENDPOINT_DOCS[routeKey(r)];
  if (r.status === 204) return "`204`，沒有內容。".replace(/`([^`]+)`/g, "<code>$1</code>");
  if (r.res) {
    const item = pageItem(r.res);
    if (item) return `<code>${r.status}</code> 分頁 <code>{ items: </code>${ty(item)}<code>[], nextCursor: string | null }</code>`;
    const sh = shapeOf(r.res);
    if (!NAME_OF.has(r.res) && sh) return `<code>${r.status}</code> <code>{ ${Object.entries(sh).map(([k, f]) => `${esc(k)}: ${stripTags(ty(f))}`).join(", ")} }</code>`;
    return `<code>${r.status}</code> ${ty(r.res)}`;
  }
  if (d?.res) return `<code>${r.status}</code> ${md(d.res).replace(/^<p>|<\/p>$/g, "")}`;
  problems.push(`docs/endpoints.ts: ${routeKey(r)} 沒有回應格式（ENDPOINTS 沒寫 res），請寫 res`);
  return `<code>${r.status}</code>`;
}

function permNote(r: ApiRoute): string {
  const d = ENDPOINT_DOCS[routeKey(r)];
  if (d?.auth) return `權限：${esc(d.auth)}`;
  if (r.perm) {
    const role = ROLES.find((x) => x.action === r.perm!.action);
    return `<span>權限：<code>${esc(r.perm.action)}</code>，角色 ${(role?.roles ?? []).join("、")}。檢查在 ${pin(r.perm.at)}</span>`;
  }
  if (PUBLIC_ROUTES.has(r.path)) return "不需要 token。";
  problems.push(`docs/endpoints.ts: ${routeKey(r)} 找不到權限檢查，請寫 auth`);
  return "";
}

function endpointBlock(r: ApiRoute): string {
  const d = ENDPOINT_DOCS[routeKey(r)];
  const path = [...r.path.matchAll(/\{(\w+)\}/g)].map((m) => pathParam(m[1]!));
  const groups: { title: string; lead?: string; params: Param[] }[] = [];
  if (path.length) groups.push({ title: "路徑參數", params: path });
  if (r.query) groups.push({ title: "查詢參數", lead: r.query.exported ? `<p>型別 ${typeLink(r.query.name)}。</p>` : "", params: paramsOf(r.query.name, r.query.schema, r.query.exported ? undefined : (pa, l) => FIELD_DOCS_BY_TYPE[`${r.query!.name}.${pa}`] ?? FIELD_GENERIC[l] ?? "") });
  if (r.binary) groups.push({ title: "請求本文", lead: "zip 檔（`Content-Type: application/zip`），或 JSON `{ packageBase64 }`。", params: [] });
  else if (r.body) {
    const b = r.body;
    const opts = unionOptions(b.schema);
    groups.push({
      title: "請求本文",
      lead: b.exported ? `<p>型別 ${typeLink(b.name)}。</p>` : opts ? `下列 ${opts.length} 種形式之一。` : "",
      params: opts ? [] : paramsOf(b.name, b.schema, b.exported ? undefined : (pa, l) => FIELD_DOCS_BY_TYPE[`${b.name}.${pa}`] ?? FIELD_GENERIC[l] ?? ""),
    });
    if (opts) opts.forEach((o, i) => groups.push({ title: `形式 ${i + 1}`, params: paramsOf(b.name, o, (pa, l) => FIELD_DOCS_BY_TYPE[`${b.name}.${pa}`] ?? FIELD_GENERIC[l] ?? "") }));
  }
  const args = [...path.map((x) => `${x.name}: string`), ...(r.query ? [`query?: ${r.query.exported ? r.query.name : "{…}"}`] : []), ...(r.binary ? ["package: zip"] : r.body ? [`body: ${r.body.exported ? r.body.name : "{…}"}`] : [])];
  const ret = r.status === 204 ? "void" : r.res ? (pageItem(r.res) ? `Page<${stripTags(ty(pageItem(r.res)!))}>` : NAME_OF.get(r.res) ?? (shapeOf(r.res) ? "{…}" : stripTags(ty(r.res)))) : "…";
  return member({
    id: routeAnchor(r),
    name: methodName(r),
    badge: `<span class="m m-${r.method.toLowerCase()}">${r.method}</span>`,
    sig: [`${r.method} ${esc(r.path)}`, `${esc(methodName(r))}(${esc(args.join(", "))}): ${esc(ret)}`],
    text: d?.text ?? "",
    paramGroups: groups,
    returns: returnsOf(r),
    notes: [permNote(r), `<span>實作：${pin(r.at)}</span>`],
  });
}

export function apiPages(): Page[] {
  for (const r of LIVE) if (!ENDPOINT_DOCS[routeKey(r)]) problems.push(`docs/endpoints.ts: 缺少 ${routeKey(r)}`);
  const live = new Set(LIVE.map(routeKey));
  for (const k of Object.keys(ENDPOINT_DOCS)) if (!live.has(k)) problems.push(`docs/endpoints.ts: ${k} 伺服器沒有這條路由`);
  const pages = API_GROUPS.map((g) => {
    const rs = LIVE.filter((r) => ENDPOINT_DOCS[routeKey(r)]?.group === g.id);
    const body: string[] = [h2("methods-index", "方法"), memberIndex(rs.map((r) => ({ name: methodName(r), id: routeAnchor(r) })))];
    if (g.id === "tasks") body.push(h2("transitions", "狀態轉換"), p("`POST /tasks/{taskId}/transition` 只接受下表的轉換，其他回 `invalid_transition`："), transitions());
    if (g.id === "events") body.push(p("事件的格式見 [EventEnvelopeBase](type-EventEnvelopeBase.html)，每種事件的 payload 見 [事件目錄](events.html)，即時訂閱見 [事件與即時](realtime.html)。"));
    body.push(h2("methods", "方法說明"), ...rs.map(endpointBlock));
    return { slug: `api-${g.id}`, title: g.title, group: "REST API", lead: g.lead, body: body.join("\n") };
  });
  const legacy = ROUTES.filter((r) => r.legacy);
  pages.push({
    slug: "api-legacy",
    title: "舊路徑（/teams）",
    group: "REST API",
    lead: "M2.5 之前工作空間叫 team。下列舊路徑還能用一個版本，回舊的形狀；新程式請用對應的 `/workspaces` 路徑。",
    body: table(["方法與路徑", "ENDPOINTS 名稱", "實作"], legacy.map((r) => [`<span class="m m-${r.method.toLowerCase()}">${r.method}</span> <code class="path">${esc(r.path)}</code>`, r.key ? `<code>${esc(r.key)}</code>` : "", pin(r.at)]), "rest"),
  });
  return pages;
}

/* ---------- guides ---------- */

export function authGuide(): Page {
  const ids = Object.entries(P.ID_PREFIX);
  return {
    slug: "guide-auth",
    title: "認證與通則",
    group: "開始",
    lead: `所有 REST 路徑都在 \`${P.API_BASE}\` 底下，用 JSON。這一頁是每個端點共用的規則。`,
    body: [
      h2("tokens", "Token"),
      table(
        ["種類", "前綴", "怎麼拿到", "能用在"],
        [
          ["Session", "`pact_s_`", "`POST /auth/login`、`POST /setup`；7 天，使用時延長", "REST、WebSocket、MCP"],
          ["個人 token", "`pact_p_`", "`POST /tokens`；可設到期、可撤銷。**外部 harness 用這個**", "REST、WebSocket、MCP"],
          ["Run token", "`pact_run_`", "伺服器啟動 agent 時發給它；Run 結束就失效", "只有 MCP，限這個 Run 的專案"],
          ["外部 session", "`pact_x_`", "`POST /projects/{projectId}/session-tokens`", "只有 MCP，限這個專案"],
          ["Runner", "—", "`POST /runners/pair` 用配對碼換", "只有 `/ws/runner`"],
        ].map((r) => r.map(md)),
      ),
      p("REST 用 `Authorization: Bearer <token>`。WebSocket 也可以把 token 放在 `?token=`。"),
      `<p class="src">出處：${pin(loc("apps/server/src/app.ts", "const token = bearer(req.headers.authorization);"))} ${pin(loc("apps/server/src/mcp/route.ts", "export async function authenticateMcp"))} ${pin(loc("apps/server/src/auth/auth.ts", "export async function issuePersonalToken"))}</p>`,
      h2("roles", "角色與權限"),
      p("工作空間的每個端點都檢查一個「動作」，動作對應允許的角色。不是成員時回 `not_found`（不透露存在）；是成員但角色不夠時回 `forbidden`。工作空間封存後只允許 `read`、`manage_workspace`、`manage_members`。"),
      table(["動作", "允許的角色", "用在", "出處"], ROLES.map((r) => [`<code class="k">${r.action}</code>`, r.roles.map((x) => `<code>${x}</code>`).join(" "), esc(r.comment), pin(r.at)])),
      h2("errors", "錯誤"),
      p("錯誤一律回 [ApiError](type-ApiError.html)：`{ error: { code, message, details?, requestId } }`。代碼與 HTTP 狀態見 [錯誤碼](errors.html)。請求不符合 schema 時回 400 `invalid_request`，`details.issues` 列出每個問題的路徑。"),
      h2("pagination", "分頁"),
      p("列表回 `{ items, nextCursor }`。把 `nextCursor` 放進下一次的 `?cursor=`，直到它是 `null`。`limit` 的上限依端點而定，寫在各端點的查詢參數裡。事件的 `nextCursor` 就是最後一筆的 seq。"),
      h2("concurrency", "並行寫入"),
      ul([
        "`If-Match: <version>`：實體的 `version` 不同時回 `conflict`，避免覆蓋別人的修改。標示「支援 `If-Match`」的端點才看這個標頭。",
        "`PactUI-Expected-Seq: <seq>`：範圍最新的 seq 不同時回 `conflict`。",
        "`Idempotency-Key: <任意字串>`：POST 帶上後，24 小時內同一個使用者、同一條路徑、同一個鍵，會直接回第一次的成功回應（加上 `Idempotent-Replayed: true`）。重試網路錯誤時用。",
      ]),
      `<p class="src">出處：${pin(loc("apps/server/src/http/util.ts", "export function writeOpts"))} ${pin(loc("apps/server/src/app.ts", "Idempotency-Key (spec/03 §1)"))}</p>`,
      h2("ids", "ID"),
      p("ID 是「前綴 + 底線 + ULID」，例如 `tsk_01J…`。前綴表示種類；舊的工作空間 ID 是 `team_` 開頭，仍然有效。"),
      `<p class="kw">${ids.map(([k, v]) => `<code>${esc(v)}_</code> ${esc(k)}`).join("　")}</p>`,
      `<p class="src">出處：${pin(loc("packages/protocol/src/ids.ts", "export const ID_PREFIX"))}</p>`,
      h2("time", "時間"),
      p("時間都是 ISO 8601 UTC 字串（[IsoDateTime](type-IsoDateTime.html)）。"),
    ].join("\n"),
  };
}

export function harnessGuide(): Page {
  return {
    slug: "guide-harness",
    title: "給 harness 開發者",
    group: "開始",
    lead: "工作空間保存所有上下文（任務、對話紀錄、待決、模組資料、事件），也提供核心能力（LLM、agent、執行環境、Worker）。外部 harness 用 API 讀上下文、套自己的策略，再用核心能力做事。",
    body: [
      h2("model", "你能用到的東西"),
      table(
        ["需要", "從哪裡來", "參考"],
        [
          ["上下文的起點", "`GET /workspaces/{W}/context?projectId=&taskId=`：工作空間、核心能力、專案、工作目錄、任務、未決待決", "[WorkspaceContext](type-WorkspaceContext.html)"],
          ["任務與驗收條件", "任務 API；狀態轉換有規則", "[任務](api-tasks.html)"],
          ["agent 做過什麼", "Run 的 transcript：訊息、思考、工具呼叫與 diff、計畫", "[Run 與對話紀錄](api-runs.html)"],
          ["所有變化的歷史", "事件：依範圍、依 seq 讀；可以只取某些類型", "[事件](api-events.html)"],
          ["即時變化", "WebSocket 訂閱同一個範圍，從上次的 seq 接續", "[事件與即時](realtime.html)"],
          ["模組的資料", "集合與記錄；`sinceSeq` 增量同步", "[集合、記錄與動作](api-data.html)"],
          ["LLM", "`POST /workspaces/{W}/llm/complete`：伺服器替你呼叫，金鑰不出伺服器", "[取得核心能力](guide-core.html)"],
          ["讓 agent 做事", "派工給 Worker（排隊、一次一件），或直接開 Run", "[Worker 與派工](api-workers.html)"],
          ["問人", "agent 用 MCP `pactui_request_decision`；人用待決 API 回答", "[待決](api-decisions.html)"],
          ["改模組資料", "只能呼叫模組宣告的動作", "`POST /actions/{actionId}/invoke`"],
        ].map((r) => r.map(md)),
      ),
      note("「記憶」目前沒有獨立的 API：`memory:read`／`memory:write` 只是權限名稱，伺服器沒有記憶的端點。現在的長期上下文就是事件、transcript、任務與模組集合。", "warn"),
      h2("loop", "一個最小的迴圈"),
      code(
        `# 0. 準備：用個人 token
TOKEN=pact_p_…   # POST ${P.API_BASE}/tokens 建立
API=https://<你的伺服器>${P.API_BASE}
H="Authorization: Bearer $TOKEN"

# 1. 找工作空間、看核心能力缺什麼
curl -s -H "$H" $API/me
curl -s -H "$H" $API/workspaces/$W/core            # missing: ["llm"] 表示還沒設定 LLM

# 2. 取上下文：專案、任務、未決待決
curl -s -H "$H" "$API/workspaces/$W/context?taskId=$T"

# 3. 套自己的策略：例如先用工作空間的 LLM 拆解
curl -s -H "$H" -H 'Content-Type: application/json' -X POST $API/workspaces/$W/llm/complete \\
  -d '{"system":"把任務拆成步驟","messages":[{"role":"user","content":"…任務內容…"}]}'

# 4. 交給 agent：派工到預設 Worker（帶 Idempotency-Key，重試不會重複派）
curl -s -H "$H" -H 'Content-Type: application/json' -H "Idempotency-Key: plan-$T-1" -X POST $API/workspaces/$W/dispatches \\
  -d '{"projectId":"'$P'","taskId":"'$T'","input":[{"type":"text","text":"…步驟一…"}]}'

# 5. 追進度：事件從上次的 seq 接續；或開 WebSocket 訂閱
curl -s -H "$H" "$API/events?scope=project:$P&afterSeq=$SEQ&types=dispatch.*,run.*,task.*,decision.*"

# 6. 結果：Run 的 transcript；達成後轉換任務狀態
curl -s -H "$H" $API/runs/$RUN/transcript
curl -s -H "$H" -H 'Content-Type: application/json' -X POST $API/tasks/$T/transition -d '{"to":"in_review"}'`,
        "sh",
      ),
      h2("where", "harness 放在哪裡"),
      table(
        ["方式", "怎麼接", "現況"],
        [
          ["外部程式（這一頁）", "個人 token + REST／WebSocket；agent 端用 MCP", "可用"],
          ["模組的伺服器程式", "上傳模組，動作與事件掛勾跑在沙盒，用 [Harness API](server-code.html)（含 `ctx.llm.complete`）", "可用；沙盒沒有網路與檔案"],
          ["Worker 綁定的 harness", "`WorkerBinding.harnessId`；目前只有內建的 `builtin.focus`", "只有內建"],
          ["模組即 harness（函式、格式、準則合成）", "見 [規劃中](planned.html) D-0032", "規劃中"],
        ].map((r) => r.map(md)),
      ),
      h2("limits", "邊界"),
      ul([
        "REST 只接受使用者 token（session 或個人）。Run token 與外部 session token 只能連 MCP。",
        "LLM 呼叫不串流，一次最多 32,000 個輸出 token，伺服器端 60 秒逾時。",
        "派工一次只在一個 Worker 上跑一件；同一個任務不能同時派給兩個 Worker。",
        "事件只能讀；狀態都要經過對應的端點改，伺服器會寫事件。",
        "沒有記憶 API、沒有檔案或 artifact API；agent 的檔案變更只出現在 transcript 的 diff 與工作目錄裡。",
      ]),
    ].join("\n"),
  };
}

export function coreGuide(): Page {
  const llmTimeout = /LLM_TIMEOUT_MS = ([\d_]+)/.exec(read("apps/server/src/core/core-services.ts"));
  if (!llmTimeout) problems.push("core-services.ts: LLM_TIMEOUT_MS 找不到");
  const actionTimeout = /LLM_ACTION_TIMEOUT_MS = ([\d_]+)/.exec(read("apps/server/src/modules/sandbox.ts"));
  if (!actionTimeout) problems.push("sandbox.ts: LLM_ACTION_TIMEOUT_MS 找不到");
  const sec = (m: RegExpExecArray | null) => (m ? Number(m[1]!.replace(/_/g, "")) / 1000 : 0);
  return {
    slug: "guide-core",
    title: "取得核心能力",
    group: "開始",
    lead: "核心能力屬於工作空間，不屬於模組：一個 LLM、一組 agent 來源、預設執行環境、Worker。先看缺什麼，再設定，最後使用。",
    body: [
      h2("check", "一、看現況"),
      p("`GET /workspaces/{W}/core` 回 [CoreView](type-CoreView.html)。`missing` 列出還沒設定的項目；模組動作宣告的 `requiresCore` 缺任一項時回 `core_missing`。"),
      table(["項目", "意思", "怎麼設定"], [
        ["`llm`", CORE_KIND_DOCS.llm ?? "", "新增端點 → `PUT /workspaces/{W}/core` 的 `llmEndpointId`"],
        ["`agents`", CORE_KIND_DOCS.agents ?? "", "新增 agent 來源 → `agentSourceIds`"],
        ["`runtime`", CORE_KIND_DOCS.runtime ?? "", "配對 Runner，環境自動回報 → `defaultEnvironmentId`"],
        ["`workers`", CORE_KIND_DOCS.workers ?? "", "建立工作空間時自動建立；用 `POST /workers/{id}/rebind` 換綁定"],
      ].map((r) => r.map(md))),
      `<p class="src">出處：${pin(loc("apps/server/src/core/core-services.ts", "export async function buildCoreView"))}</p>`,
      h2("llm", "二、LLM"),
      ul([
        "新增端點：`POST /workspaces/{W}/llm-endpoints`，金鑰寫成 `keyRef: \"secret:ANTHROPIC\"`，值放在伺服器環境變數 `PACTUI_SECRET_ANTHROPIC`。資料庫與 API 都看不到金鑰。",
        "檢查：`POST /llm-endpoints/{id}/check`，`check.keyPresent` 告訴你伺服器有沒有那個環境變數。",
        "設成核心能力：`PUT /workspaces/{W}/core`，`llmEndpointId` 指向它。",
        `呼叫：\`POST /workspaces/{W}/llm/complete\`（用核心能力的端點）或 \`POST /llm-endpoints/{id}/complete\`（指定端點）。伺服器端 ${sec(llmTimeout)} 秒逾時；失敗回 \`llm_failed\`。`,
      ]),
      table(["供應商", "伺服器呼叫的 API"], [
        ["`anthropic`", "`POST {baseUrl}/v1/messages`，`x-api-key`"],
        ["`openai`、`openai_compatible`", "`POST {baseUrl}/chat/completions`，`Authorization: Bearer`"],
        ["`ollama`", "`POST {baseUrl}/api/chat`，`stream: false`"],
      ].map((r) => r.map(md))),
      code(`POST ${P.API_BASE}/workspaces/wsp_…/llm/complete
{
  "system": "你是需求整理助手",
  "messages": [{ "role": "user", "content": "把這段需求整理成三點" }],
  "maxTokens": 800
}
→ 200
{ "text": "…", "stopReason": "end_turn", "usage": { "inputTokens": 52, "outputTokens": 140 },
  "endpointId": "llm_…", "provider": "anthropic", "model": "…", "latencyMs": 1830 }`, "http"),
      `<p class="src">出處：${pin(loc("apps/server/src/core/core-services.ts", "export async function completeLlm"))} ${pin(loc(PROTO_API, "export const LlmCompleteRequest"))}</p>`,
      h3("在模組程式裡"),
      p(`動作宣告 \`requiresCore: ["llm"]\`、安裝時核准 \`llm:invoke\`，就能在動作裡呼叫 \`ctx.llm.complete(...)\`，格式同上。這種動作在寫入交易之外執行，期限 ${sec(actionTimeout)} 秒；其間的每次資料呼叫各自提交，不是原子操作。`),
      `<p class="src">出處：${pin(loc("apps/server/src/modules/harness-api.ts", '"llm.complete"'))} ${pin(loc("apps/server/src/modules/module-services.ts", "private async invokeDetached("))}</p>`,
      h2("agents", "三、agent 來源與執行環境"),
      ul([
        "在要跑 agent 的機器上配對 Runner：`POST /workspaces/{W}/runners/pairing-codes` 拿配對碼，機器上執行 `pactui runner pair`。Runner 會回報執行環境（本機、SSH 主機）與可用的 agent 指令。",
        "新增 agent 來源：`POST /workspaces/{W}/agent-sources`，ACP 指令（`claude-agent-acp`、`codex-acp`…）或 Ollama 模型。",
        "放進核心能力：`agentSourceIds`（順序是優先序）、`defaultEnvironmentId`。",
      ]),
      h2("workers", "四、Worker"),
      p("每個工作空間建立時就有一個預設 Worker（不能退役）。Worker 綁定 agent 來源、執行環境與 harness，一次執行一件派工。要並行就建立多個 Worker。"),
      boundaryList(),
    ].join("\n"),
  };
}

function boundaryList(): string {
  return `<div class="bound"><div class="can"><div class="bound-head">做得到</div><ul>${[
    "在伺服器上呼叫四種 LLM 供應商，金鑰不出伺服器",
    "外部程式與模組程式用同一個請求格式",
    "看見每個核心能力缺不缺、可不可用",
  ]
    .map((i) => `<li>${md(i)}</li>`)
    .join("")}</ul></div><div class="cannot"><div class="bound-head">做不到（停在這裡）</div><ul>${[
    "串流輸出、工具呼叫（function calling）、圖片輸入",
    "一個工作空間設定多個核心 LLM（其他端點要用 ID 指定）",
    "依呼叫者或模組計量、限額",
  ]
    .map((i) => `<li>${md(i)}</li>`)
    .join("")}</ul></div></div>`;
}

/* ---------- realtime & events ---------- */

const eventDomain = (t: string) => EVENT_DOMAINS.find((d) => d.prefixes.some((p) => t.startsWith(p)));
export const eventHref = (t: string) => `events-${eventDomain(t)?.id ?? "other"}.html#${t.replace(/[^a-z0-9]+/g, "-")}`;

export function realtimePage(): Page {
  return {
    slug: "realtime",
    title: "事件與即時",
    group: "事件",
    lead: "每個改變都是一筆事件，依範圍（工作空間或專案）編 seq。歷史用 REST 讀，之後用 WebSocket 收；兩邊用 seq 接起來，不會漏也不會重複。",
    body: [
      h2("envelope", "事件的形狀"),
      p("見 [EventEnvelopeBase](type-EventEnvelopeBase.html)。`seq` 在同一個範圍內從 1 開始、連續遞增。專案的事件在專案範圍；工作空間層級（Worker、派工、模組安裝、LLM 端點）在工作空間範圍。"),
      h2("read", "讀歷史"),
      code(`GET ${P.API_BASE}/events?scope=project:prj_…&afterSeq=120&types=task.*,decision.*&limit=200
→ { "items": [ { "id": "evt_…", "type": "task.status_changed", "seq": 121, … } ], "nextCursor": "320" }`, "http"),
      h2("ws", "WebSocket 訂閱"),
      p(`連 \`${P.WS_PATH}?token=<token>\`（或 \`Authorization\` 標頭）。送 [ClientMessage](type-ClientMessage.html)，收 [ServerMessage](type-ServerMessage.html)。`),
      code(`→ { "op": "subscribe", "id": "s1", "scope": { "kind": "project", "id": "prj_…" }, "afterSeq": 320, "types": ["task.*"] }
← { "op": "subscribed", "id": "s1", "headSeq": 335 }      // 先補送 321…335，再即時推送
← { "op": "event", "sub": "s1", "event": { … } }
← { "op": "chunk", "sub": "s1", "runId": "run_…", "sessionId": "ses_…", "kind": "message", "text": "…" }
← { "op": "resync_required", "sub": "s1", "reason": "…" }  // 落後太多，改用 REST 讀`, "json"),
      ul([
        `\`afterSeq\` 落後超過 ${P.WS_MAX_REPLAY.toLocaleString()} 筆時，伺服器回 \`resync_required\`；用 REST 讀到最新，再用新的 seq 訂閱。`,
        "`chunk` 是 agent 輸出的串流片段，只在 WebSocket 上，不存成事件；整段訊息結束後會有一筆 `message.posted`。",
        "`types` 和 REST 一樣可以寫 `task.*`。",
        "瀏覽器連線要從允許的來源（或同來源），否則回 403。",
      ]),
      `<p class="src">出處：${pin(loc("packages/protocol/src/ws.ts", "export const ClientMessage"))} ${pin(loc("apps/server/src/app.ts", "const hub = new RealtimeHub"))}</p>`,
      h2("catalogue", "事件目錄"),
      table(["領域", "事件"], EVENT_DOMAINS.map((d) => [`<a href="events-${d.id}.html">${esc(d.title)}</a>`, P.EVENT_TYPES.filter((t) => eventDomain(t)?.id === d.id).map((t) => `<code>${esc(t)}</code>`).join(" ")])),
    ].join("\n"),
  };
}

export function eventPages(): Page[] {
  for (const t of P.EVENT_TYPES) {
    if (!(t in EVENT_DOCS)) problems.push(`docs/events.ts: 缺少 ${t}`);
    if (!eventDomain(t)) problems.push(`docs/events.ts: ${t} 不屬於任何領域`);
  }
  for (const k of Object.keys(EVENT_DOCS)) if (!(P.EVENT_TYPES as string[]).includes(k)) problems.push(`docs/events.ts: ${k} 已不在程式裡`);
  const EV = "packages/protocol/src/events.ts";
  return EVENT_DOMAINS.map((d) => {
    const types = P.EVENT_TYPES.filter((t) => eventDomain(t)?.id === d.id);
    const body = types.map((t) => {
      const s = (P.EventSchemas as Record<string, Z>)[t]!;
      const sh = shapeOf(s);
      const opts = unionOptions(s);
      const doc = (owner: string) => (pa: string, l: string) => FIELD_DOCS_BY_TYPE[`${owner}.${pa}`] ?? FIELD_GENERIC[l] ?? "";
      const groups = sh
        ? [{ title: "payload 屬性", params: paramsOf(`event:${t}`, s, doc(`event:${t}`)), lead: Object.keys(sh).length ? "" : "沒有 payload。" }]
        : opts
          ? opts.map((o, i) => ({ title: `payload 形式 ${i + 1}`, params: paramsOf(`event:${t}`, o, doc(`event:${t}`)) }))
          : [];
      return member({
        id: t.replace(/[^a-z0-9]+/g, "-"),
        name: t,
        sig: [`{ type: "${esc(t)}", payload: { ${sh ? esc(Object.keys(sh).join(", ")) : "…"} } }`],
        text: EVENT_DOCS[t] ?? "",
        paramGroups: groups,
        notes: [`<span>定義：${pin(loc(EV, `"${t}":`))}</span>`],
      });
    });
    return { slug: `events-${d.id}`, title: `${d.title}事件`, group: "事件", lead: `${types.length} 種事件。外層格式見 [EventEnvelopeBase](type-EventEnvelopeBase.html)。`, body: [h2("index", "事件類型"), memberIndex(types.map((t) => ({ name: t, id: t.replace(/[^a-z0-9]+/g, "-") }))), h2("detail", "說明"), ...body].join("\n") };
  });
}

/* ---------- planned ---------- */

export function plannedPage(repoUrl: string | null, sha: string): Page {
  const manifestFields = Object.keys(shapeOf(P.ModuleManifest) ?? {});
  const actionFields = Object.keys(shapeOf(P.ActionDecl) ?? {});
  const tools = mcpTools().map((t) => t.name);
  for (const d of PLANNED)
    for (const i of d.items) {
      const pr = i.probe;
      if (!pr) continue;
      const built =
        ("manifestField" in pr && manifestFields.includes(pr.manifestField)) ||
        ("actionField" in pr && actionFields.includes(pr.actionField)) ||
        ("errorCode" in pr && (P.ErrorCode.options as string[]).includes(pr.errorCode)) ||
        ("mcpTool" in pr && tools.includes(pr.mcpTool)) ||
        ("route" in pr && LIVE.some((r) => r.path.startsWith(pr.route))) ||
        ("eventType" in pr && (P.EVENT_TYPES as string[]).includes(pr.eventType));
      if (built) problems.push(`docs/planned.ts: ${d.id} 的「${i.what.slice(0, 30)}…」已經出現在程式裡，請移到現況文件`);
    }
  const link = (path: string) => (repoUrl ? `[${path.split("/").pop()}](${repoUrl}/blob/${sha}/${path})` : `\`${path}\``);
  return {
    slug: "planned",
    title: "規劃中",
    group: "開始",
    lead: "已經決定、還沒實作的部分。這裡的東西**現在不能用**；每一項實作後，建置會要求把它從這頁移到現況。",
    body: PLANNED.map((d) =>
      [
        h2(d.id.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "pos", `${d.id}　${d.title}`),
        p(d.summary),
        `<div class="planned"><div class="planned-head">規劃中</div><ul>${d.items.map((i) => `<li>${md(i.what)}</li>`).join("")}</ul></div>`,
        p(`決策：${link(d.doc)}${d.spec ? `；規格：${link(d.spec)}` : ""}`),
      ].join("\n"),
    ).join("\n"),
  };
}

/** For the boundary page: routes ENDPOINTS lists but the server does not, and the reverse. */
export function contractDrift() {
  const eps = P.ENDPOINTS as Record<string, { method: string; path: string }>;
  const shape = (m: string, p: string) => `${m} ${p.replace(/\{[^}]+\}/g, "{}")}`;
  const served = new Set(ROUTES.map((r) => shape(r.method, r.path)));
  const missing = Object.entries(eps).filter(([, e]) => !served.has(shape(e.method, e.path)));
  const undeclared = LIVE.filter((r) => !r.key);
  return { missing, undeclared, total: Object.keys(eps).length, served: ROUTES.length };
}

export const _unused = { TYPE_BY_NAME, usedDocKeys };
