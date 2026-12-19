/**
 * The reference in the narrative order of the Minecraft Script API docs: a page per module (REST API,
 * `@pactui/protocol`, Harness API, MCP, events) that lists its members by kind, a page per class, and
 * one entry per member with signature, text, parameters, returns and notes. Facts come from the code;
 * words from content.ts and docs/.
 */
import { readdirSync } from "node:fs";
import path from "node:path";
import * as P from "@pactui/protocol";
import { HARNESS_METHODS } from "../../server/src/modules/sandbox.js";
import { MAX_PACKAGE_BYTES } from "../../runner/src/module-kit.js";
import { ALIASES, TYPES, type TypeInfo } from "./catalog.js";
import { BRIDGE_DOCS, ERROR_DOCS, HARNESS_DOCS, MCP_DOCS } from "./content.js";
import { API_GROUPS } from "./docs/endpoints.js";
import { EVENT_DOMAINS } from "./docs/events.js";
import { CONST_DOCS, FN_DOCS } from "./docs/reference.js";
import { MCP_ACTION_TOOLS_AT, SOURCES, mcpTools } from "./extract.js";
import { boundary, code, esc, h2, md, member, memberIndex, names, p, pin, table, tag, ul, type Page, type Param } from "./html.js";
import { ROUTES, eventHref, typeLink } from "./pages-api.js";
import { problems } from "./pages.js";
import { ROOT, loc, read, type Loc } from "./source.js";

const PROTO_DIR = "packages/protocol/src";
const PROTO_FILES = readdirSync(path.join(ROOT, PROTO_DIR))
  .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))
  .map((f) => `${PROTO_DIR}/${f}`);

/** Where `export const|function NAME` is declared in the protocol package. */
function protoLoc(name: string, kind: "const" | "function"): Loc | null {
  const re = new RegExp(`^export ${kind} ${name}\\b`, "m");
  for (const f of PROTO_FILES) if (re.test(read(f))) return loc(f, re);
  return null;
}

const history = (repoUrl: string | null, file: string) => (repoUrl ? `[${file} 的變更紀錄](${repoUrl}/commits/main/${file})` : `\`${file}\` 的 git 紀錄`);

/** "版本資訊": the JSON block a caller needs to know what it talks to. */
const versionBlock = (obj: Record<string, unknown>, after: string) => code(JSON.stringify(obj, null, 4), "json") + p(after);

/* ---------- REST API module ---------- */

export function restModule(repoUrl: string | null): Page {
  const live = ROUTES.filter((r) => !r.legacy);
  return {
    slug: "rest",
    title: "REST API 模組",
    group: "模組",
    lead: "工作空間的所有資料與核心能力都經過這一組 HTTP 端點。每個類別是一個功能領域，每個方法是一個端點。",
    body: [
      h2("changelog", "變更紀錄"),
      p(`${history(repoUrl, "packages/protocol/src/api.ts")}；伺服器實作見 ${history(repoUrl, "apps/server/src/http")}。`),
      h2("version", "版本資訊"),
      versionBlock(
        { base: P.API_BASE, apiVersion: P.API_VERSION, auth: "Authorization: Bearer <token>", realtime: P.WS_PATH, mcp: P.MCP_PATH },
        `這是 API 第 ${P.API_VERSION} 版，共 ${live.length} 個端點。所有路徑都接在 \`${P.API_BASE}\` 後面；請求與回應都是 JSON，錯誤一律是 \`{ error: { code, message, details } }\`。`,
      ),
      h2("versions", "可用版本"),
      ul([`\`v${P.API_VERSION}\`（目前）`, "舊路徑 `/teams/…`：M2.5 之前的寫法，還能用一個版本，見 [舊路徑](api-legacy.html)。"]),
      h2("classes", "類別"),
      `<ul class="names">${API_GROUPS.map((g) => `<li><a href="api-${g.id}.html">${esc(g.title)} <code>${esc(g.id)}</code></a></li>`).join("")}</ul>`,
      h2("interfaces", "介面"),
      p("請求與回應的型別在 [`@pactui/protocol` 模組](types.html)。"),
      h2("errors", "錯誤"),
      names(P.ErrorCode.options.map((c) => ({ name: c, href: `errors.html#e-${c}` }))),
      h2("guides", "從哪裡開始"),
      ul(["[認證與通則](guide-auth.html)：token、ID、分頁、錯誤。", "[給 harness 開發者](guide-harness.html)：用這組 API 寫自己的策略。", "[事件與即時](realtime.html)：讀歷史並訂閱新事件。"]),
    ].join("\n"),
  };
}

/* ---------- @pactui/protocol module ---------- */

const kindOfType = (t: TypeInfo) => (t.kind === "enum" ? "enum" : t.kind === "object" ? "interface" : "alias");

export function protocolModule(repoUrl: string | null): Page {
  const by = (k: string) => TYPES.filter((t) => kindOfType(t) === k).map((t) => ({ name: t.name, href: `type-${t.name}.html` }));
  const consts = constantNames();
  const fns = Object.keys(FN_DOCS);
  return {
    slug: "types",
    title: "@pactui/protocol 模組",
    group: "模組",
    lead: "REST、WebSocket、MCP 與模組 manifest 共用的型別與常數。每個型別都是一份 zod schema；伺服器用同一份 schema 驗證請求，所以這裡寫的就是伺服器接受的格式。",
    body: [
      h2("changelog", "變更紀錄"),
      p(`${history(repoUrl, PROTO_DIR)}。`),
      h2("version", "版本資訊"),
      versionBlock(
        { module_name: "@pactui/protocol", apiVersion: P.API_VERSION, manifestSpecVersion: 2, eventSchemaVersion: P.CURRENT_SCHEMA_VERSION },
        `TypeScript 專案可以直接 import 這個套件；其他語言照這裡的欄位與每頁底下的 JSON Schema 自己定義。共 ${TYPES.length} 個型別。`,
      ),
      h2("enums", "列舉"),
      names(by("enum")),
      h2("aliases", "型別別名"),
      names([...by("alias"), ...[...ALIASES].map(([a, b]) => ({ name: a, href: `type-${b}.html` }))]),
      h2("interfaces", "介面"),
      names(by("interface")),
      h2("constants", "常數"),
      names(consts.map((n) => ({ name: n, href: `constants.html#c-${n}` }))),
      h2("functions", "函式"),
      names(fns.map((n) => ({ name: n, href: `constants.html#f-${n}` }))),
      h2("by-domain", "依功能找"),
      p("左側選單的「型別」依功能分組（工作空間、專案與任務、模組定義…）。"),
    ].join("\n"),
  };
}

const isSchema = (v: unknown) => !!v && typeof v === "object" && "_zod" in (v as object);
function constantNames(): string[] {
  return Object.entries(P)
    .filter(([, v]) => !isSchema(v) && typeof v !== "function")
    .map(([k]) => k)
    .filter((k) => !/Schemas$/.test(k))
    .sort();
}

function valuePreview(v: unknown): string {
  const s = JSON.stringify(v);
  if (s.length <= 120) return s;
  if (Array.isArray(v)) return `[${v.slice(0, 4).map((x) => (x && typeof x === "object" ? "{…}" : JSON.stringify(x))).join(", ")}${v.length > 4 ? ", …" : ""}]（共 ${v.length} 項）`;
  const keys = Object.keys(v as object);
  return `{ ${keys.slice(0, 5).join(", ")}, … }（共 ${keys.length} 個鍵）`;
}
const typeOfValue = (v: unknown) => (Array.isArray(v) ? "readonly array" : v === null ? "null" : typeof v === "object" ? "object" : typeof v);

/** Constants and helper functions of the protocol package. */
export function constantsPage(): Page {
  const consts = constantNames();
  for (const n of consts) if (!CONST_DOCS[n]) problems.push(`docs/reference.ts: CONST_DOCS 缺少 ${n}`);
  for (const n of Object.keys(CONST_DOCS)) if (!consts.includes(n)) problems.push(`docs/reference.ts: CONST_DOCS.${n} 已不在程式裡`);
  const fnNames = Object.entries(P).filter(([, v]) => typeof v === "function").map(([k]) => k);
  for (const n of Object.keys(FN_DOCS)) if (!fnNames.includes(n)) problems.push(`docs/reference.ts: FN_DOCS.${n} 已不在程式裡`);
  const internalFns = fnNames.filter((n) => !FN_DOCS[n]);
  const constEntries = consts.map((n) => {
    const v = (P as Record<string, unknown>)[n];
    const d = CONST_DOCS[n];
    const at = protoLoc(n, "const");
    return member({
      id: `c-${n}`,
      name: n,
      sig: [`const ${esc(n)}: ${esc(typeOfValue(v))} = ${esc(valuePreview(v))}`],
      text: d?.text ?? "",
      notes: [d?.internal ? "內部協定用（Runner 或伺服器），harness 不需要。" : "", at ? `<span>定義：${pin(at)}</span>` : ""],
    });
  });
  const fnEntries = Object.entries(FN_DOCS).map(([n, d]) => {
    const at = protoLoc(n, "function");
    if (!at) problems.push(`docs/reference.ts: 找不到 export function ${n}`);
    const line = at ? read(at.file).split(/\r?\n/)[at.line - 1]!.replace(/^export function /, "").replace(/\s*\{\s*$/, "") : n;
    return member({
      id: `f-${n}`,
      name: n,
      sig: [esc(line)],
      text: d.text,
      params: d.params.map((x) => ({ name: x.name, type: esc(x.type), optional: x.optional, text: x.text })),
      returns: `<i class="ty">${esc(d.returns.type)}</i> - ${md(d.returns.text).replace(/^<p>|<\/p>$/g, "")}`,
      notes: [...(d.notes ?? []), at ? `<span>定義：${pin(at)}</span>` : ""],
    });
  });
  return {
    slug: "constants",
    title: "常數與函式",
    group: "@pactui/protocol",
    lead: "`@pactui/protocol` 匯出的常數與工具函式。值直接從套件讀出。",
    body: [
      h2("constants", "常數"),
      memberIndex(consts.map((n) => ({ name: n, id: `c-${n}` }))),
      ...constEntries,
      h2("functions", "函式"),
      memberIndex(Object.keys(FN_DOCS).map((n) => ({ name: n, id: `f-${n}` }))),
      ...fnEntries,
      internalFns.length ? p(`另外還有內部用的 ${internalFns.map((n) => `\`${n}\``).join("、")}，harness 不需要。`) : "",
    ].join("\n"),
  };
}

/* ---------- Harness API module ---------- */

const HARNESS_CLASSES = [
  { id: "records", title: "records", lead: "讀寫集合的記錄。寫入只限自己模組的集合；讀別的模組的集合要先核准 `collection:` 讀取。" },
  { id: "dispatch", title: "dispatch", lead: "把工作派給 Worker。只能在動作裡用，只看得到自己建立的派工。" },
  { id: "llm", title: "llm", lead: "使用工作空間設定的 LLM。" },
  { id: "util", title: "util", lead: "沒有副作用的小工具。" },
];

/** Shapes the sandbox returns, read from `const view = …` and `const dispatchView = …`. */
function viewFields(name: string): string[] {
  const text = read(SOURCES.HARNESS);
  const start = text.indexOf(`const ${name} = (`);
  if (start < 0) throw new Error(`${SOURCES.HARNESS}: const ${name} not found`);
  const open = text.indexOf("({", start) + 2;
  const out: string[] = [];
  let depth = 0;
  let token = "";
  for (let i = open; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === "{" || ch === "(" || ch === "[") depth++;
    else if (ch === "}" || ch === ")" || ch === "]") {
      if (depth === 0) break;
      depth--;
    } else if (depth === 0 && ch === ":" && /^\s*\w+\s*$/.test(token)) out.push(token.trim());
    if (depth === 0 && ch === ",") token = "";
    else if (depth === 0) token += ch;
    if (depth === 0 && ch === ":") token = "\u0000";
  }
  return out;
}

const HARNESS_INTERFACES: Record<string, { from: string; text: string; fields: Record<string, [string, string]> }> = {
  HarnessRecord: {
    from: "view",
    text: "Harness API 回傳的記錄。",
    fields: {
      id: ["string", "記錄 ID（`rec_…`）。"],
      collection: ["string", "集合 ID（`<模組 ID>:<集合名稱>`）。"],
      state: ["string | null", "目前狀態；集合沒有 `states` 時是 `null`。"],
      data: ["object", "記錄內容，符合集合的 `schema`。"],
      archived: ["boolean", "是否已封存。"],
      seq: ["number", "最後一次修改這筆記錄的事件 seq。"],
      updatedAt: ["string", "最後修改時間（ISO 8601）。"],
    },
  },
  HarnessDispatch: {
    from: "dispatchView",
    text: "Harness API 回傳的派工。完整欄位見 [Dispatch](type-Dispatch.html)。",
    fields: {
      id: ["string", "派工 ID（`dsp_…`）。"],
      projectId: ["string", "所屬專案。"],
      workerId: ["string", "執行的 Worker。"],
      taskId: ["string | null", "相關的任務。"],
      status: ["DispatchStatus", "派工狀態，見 [DispatchStatus](type-DispatchStatus.html)。"],
      runId: ["string | null", "開始執行後的 Run。"],
      notBefore: ["string | null", "最早開始時間。"],
      error: ["{ code, message } | null", "失敗原因。"],
      recordId: ["string | null", "觸發這次派工的記錄（`origin.recordId`）。"],
    },
  },
};

export function harnessPages(repoUrl: string | null): Page[] {
  for (const m of HARNESS_METHODS) if (!HARNESS_DOCS[m]) problems.push(`content.ts: HARNESS_DOCS 缺少 ${m}`);
  for (const k of Object.keys(HARNESS_DOCS)) if (!(HARNESS_METHODS as readonly string[]).includes(k)) problems.push(`content.ts: HARNESS_DOCS.${k} 已不在程式裡`);
  for (const m of HARNESS_METHODS) if (!HARNESS_CLASSES.some((c) => m.startsWith(`${c.id}.`))) problems.push(`pages-ref.ts: ${m} 不屬於任何 Harness API 類別`);
  const methodAt = (m: string) => loc(SOURCES.HARNESS, `"${m}": async`);
  const moduleBody = [
    h2("changelog", "變更紀錄"),
    p(`${history(repoUrl, SOURCES.HARNESS)}。`),
    h2("version", "版本資訊"),
    versionBlock({ manifest: { harness: [{ layer: "command", entry: "server.js" }] }, runtime: "worker_threads + node:vm", maxPackageBytes: MAX_PACKAGE_BYTES }, "上傳模組的伺服器程式在沙盒裡執行，唯一的出口是傳進每個處理函式的 `ctx`。每次呼叫都依模組安裝時核准的讀取與權限檢查。"),
    h2("objects", "物件"),
    names([{ name: "ctx", href: "harness-ctx.html" }]),
    h2("classes", "類別"),
    names(HARNESS_CLASSES.map((c) => ({ name: c.title, href: `harness-${c.id}.html` }))),
    h2("interfaces", "介面"),
    names(Object.keys(HARNESS_INTERFACES).map((n) => ({ name: n, href: `harness-ctx.html#i-${n}` }))),
    h2("errors", "錯誤"),
    p("Harness API 丟出的錯誤帶 [錯誤碼](errors.html)；動作裡沒有接住時，原樣回給呼叫動作的人或 agent。程式自己丟出 `{ code, message, details }` 且 `code` 是錯誤碼時也一樣。"),
    h2("guide", "怎麼寫"),
    p("程式的形狀、事件掛勾與沙盒限制見 [伺服器程式](server-code.html)。"),
  ].join("\n");

  const ctxProps: Param[] = [
    { name: "workspaceId", type: "string", text: "目前工作空間。" },
    { name: "projectId", type: "string | null", text: "目前專案；工作空間範圍的呼叫是 `null`。" },
    { name: "defaultWorkerId", type: "string | null", text: "工作空間的預設 Worker。" },
    { name: "caller", type: "Actor", optional: true, text: "只在動作裡有：呼叫者（人或 agent）。事件掛勾沒有。" },
  ];
  const ctxBody = [
    h2("properties", "屬性"),
    memberIndex([...ctxProps.map((x) => ({ name: x.name, id: `p-${x.name}` })), ...HARNESS_CLASSES.map((c) => ({ name: c.id, id: `p-${c.id}` }))]),
    ...ctxProps.map((x) =>
      member({ id: `p-${x.name}`, name: x.name, sig: [`readonly ${esc(x.name)}${x.optional ? "?" : ""}: ${esc(x.type)};`], text: x.text, type: `<i class="ty">${esc(x.type)}</i>` }),
    ),
    ...HARNESS_CLASSES.map((c) => member({ id: `p-${c.id}`, name: c.id, sig: [`readonly ${c.id}: ${c.title};`], text: c.lead, type: `<a href="harness-${c.id}.html"><code>${c.title}</code></a>` })),
    `<p class="src">出處：${pin(loc("apps/server/src/modules/module-services.ts", "function hookInfo("))}</p>`,
    h2("interfaces", "回傳的介面"),
    ...Object.entries(HARNESS_INTERFACES).map(([n, d]) => {
      const actual = viewFields(d.from);
      for (const f of actual) if (!d.fields[f]) problems.push(`pages-ref.ts: ${n} 缺少欄位 ${f}`);
      for (const f of Object.keys(d.fields)) if (!actual.includes(f)) problems.push(`pages-ref.ts: ${n}.${f} 已不在程式裡`);
      return member({
        id: `i-${n}`,
        name: n,
        sig: [`interface ${n} { ${actual.join("; ")} }`],
        text: d.text,
        paramGroups: [{ title: "屬性", params: actual.map((f) => ({ name: f, type: esc(d.fields[f]?.[0] ?? ""), text: d.fields[f]?.[1] ?? "" })) }],
        notes: [`<span>出處：${pin(loc(SOURCES.HARNESS, `const ${d.from} = (`))}</span>`],
      });
    }),
  ].join("\n");

  const classPages = HARNESS_CLASSES.map((c) => {
    const ms = HARNESS_METHODS.filter((m) => m.startsWith(`${c.id}.`));
    const id = (m: string) => `m-${m.split(".")[1]}`;
    return {
      slug: `harness-${c.id}`,
      title: `${c.title} 類別`,
      group: "Harness API",
      lead: `${c.lead} 用 \`ctx.${c.id}.<方法>\` 呼叫。`,
      body: [
        h2("methods-index", "方法"),
        memberIndex(ms.map((m) => ({ name: m.split(".")[1]!, id: id(m) }))),
        h2("methods", "方法說明"),
        ...ms.map((m) => {
          const d = HARNESS_DOCS[m]!;
          return member({
            id: id(m),
            name: m.split(".")[1]!,
            sig: [esc(d.sig)],
            text: d.text,
            params: d.params.map((x) => ({ name: x.name, type: linkTypes(x.type), optional: x.optional, text: x.text })),
            returns: `<i class="ty">Promise&lt;${linkTypes(d.returns.type)}&gt;</i> - ${md(d.returns.text).replace(/^<p>|<\/p>$/g, "")}`,
            notes: [...(d.notes ?? []), ...(d.throws?.length ? [`<span>可能丟出錯誤：</span><ul>${d.throws.map((t) => `<li>${md(t).replace(/^<p>|<\/p>$/g, "")}</li>`).join("")}</ul>`] : []), `<span>實作：${pin(methodAt(m))}</span>`],
          });
        }),
      ].join("\n"),
    };
  });

  return [
    { slug: "harness", title: "Harness API 模組", group: "模組", lead: "模組伺服器程式在沙盒裡能呼叫的 API：讀寫集合、派工、呼叫 LLM。", body: moduleBody },
    { slug: "harness-ctx", title: "ctx 物件", group: "Harness API", lead: "傳給每個動作處理函式與事件掛勾的第二個參數。", body: ctxBody },
    ...classPages,
  ];
}

/** Link protocol and harness type names inside a type expression. */
function linkTypes(t: string): string {
  return esc(t).replace(/\b([A-Z][A-Za-z]+)\b/g, (m) =>
    TYPES.some((x) => x.name === m) ? typeLink(m) : HARNESS_INTERFACES[m] ? `<a class="tl" href="harness-ctx.html#i-${m}"><code>${m}</code></a>` : m,
  );
}

/* ---------- MCP module ---------- */

/** Arguments of a tool, read from the zod shape literal in tools.ts. */
function toolArgs(name: string): Param[] {
  const text = read(SOURCES.TOOLS_FILE);
  const at = text.indexOf(`"${name}",`);
  if (at < 0) return [];
  // third argument: the first `{` after the description string
  let i = text.indexOf("{", text.indexOf(",", text.indexOf('"', text.indexOf(",", at) + 1) + 1));
  const start = i;
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === "{" || text[i] === "(" || text[i] === "[") depth++;
    else if (text[i] === "}" || text[i] === ")" || text[i] === "]") {
      depth--;
      if (depth === 0) break;
    }
  }
  const inner = text.slice(start + 1, i);
  const parts: string[] = [];
  let cur = "";
  depth = 0;
  for (const ch of inner) {
    if ("{([".includes(ch)) depth++;
    if ("})]".includes(ch)) depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x): Param | null => {
      const m = /^(\w+)\s*:\s*([\s\S]+)$/.exec(x);
      if (!m) return null;
      const expr = m[2]!.replace(/\s+/g, " ");
      const desc = /\.describe\((["'`])(.*?)\1\)/.exec(expr)?.[2] ?? "";
      return { name: m[1]!, type: esc(zodExprType(expr)), optional: /\.optional\(\)|\.default\(/.test(expr) || m[1] === "projectId", text: desc ? `<div class="en">${esc(desc)}</div>` : "" };
    })
    .filter((x): x is Param => !!x);
}

function zodExprType(e: string): string {
  if (/^projectIdArg/.test(e)) return "string";
  const arr = /^z\.array\(([\s\S]+)\)/.exec(e);
  if (arr) return `${zodExprType(arr[1]!.replace(/\)[^)]*$/, ""))}[]`;
  const en = /^z\.enum\(\[([^\]]+)\]/.exec(e);
  if (en) return en[1]!.split(",").map((s) => s.trim()).join(" | ");
  const prim = /^z\.(string|number|boolean|unknown|any|record|object)\b/.exec(e);
  if (prim) return prim[1] === "record" ? "object" : prim[1]!;
  const named = /^([A-Z]\w+)/.exec(e);
  if (named) return named[1]!;
  return e.slice(0, 40);
}

export function mcpModule(): Page {
  const tools = mcpTools();
  const all = Object.keys(P.MCP_TOOLS);
  for (const n of all) if (!MCP_DOCS[n]) problems.push(`content.ts: MCP_DOCS 缺少 ${n}`);
  for (const n of all) if (!tools.some((t) => t.name === n)) problems.push(`MCP_TOOLS 的 ${n} 在 tools.ts 找不到註冊`);
  const entries = all.map((n) => {
    const t = tools.find((x) => x.name === n);
    const eff = (P.MCP_TOOLS as Record<string, { effect: string }>)[n]!.effect;
    const args = toolArgs(n);
    return member({
      id: n,
      name: n,
      sig: [`${esc(n)}({ ${esc(args.map((a) => `${a.name}${a.optional ? "?" : ""}`).join(", "))} })`],
      text: `${md(MCP_DOCS[n] ?? "")}${t?.description ? `<div class="en">${esc(t.description)}</div>` : ""}`,
      params: args.map((a) => ({ ...a, type: linkTypes(a.type.replace(/&amp;/g, "&")) })),
      returns: "工具結果：JSON 文字（錯誤時是 `code: message`）。".replace(/`([^`]+)`/g, "<code>$1</code>"),
      notes: [
        `<span>效果 ${tag(eff, eff === "read" ? "mute" : eff === "write" ? "accent" : "warn")}${eff === "read" ? "：只讀，標示為 readOnly。" : "：會寫入。"}</span>`,
        n !== "pactui_get_context" && args.some((a) => a.name === "projectId") ? "用 run token 連線時，`projectId` 可以省略，預設是這個 run 的專案。" : "",
        t ? `<span>註冊：${pin(t.at)}</span>` : tag("未註冊", "warn"),
      ],
    });
  });
  return {
    slug: "mcp",
    title: "MCP 模組",
    group: "模組",
    lead: `Agent 透過 MCP（Streamable HTTP，\`${P.MCP_PATH}\`）使用 PactUI。這裡列出內建工具；已接上模組的動作也會變成工具。`,
    body: [
      h2("version", "版本資訊"),
      versionBlock({ endpoint: P.MCP_PATH, transport: "Streamable HTTP", tools: all.length }, "用 run token（`pact_run_`）、外部 session token（`pact_x_`）或使用者 token 連線；前兩種限定在一個專案。"),
      h2("functions-index", "函式"),
      names(all.map((n) => ({ name: n, href: `#${n}` }))),
      h2("module-actions", "模組動作變成工具"),
      ul([
        "用 run token 連線時，專案已接上、已啟用的模組裡，`exposeTo` 含 `agent` 的動作都會列成工具，名稱是 `<模組 ID>.<動作>`。",
        "工具說明是動作的 `description`，輸入格式由 `inputSchema` 轉換；`effect: read` 標 readOnly，`external` 標 openWorld。",
        "用個人 token 連線時不會列出模組動作。",
      ]),
      `<p class="src">出處：${pin(MCP_ACTION_TOOLS_AT())}</p>`,
      `<div class="planned"><div class="planned-head">規劃中（新定位）</div>${md("agent 不自行開發模組，改成搜尋並建議啟用模組，導入層級由人決定；`pactui_module_*` 這組工具會依此調整。見 [規劃中](planned.html)。")}</div>`,
      h2("functions", "函式說明"),
      ...entries,
    ].join("\n"),
  };
}

/* ---------- events module ---------- */

export function eventsModule(): Page {
  return {
    slug: "events",
    title: "事件模組",
    group: "模組",
    lead: "每個改變都是一筆事件。這裡列出所有事件類型；每一種的 payload 在各領域頁。",
    body: [
      h2("version", "版本資訊"),
      versionBlock({ schemaVersion: P.CURRENT_SCHEMA_VERSION, rest: `${P.API_BASE}/events`, websocket: P.WS_PATH, maxReplay: P.WS_MAX_REPLAY }, "事件的外層是 [EventEnvelopeBase](type-EventEnvelopeBase.html)。舊版本的事件讀出時會先升級成目前的格式。"),
      h2("classes", "領域"),
      `<ul class="names">${EVENT_DOMAINS.map((d) => `<li><a href="events-${d.id}.html">${esc(d.title)}</a></li>`).join("")}</ul>`,
      h2("interfaces", "事件類型"),
      names(P.EVENT_TYPES.map((t) => ({ name: t, href: eventHref(t) }))),
      h2("guide", "怎麼收"),
      p("讀歷史與訂閱見 [事件與即時](realtime.html)。"),
    ].join("\n"),
  };
}

/* ---------- errors ---------- */

export function errorsPage(): Page {
  const codes = P.ErrorCode.options;
  for (const c of codes) if (!ERROR_DOCS[c]) problems.push(`content.ts: ERROR_DOCS 缺少 ${c}`);
  return {
    slug: "errors",
    title: "錯誤碼",
    group: "參考",
    lead: "REST 回 `{ error: { code, message, details } }`；MCP 工具回 `code: message` 文字。模組程式丟出的錯誤若帶有下列代碼，會原樣轉給呼叫者。",
    body: [
      h2("codes", "代碼"),
      memberIndex(codes.map((c) => ({ name: c, id: `e-${c}` }))),
      ...codes.map((c) =>
        member({
          id: `e-${c}`,
          name: c,
          sig: [`{ "error": { "code": "${esc(c)}", "message": "…", "details": { … } } }`],
          text: ERROR_DOCS[c] ?? "",
          notes: [`HTTP 狀態 ${P.ERROR_STATUS[c]}。`],
        }),
      ),
      `<p class="src">出處：${pin(loc("packages/protocol/src/api.ts", "export const ErrorCode = z.enum"))} ${pin(loc("packages/protocol/src/api.ts", "export const ERROR_STATUS"))}</p>`,
    ].join("\n"),
  };
}


/* ---------- module UI layer (D-0031) ---------- */

const BRIDGE_FILE = "apps/web/src/features/modules/views/hostBridge.ts";
const VIEWS_FILE = "apps/web/src/features/modules/views/ModuleViews.tsx";
const IDEA = "apps/server/seed/modules/idea-board";

function bridgeMethods(): string[] {
  const text = read(BRIDGE_FILE);
  const m = /export const BRIDGE_METHODS = \[([^\]]+)\]/.exec(text);
  if (!m) throw new Error(`${BRIDGE_FILE}: BRIDGE_METHODS not found`);
  return [...m[1]!.matchAll(/"([^"]+)"/g)].map((x) => x[1]!);
}

export function moduleUiPage(): Page {
  const methods = bridgeMethods();
  for (const m of methods) if (!BRIDGE_DOCS[m]) problems.push(`content.ts: BRIDGE_DOCS 缺少 ${m}`);
  for (const k of Object.keys(BRIDGE_DOCS)) if (!methods.includes(k)) problems.push(`content.ts: BRIDGE_DOCS.${k} 已不在程式裡`);
  const bridge = read(BRIDGE_FILE);
  const csp = /export const APP_CSP = "([^"]+)"/.exec(bridge)?.[1];
  const timeout = /export const READY_TIMEOUT_MS = (\d+)/.exec(bridge)?.[1];
  if (!csp || !timeout) throw new Error(`${BRIDGE_FILE}: APP_CSP or READY_TIMEOUT_MS not found`);
  const manifest = JSON.parse(read(`${IDEA}/pactui.module.json`)) as { interfaces: unknown[]; modals: unknown[] };
  const sketch = read(`${IDEA}/ui/sketch.html`);
  const script = sketch.slice(sketch.indexOf("<script>") + 8, sketch.indexOf("</script>")).trim();
  const view = (kind: string, type: string, where: string, text: string) => [`<code>${kind}</code>`, typeLink(type), where, md(text)];
  return {
    slug: "module-ui",
    title: "模組畫面（UI 層）",
    group: "模組開發",
    lead: "模組用 manifest 宣告自己的畫面：一般畫面用宣告式視圖，由 PactUI 繪製；需要畫布、3D 或特殊編輯器時，用沙盒 iframe 跑自己的 HTML，經 Host Bridge 呼叫 PactUI。（D-0031）",
    body: [
      h2("where", "畫面放在哪裡"),
      ul([
        "`interfaces[].stage`：主畫面。宣告式視圖、iframe app，或舊寫法 `{ view }`。見 [StageSpec](type-StageSpec.html)。",
        "`interfaces[].sidebar`：側欄，只能用宣告式視圖（在窄螢幕會變成抽屜）。",
        "`modals[]`：置中 modal，取代以前的右側面板。視圖的按鈕、`onSelect` 與 app 都只能開自己模組的 modal。見 [ModalDecl](type-ModalDecl.html)。",
        "目前 rail 上一個模組只有一個入口，畫的是 `interfaces` 的第一個。",
      ]),
      h2("views", "宣告式視圖"),
      table(
        ["kind", "型別", "可以放在", "做什麼"],
        [
          view("list", "ListView", "stage、sidebar、modal", "每筆一列；可以只列某些狀態，點選開 modal"),
          view("board", "BoardView", "stage、modal", "欄是集合的 `states`；拖曳呼叫 `onMove` 動作（輸入 `{ recordId, to }`）"),
          view("form", "FormView", "stage、modal", "送出時呼叫一個動作；欄位預設取 `inputSchema`，modal 參數已有的欄位自動帶入"),
          view("detail", "DetailView", "modal", "顯示 `params.recordId` 那筆記錄；按鈕的動作自動帶 `recordId`"),
        ],
      ),
      p("視圖的資料只能來自自己的集合（`collection:<名稱>`）或核准的 `reads`；按鈕只能呼叫自己 `exposeTo` 含 `ui` 的動作。`table`、`chart`、`markdown` 依模組實際需要再加。"),
      `<p class="src">繪製：${pin(loc(VIEWS_FILE, "export function ViewBody"))}　檢查：${pin(loc("packages/protocol/src/workspace.ts", "function uiIssues("))}</p>`,
      h2("check", "上傳前的檢查"),
      p("`pactui module check`、`pack` 與伺服器上傳用同一套檢查，下列情況會被拒絕："),
      ul([
        "來源是不存在的集合，或沒有在 `reads` 宣告的來源；`board` 的來源不是帶 `states` 的集合。",
        "欄位不在集合的 `schema.properties` 裡（`id`、`state`、`createdAt`、`updatedAt` 例外）；`columns`、`states` 不是集合的狀態。",
        "動作不存在，或 `exposeTo` 不含 `ui`；表單欄位不是動作的輸入。",
        "`openModal` 指向不存在的 modal；modal ID 重複；按鈕同時寫了 `action` 與 `openModal`（或都沒寫）。",
        "`detail` 不在 modal 裡；`sidebar` 是 app。",
        "app 的 `entry` 不是 `.html`，或不在套件裡。",
      ]),
      h2("app", "iframe app"),
      p("`{ \"kind\": \"app\", \"entry\": \"ui/index.html\" }`。PactUI 用 [`GET /modules/{moduleId}/versions/{version}/files`](api-modules.html) 讀出這個檔案，放進 iframe 執行："),
      boundary(
        [
          "用 HTML、CSS、JavaScript 畫任何東西（畫布、圖表、3D）",
          "經 `window.pactui` 讀核准的資料、列記錄、呼叫自己的動作、開自己的 modal、顯示通知",
          "跟著 PactUI 的深淺色與主題（CSS 變數自動寫入）",
          "圖片、字型用 `data:` 或 `blob:` 網址",
        ],
        [
          "`sandbox=\"allow-scripts\"`：沒有同源權限，讀不到 cookie、localStorage，碰不到上層頁面",
          `CSP \`${csp}\`：不能 fetch、XHR、WebSocket，不能載入外部檔案`,
          "只載入 `entry` 這一個 HTML 檔：其他程式與樣式要寫在同一個檔案裡",
          `${Number(timeout) / 1000} 秒內沒有完成連線就顯示錯誤卡`,
          "檔案計入套件 5 MB 上限",
        ],
      ),
      `<p class="src">出處：${pin(loc(BRIDGE_FILE, "export const APP_CSP"))} ${pin(loc(VIEWS_FILE, 'sandbox="allow-scripts"'))}</p>`,
      h2("bridge", "Host Bridge 方法"),
      p("在 app 裡，`window.pactui` 一開始就存在。先 `await pactui.ready`（拿到 `pactui.context`），再呼叫下面的方法；每個方法都回傳 Promise，失敗時的錯誤帶 `code`、`message`、`details`。"),
      memberIndex(methods.map((m) => ({ name: m, id: `b-${m.replace(/\./g, "-")}` }))),
      ...methods.map((m) => {
        const d = BRIDGE_DOCS[m];
        return member({
          id: `b-${m.replace(/\./g, "-")}`,
          name: m,
          sig: [esc(d?.call ?? m)],
          text: d?.text ?? "",
          params: (d?.params ?? []).map((x) => ({ name: x.name, type: esc(x.type), optional: x.optional, text: x.text })),
          returns: d ? `<i class="ty">Promise&lt;${esc(d.returns.type)}&gt;</i>${d.returns.text ? ` - ${md(d.returns.text).replace(/^<p>|<\/p>$/g, "")}` : ""}` : "",
          notes: d?.throws?.length ? [`<span>可能丟出錯誤：</span><ul>${d.throws.map((t) => `<li>${md(t).replace(/^<p>|<\/p>$/g, "")}</li>`).join("")}</ul>`] : [],
        });
      }),
      `<p class="src">方法清單：${pin(loc(BRIDGE_FILE, "export const BRIDGE_METHODS"))}　處理：${pin(loc(VIEWS_FILE, "const handle = async"))}</p>`,
      h2("example", "範例：點子板"),
      p("`example.idea-board` 用到全部四種視圖與一個 app：看板當 stage、任務清單當 sidebar、表單與詳情放在 modal，白板是全螢幕 modal 裡的 iframe app。"),
      code(JSON.stringify({ interfaces: manifest.interfaces, modals: manifest.modals }, null, 2), "json"),
      p("白板的程式（`ui/sketch.html` 的 script）："),
      code(script, "js"),
      `<p class="src">完整模組：${pin({ file: `${IDEA}/pactui.module.json`, line: 1 })} ${pin({ file: `${IDEA}/ui/sketch.html`, line: 1 })}</p>`,
    ].join("\n"),
  };
}
