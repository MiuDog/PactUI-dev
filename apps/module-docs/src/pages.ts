/** Page bodies. Tables come from the code; prose is written here and in content.ts. */
import {
  API_BASE,
  ActionDecl,
  Capability,
  CollectionDecl,
  CoreKind,
  ENDPOINTS,
  ERROR_STATUS,
  ErrorCode,
  EVENT_TYPES,
  EventSchemas,
  FieldRead,
  InstallModuleRequest,
  InterfaceContribution,
  InvokeActionRequest,
  MCP_PATH,
  MCP_TOOLS,
  ModuleDataQuery,
  ModuleManifest,
  ListRecordsQuery,
  READABLE_FIELDS,
  READ_SOURCES,
  UNREADABLE_FIELDS,
  UpdateInstallationRequest,
} from "@pactui/protocol";
import type { z } from "zod";
import { BUILTIN_MODULES, DEFAULT_RAIL } from "../../server/src/modules/builtin.js";
import { HARNESS_METHODS } from "../../server/src/modules/sandbox.js";
import { MANIFEST_FILE, MAX_PACKAGE_BYTES, scaffold } from "../../runner/src/module-kit.js";
import {
  CAPABILITY_DOCS,
  CORE_KIND_DOCS,
  ERROR_DOCS,
  FIELD_DOCS,
  HARNESS_DOCS,
  MCP_DOCS,
  MODULE_ENDPOINT_DOCS,
  READ_SOURCE_DOCS,
} from "./content.js";
import { MCP_ACTION_TOOLS_AT, SOURCES, capabilityChecks, mcpTools, sandboxLimits, serverRoutes, shape, usage, type Route } from "./extract.js";
import { boundary, code, constraints, esc, h2, h3, jsonSchema, md, note, p, pin, pins, table, tag, typeSummary, ul, type Page } from "./html.js";
import { DocsError, loc, read, type Loc } from "./source.js";

type JS = Record<string, unknown>;

const PROTO_WS = "packages/protocol/src/workspace.ts";
const PROTO_API = "packages/protocol/src/api.ts";
const MODSVC = "apps/server/src/modules/module-services.ts";
const KIT = "apps/runner/src/module-kit.ts";
const CLI = "apps/runner/src/cli.ts";
const JSONSCHEMA = "apps/server/src/modules/jsonschema.ts";
const BUILTIN = "apps/server/src/modules/builtin.ts";
const EXAMPLE = "apps/server/seed/modules/goal-board";

/** Problems the build reports together (missing docs, stale docs, contract drift). */
export const problems: string[] = [];

/* ---------- schema field table ---------- */

function fieldTable(name: string, schema: z.ZodType, at: Loc): string {
  const js = jsonSchema(schema);
  const props = (js.properties ?? {}) as Record<string, JS>;
  const required = new Set((js.required as string[] | undefined) ?? []);
  const rows = Object.entries(props).map(([key, s]) => {
    const doc = FIELD_DOCS[`${name}.${key}`];
    if (!doc) problems.push(`content.ts: FIELD_DOCS 缺少 ${name}.${key}`);
    const used = doc?.use ? usage(doc.use) : [];
    const useCell = doc?.use === null ? tag("由 schema 驗證", "mute") : used.length ? pins(used, 2) : tag("目前沒有程式讀取", "warn");
    return [
      `<code class="k">${esc(key)}</code>${required.has(key) ? ` ${tag("必填", "accent")}` : ""}`,
      `<span class="ty">${typeSummary(s)}</span>${constraints(s) ? `<div class="cons">${constraints(s)}</div>` : ""}`,
      md(doc?.text ?? ""),
      useCell,
    ];
  });
  for (const k of Object.keys(FIELD_DOCS)) if (k.startsWith(`${name}.`) && !(k.slice(name.length + 1) in props)) problems.push(`content.ts: FIELD_DOCS 的 ${k} 已不在程式裡`);
  return `<div class="schema-head"><code>${esc(name)}</code>${pin(at)}</div>` + table(["欄位", "型別與限制（程式）", "說明", "讀取這個欄位的程式（自動掃描）"], rows, "fields");
}

/** Request/query objects: field, type, constraints. */
function shapeTable(schema: z.ZodType): string {
  const js = jsonSchema(schema);
  const props = (js.properties ?? {}) as Record<string, JS>;
  const required = new Set((js.required as string[] | undefined) ?? []);
  return table(
    ["欄位", "型別", "限制"],
    Object.entries(props).map(([k, s]) => [`<code class="k">${esc(k)}</code>${required.has(k) ? ` ${tag("必填", "accent")}` : ""}`, `<span class="ty">${typeSummary(s)}</span>`, constraints(s)]),
    "compact",
  );
}

const check = <T extends string>(what: string, values: readonly T[], docs: Record<string, unknown>) => {
  for (const v of values) if (!(v in docs)) problems.push(`content.ts: ${what} 缺少 ${v}`);
  for (const k of Object.keys(docs)) if (!values.includes(k as T)) problems.push(`content.ts: ${what} 的 ${k} 已不在程式裡`);
};

/* ---------- pages ---------- */

export function overview(): Page {
  const lim = sandboxLimits();
  const caps = Capability.options;
  const checks = capabilityChecks(caps);
  const enforced = caps.filter((c) => checks.get(c)!.length > 0).length;
  const stat = (n: string | number, label: string, href: string) => `<a class="stat" href="${href}"><b>${esc(n)}</b><span>${esc(label)}</span></a>`;
  return {
    slug: "index",
    title: "模組 API",
    group: "總覽",
    lead: "PactUI 的工作空間本身沒有功能，功能都來自模組。這個網站寫的是模組**現在**能做什麼、停在哪裡，內容直接從 main 的程式產生。",
    body: [
      `<div class="stats">${stat(Object.keys(jsonSchema(ModuleManifest).properties as JS).length, "manifest 欄位", "manifest.html")}${stat(READ_SOURCES.length, "可讀資料來源", "reads.html")}${stat(
        `${enforced}/${caps.length}`,
        "權限有伺服器檢查",
        "capabilities.html",
      )}${stat(HARNESS_METHODS.length, "Harness API 方法", "server-code.html")}${stat(Object.keys(MCP_TOOLS).length, "MCP 工具", "mcp.html")}${stat(ErrorCode.options.length, "錯誤碼", "errors.html")}</div>`,
      h2("what", "模組是什麼"),
      p("模組是一個 zip 套件，根目錄放 `" + MANIFEST_FILE + "`。Manifest 宣告五件事，伺服器只照宣告的內容讓模組運作："),
      table(
        ["宣告", "意思", "參考"],
        [
          ["`interfaces`", "在工作空間 rail 上出現的工作介面", "[InterfaceContribution](manifest.html#interface)"],
          ["`collections`", "模組自己的資料：記錄的 JSON Schema 與狀態", "[CollectionDecl](manifest.html#collection)"],
          ["`actions`", "人、agent、API 改變資料的唯一方式", "[ActionDecl](manifest.html#action)"],
          ["`reads`", "要讀工作空間的哪些欄位（逐一列出）", "[可讀欄位](reads.html)"],
          ["`capabilities`", "要求的權限，安裝時由人核准", "[權限](capabilities.html)"],
        ].map((r) => r.map((c) => md(c))),
      ),
      p("動作可以帶一段伺服器程式（`harness` 的 `command` 層），在沙盒裡執行，只能透過 Harness API 讀寫。"),
      h2("lifecycle", "從寫好到能用"),
      `<ol class="flow">
        <li><b>打包</b><span><code>pactui module check</code>、<code>pack</code>，或 agent 用 <code>pactui_module_pack</code></span></li>
        <li><b>發布</b><span>組織 owner／admin 上傳；agent 發布要先經人核准</span></li>
        <li><b>安裝</b><span>工作空間管理者核准權限與讀取欄位</span></li>
        <li><b>接上</b><span>接到工作空間內的專案，介面加到 rail</span></li>
        <li><b>互動</b><span>介面、REST、MCP 都只能呼叫宣告的動作</span></li>
      </ol>`,
      p("每一步的 API 見 [REST API](rest.html)；接上與拔掉都不需要重新啟動伺服器、Runner 或重新整理頁面。"),
      h2("surfaces", "四個介面"),
      table(
        ["介面", "給誰", "入口"],
        [
          ["[Manifest](manifest.html)", "模組作者", `<code>${esc(MANIFEST_FILE)}</code>`],
          ["[伺服器程式與 Harness API](server-code.html)", "模組作者", "<code>module.exports = { actions, on }</code>"],
          ["[REST API](rest.html)", "介面、腳本、整合", `<code>${esc(API_BASE)}</code>`],
          ["[MCP](mcp.html)", "Agent", `<code>${esc(MCP_PATH)}</code>，動作以 <code>&lt;模組 ID&gt;.&lt;動作&gt;</code> 出現`],
        ].map((r) => r.map((c) => (c.startsWith("<") ? c : md(c)))),
      ),
      h2("limits", "數字上的邊界"),
      table(
        ["項目", "值", "出處"],
        [
          ["套件大小上限", `${(MAX_PACKAGE_BYTES / 1024 / 1024).toFixed(0)} MB`, pin(loc(KIT, "MAX_PACKAGE_BYTES ="))],
          ["每次掛勾呼叫的期限", `${lim.hookTimeoutMs.value / 1000} 秒`, pin(lim.hookTimeoutMs.at)],
          ["載入模組程式的期限", `${lim.loadTimeoutMs.value / 1000} 秒`, pin(lim.loadTimeoutMs.at)],
          ["`records.list` 一次最多", `${lim.recordsListMax.value} 筆`, pin(lim.recordsListMax.at)],
          ["Manifest 格式版本", "<code>2</code>", pin(loc(PROTO_WS, "specVersion: z.literal("))],
        ].map(([a, b, c]) => [md(a!), b!, c!]),
      ),
      h2("truth", "這個網站怎麼維持是真的"),
      ul([
        "欄位、型別、限制、權限、可讀欄位、錯誤碼、MCP 工具、路由，都在建置時從程式讀出來，不是手抄。",
        "每個事實旁邊的 `檔名:行` 指向產生這一頁的那個 commit。",
        "程式多了一個欄位、權限或錯誤碼而文件沒寫說明，建置會失敗；文件寫了程式已經沒有的東西，也會失敗。",
        "「讀取這個欄位的程式」與「伺服器檢查位置」是掃描程式得到的：掃不到就標「目前沒有程式讀取」或「只宣告」，代表格式接受但沒有行為。",
        "路由清單比對 protocol 的 `ENDPOINTS` 與伺服器實際註冊的路由，不一致的列在 [能力邊界](boundary.html)。",
      ]),
    ].join("\n"),
  };
}

export function manifestPage(): Page {
  const js = read(JSONSCHEMA);
  const kw = /Covers the\s+\* keywords module manifests use in this version: ([^.]+)\./.exec(js.replace(/\r?\n/g, " "))?.[1];
  if (!kw) throw new DocsError(`${JSONSCHEMA}: supported keyword list not found`);
  return {
    slug: "manifest",
    title: "Manifest 參考",
    group: "模組作者",
    lead: `套件根目錄的 \`${MANIFEST_FILE}\`。下面的型別與限制來自 protocol 的 zod schema，上傳、\`module check\` 與 \`pactui_module_check\` 用的是同一份。`,
    body: [
      h2("manifest", "ModuleManifest"),
      fieldTable("ModuleManifest", ModuleManifest, loc(PROTO_WS, "export const ModuleManifest = z.object")),
      h2("interface", "InterfaceContribution"),
      fieldTable("InterfaceContribution", InterfaceContribution, loc(PROTO_WS, "export const InterfaceContribution = z.object")),
      note("上傳模組這一版沒有前端程式。PactUI 用第一個有 `states` 的集合畫看板：欄位是各個狀態；新增卡片呼叫 `create_<集合>`；拖曳或「移到…」呼叫 `move`，帶 `{ recordId, to }`；有 `assign` 動作時每張卡片可以改派 Worker。", "warn"),
      `<p class="src">畫法出處：${pin(loc("apps/web/src/features/modules/ModuleBoardPage.tsx", "export function boardShape"))}</p>`,
      h2("collection", "CollectionDecl"),
      fieldTable("CollectionDecl", CollectionDecl, loc(PROTO_WS, "export const CollectionDecl = z.object")),
      h2("action", "ActionDecl"),
      fieldTable("ActionDecl", ActionDecl, loc(PROTO_WS, "export const ActionDecl = z.object")),
      h2("fieldread", "FieldRead（reads 的每一項）"),
      fieldTable("FieldRead", FieldRead, loc(PROTO_WS, "export const FieldRead = z.object")),
      h2("jsonschema", "集合與動作的 JSON Schema"),
      p("記錄的 `schema`、動作的 `inputSchema`、模組的 `configSchema` 用伺服器內建的精簡驗證器，只認得這些關鍵字："),
      `<p class="kw">${kw
        .split(/,\s*/)
        .map((k) => `<code>${esc(k.trim())}</code>`)
        .join(" ")}</p>`,
      p("其他關鍵字（例如 `format`、`$ref`、`oneOf`、`minItems`）寫了不會報錯，但**不會被檢查**。"),
      `<p class="src">出處：${pin(loc(JSONSCHEMA, "export function validateJson"))}</p>`,
      h2("check", "檢查規則"),
      p("`checkManifest` 在 schema 之外再檢查："),
      ul([
        "`reads` 宣告的每個欄位都要可讀；敏感欄位與不存在的欄位回 `field_not_readable`。",
        "`interfaces` 的 `id`、`collections` 與 `actions` 的 `name` 各自不能重複。",
        "`harness` 的每個 `entry` 檔案都要在套件裡。",
        "上傳時：`pactui.` 開頭的 ID 保留給內建模組；同 ID 同版本已發布回 `conflict`。",
      ]),
      `<p class="src">出處：${pin(loc(PROTO_WS, "export function checkManifest"))} ${pin(loc(KIT, "function entryIssues"))} ${pin(loc(MODSVC, "private checked(bytes"))}</p>`,
      h2("skeleton", "骨架"),
      p("`pactui module init <id>` 與 `pactui_module_scaffold` 產生的 manifest："),
      code(scaffold("acme.example", "範例", { kind: "user", name: "you" })[MANIFEST_FILE]!, "json"),
    ].join("\n"),
  };
}

export function readsPage(): Page {
  check("READ_SOURCE_DOCS", READ_SOURCES, READ_SOURCE_DOCS);
  const rows = READ_SOURCES.map((s) => {
    const sensitive = UNREADABLE_FIELDS.filter((u) => u.startsWith(`${s}:`)).map((u) => u.slice(s.length + 1));
    return [
      `<code class="k">${esc(s)}</code>`,
      md(READ_SOURCE_DOCS[s] ?? ""),
      `<div class="fieldlist">${READABLE_FIELDS[s].map((f) => `<code>${esc(f)}</code>`).join(" ")}</div>`,
      sensitive.length ? sensitive.map((f) => `<code class="no">${esc(f)}</code>`).join(" ") : "",
    ];
  });
  return {
    slug: "reads",
    title: "可讀欄位",
    group: "模組作者",
    lead: "模組只能讀 manifest 的 `reads` 宣告、而且安裝時被核准的欄位。欄位要逐一列出，不能用萬用字元。",
    body: [
      h2("sources", "資料來源與欄位"),
      table(["來源", "內容", "可以宣告的欄位", "永遠不能讀"], rows, "reads"),
      `<p class="src">出處：${pin(loc(PROTO_WS, "export const READABLE_FIELDS"))} ${pin(loc(PROTO_WS, "export const UNREADABLE_FIELDS"))}</p>`,
      h2("collections", "其他模組的集合"),
      p("來源寫成 `collection:<模組 ID>:<集合名稱>`，欄位依該集合的 schema，不在上表檢查。伺服器程式要讀別的模組的集合，也必須有這一項讀取被核准。"),
      h2("sensitive", "敏感欄位"),
      p("下列欄位任何模組都不能宣告，宣告了 `module check` 就失敗："),
      `<p class="kw">${UNREADABLE_FIELDS.map((u) => `<code class="no">${esc(u)}</code>`).join(" ")}</p>`,
      h2("how", "怎麼讀"),
      ul([
        "介面與腳本：`GET " + API_BASE + "/workspaces/{workspaceId}/modules/{moduleId}/data/{source}`，回傳只含核准欄位。",
        "`project` 範圍只回傳模組已接上的專案；帶 `projectId` 而模組沒接上時回 `module_not_attached`。",
        "模組停用時回 `module_disabled`；來源沒有核准時回 `capability_not_granted`。",
      ]),
      `<p class="src">出處：${pin(loc(MODSVC, "async moduleData("))}</p>`,
      boundary(
        ["讀核准的欄位，從已接上的專案讀", "讀自己與已核准的其他模組集合", "用 `sinceSeq` 只取變動過的記錄"],
        ["不能用萬用字元一次讀全部欄位", "不能讀金鑰參照、成員 email、密碼、token、Worker 綁定設定", "`project` 範圍讀不到沒接上的專案", "`FieldRead.where` 目前不會套用篩選"],
      ),
    ].join("\n"),
  };
}

export function capabilitiesPage(): Page {
  const caps = Capability.options;
  check("CAPABILITY_DOCS", caps, CAPABILITY_DOCS);
  const checks = capabilityChecks(caps);
  const rows = caps.map((c) => {
    const at = checks.get(c)!;
    return [`<code class="k">${esc(c)}</code>`, md(CAPABILITY_DOCS[c] ?? ""), at.length ? `${tag("有檢查", "ok")} ${pins(at, 3)}` : tag("只宣告，伺服器尚未檢查", "warn")];
  });
  const none = caps.filter((c) => checks.get(c)!.length === 0);
  check("CORE_KIND_DOCS", CoreKind.options, CORE_KIND_DOCS);
  return {
    slug: "capabilities",
    title: "權限與實際檢查",
    group: "模組作者",
    lead: "模組在 `capabilities` 要求權限，安裝時由工作空間管理者核准。右欄是掃描伺服器程式得到的：哪些權限真的有程式在檢查。",
    body: [
      h2("list", "權限清單"),
      table(["權限", "意思", "伺服器檢查位置（自動掃描）"], rows, "caps"),
      none.length
        ? note(
            `目前有 ${none.length} 項權限只存在於格式裡，伺服器沒有任何地方檢查：${none.map((c) => `\`${c}\``).join("、")}。核准或不核准這些權限，現在不會改變模組能做的事；模組的行為由宣告的動作、核准的讀取與下方的規則決定。`,
            "warn",
          )
        : "",
      `<p class="src">出處：${pin(loc(PROTO_WS, "export const Capability = z.enum"))}</p>`,
      h2("grant", "核准規則"),
      ul([
        "核准的權限與讀取只能是 manifest 要求的子集，多給回 `validation_failed` 或 `field_not_readable`。",
        "升級到要求更多權限的新版本時，必須在同一個請求裡送新的核准，否則回 `capability_not_granted`。",
        "內建模組在建立工作空間時自動安裝，並核准它們宣告的全部權限與讀取。",
      ]),
      `<p class="src">出處：${pin(loc(MODSVC, "function checkGrants"))} ${pin(loc(MODSVC, "A new version asking for more"))} ${pin(loc("apps/server/src/core/provision.ts", "grantedReads: m.reads"))}</p>`,
      h2("core", "核心能力（requiresCore）"),
      p("核心能力屬於工作空間，不屬於模組。模組或動作宣告需要的項目，缺少時動作回 `core_missing`。"),
      table(["項目", "意思"], CoreKind.options.map((k) => [`<code class="k">${esc(k)}</code>`, md(CORE_KIND_DOCS[k] ?? "")])),
      `<p class="src">出處：${pin(loc(MODSVC, "if (action.requiresCore?.length)"))}</p>`,
    ].join("\n"),
  };
}

export function serverCodePage(): Page {
  check("HARNESS_DOCS", HARNESS_METHODS, HARNESS_DOCS);
  const lim = sandboxLimits();
  const ex = read(`${EXAMPLE}/server.js`);
  const exShort = ex.split(/\r?\n/).slice(0, 60).join("\n");
  const hook = (t: string) => {
    const s = (EventSchemas as Record<string, z.ZodType>)[t];
    if (!s) throw new DocsError(`event ${t} not found`);
    return [`<code class="k">${esc(t)}</code>`, `<span class="ty">${typeSummary(jsonSchema(s))}</span>`];
  };
  const hookTypes = EVENT_TYPES.filter((t) => /^(dispatch|record|task|run|decision)\./.test(t));
  return {
    slug: "server-code",
    title: "伺服器程式與 Harness API",
    group: "模組作者",
    lead: "上傳模組可以帶一段伺服器程式，處理自己的動作與事件。程式跑在沙盒裡，唯一的出口是 `ctx` 上的 Harness API，每次呼叫都依安裝時的核准檢查。",
    body: [
      h2("shape", "程式的形狀"),
      p("在 manifest 加 `\"harness\": [{ \"layer\": \"command\", \"entry\": \"server.js\" }]`，檔案寫成 CommonJS："),
      code(`module.exports = {
  actions: {
    async create_card(input, ctx) { /* 回傳值就是動作的 result */ },
  },
  // 沒有對應名稱時的通用處理（可省略）
  async onAction(name, input, ctx) {},
  on: {
    async "dispatch.started"(event, ctx) { /* event = { id, type, payload, scope } */ },
  },
};`, "js"),
      table(
        ["ctx 上的資訊", "內容"],
        [
          ["`ctx.workspaceId`", "目前工作空間"],
          ["`ctx.projectId`", "目前專案；工作空間範圍呼叫時是 `null`"],
          ["`ctx.defaultWorkerId`", "工作空間的預設 Worker"],
          ["`ctx.caller`", "只在動作裡有：呼叫者（人或 agent）。事件掛勾沒有呼叫者"],
        ].map((r) => r.map(md)),
      ),
      `<p class="src">出處：${pin(loc(MODSVC, "function hookInfo("))} ${pin(loc(MODSVC, "caller: actorOf(caller) }, harnessApi(hs)"))}</p>`,
      h2("api", "Harness API"),
      table(
        ["方法", "簽章", "說明"],
        HARNESS_METHODS.map((m) => [`<code class="k">${esc(m)}</code>`, `<code class="sig">${esc(HARNESS_DOCS[m]?.sig ?? "")}</code>`, md(HARNESS_DOCS[m]?.text ?? "")]),
      ),
      `<p class="src">方法清單：${pin(loc(SOURCES.SANDBOX, "export const HARNESS_METHODS"))}　實作與檢查：${pin(loc(SOURCES.HARNESS, "export function harnessApi"))}</p>`,
      p("記錄回傳的形狀是 `{ id, collection, state, data, archived, seq, updatedAt }`；派工是 `{ id, projectId, workerId, taskId, status, runId, notBefore, error, recordId }`。"),
      h2("events", "事件掛勾 on"),
      ul([
        "只有同時滿足這些條件，`on[事件類型]` 才會被呼叫：模組是上傳的、有 `command` 進入點、已啟用、接在事件所屬的專案、被核准 `subscribe:project`。",
        "專案範圍的事件都會送；`dispatch.*` 事件依派工所屬的專案送。",
        "掛勾失敗不影響觸發它的事件，也不會回報給任何人。",
        "掛勾裡沒有呼叫者，所以不能建立、修改或取消派工（`reason: action_only`）。",
      ]),
      `<p class="src">出處：${pin(loc(MODSVC, "private async deliver(e: PactEvent)"))}</p>`,
      h3("常用事件與 payload"),
      table(["事件", "payload（程式）"], hookTypes.map(hook), "compact"),
      `<p class="src">全部事件類型：${pin(loc("packages/protocol/src/events.ts", "export const EventSchemas"))}</p>`,
      h2("sandbox", "沙盒"),
      boundary(
        [
          "用 Harness API 讀寫自己的集合，讀已核准的其他模組集合",
          "在動作裡建立、修改、取消自己建立的派工（要有對應權限）",
          "`console.log` 不會報錯（輸出不會顯示）",
          "丟出 `{ code, message, details }` 錯誤：`code` 是 API 錯誤碼時原樣回給呼叫者",
        ],
        [
          "沒有 `require`、`process`、計時器、檔案系統、網路",
          "不能用 `eval` 或 `new Function`（字串產生程式碼被關閉）",
          "不能寫別的模組的集合；看不到別人建立的派工",
          `每次呼叫 ${lim.hookTimeoutMs.value / 1000} 秒期限，逾時會終止並重開這個模組的 worker`,
          "前端：上傳模組不能帶自己的畫面程式",
        ],
      ),
      `<p class="src">出處：${pin(loc(SOURCES.SANDBOX, "Runs the server code of uploaded modules"))} ${pin(loc(SOURCES.SANDBOX, "codeGeneration: { strings: false"))} ${pin(lim.hookTimeoutMs.at)} ${pin(loc(MODSVC, "function moduleError("))}</p>`,
      h2("example", "範例"),
      p("[目標看板](example.html) 的伺服器程式開頭："),
      code(exShort + "\n…", "js"),
    ].join("\n"),
  };
}

function routeIndex(): { routes: Route[]; byShape: Map<string, Route> } {
  const routes = serverRoutes();
  return { routes, byShape: new Map(routes.map((r) => [shape(r.method, r.path), r])) };
}

export function restPage(): Page {
  const { byShape } = routeIndex();
  const keys = Object.keys(MODULE_ENDPOINT_DOCS);
  const all = ENDPOINTS as Record<string, { method: string; path: string; req?: z.ZodType }>;
  for (const k of keys) if (!all[k]) problems.push(`content.ts: MODULE_ENDPOINT_DOCS 的 ${k} 不在 ENDPOINTS`);
  const groups = [...new Set(keys.map((k) => MODULE_ENDPOINT_DOCS[k]!.group))];
  const body: string[] = [
    p(`所有路徑都在 \`${API_BASE}\` 底下。認證用登入後的 session cookie，或 \`Authorization: Bearer <token>\`。錯誤回 \`{ error: { code, message, details } }\`，代碼見 [錯誤碼](errors.html)。`),
  ];
  for (const g of groups) {
    body.push(h2(`g-${groups.indexOf(g)}`, g));
    body.push(
      table(
        ["方法與路徑", "說明", "實作"],
        keys
          .filter((k) => MODULE_ENDPOINT_DOCS[k]!.group === g && all[k])
          .map((k) => {
            const e = all[k]!;
            const r = byShape.get(shape(e.method, e.path));
            return [
              `<span class="m m-${e.method.toLowerCase()}">${e.method}</span> <code class="path">${esc(e.path)}</code>`,
              md(MODULE_ENDPOINT_DOCS[k]!.text),
              r ? pin(r.at) : tag("伺服器沒有這條路由", "warn"),
            ];
          }),
        "rest",
      ),
    );
  }
  body.push(h2("bodies", "請求內容"));
  const bodies: [string, z.ZodType][] = [
    ["POST /workspaces/{workspaceId}/modules", InstallModuleRequest],
    ["PATCH /workspaces/{workspaceId}/modules/{moduleId}", UpdateInstallationRequest],
    ["POST /actions/{actionId}/invoke", InvokeActionRequest],
    ["GET /collections/{collectionId}/records（query）", ListRecordsQuery],
    ["GET /workspaces/{workspaceId}/modules/{moduleId}/data/{source}（query）", ModuleDataQuery],
  ];
  for (const [t, s] of bodies) body.push(h3(t), shapeTable(s));
  body.push(`<p class="src">出處：${pin(loc(PROTO_API, "export const InstallModuleRequest"))} ${pin(loc(PROTO_API, "export const ENDPOINTS"))} ${pin(loc("apps/server/src/http/workspace-routes.ts", "export function registerWorkspaceRoutes"))}</p>`);
  body.push(h2("invoke", "呼叫動作時的檢查順序"));
  body.push(
    `<ol class="steps">${[
      "動作 ID 拆成模組 ID 與動作名稱，模組要已安裝、動作要存在",
      "`exposeTo` 要包含這個呼叫管道（REST 也接受 `ui`）",
      "模組已啟用；專案範圍時模組要接在這個專案",
      "`roles` 限制；不是 `read` 的動作需要可寫入的角色",
      "`requiresCore` 的核心能力都已設定",
      "`input` 符合 `inputSchema`",
      "執行：內建處理程式，或上傳模組的沙盒程式；成功後寫一筆 `action.invoked` 事件",
    ]
      .map((s) => `<li>${md(s)}</li>`)
      .join("")}</ol>`,
  );
  body.push(`<p class="src">出處：${pin(loc(MODSVC, "async invoke(caller: Caller"))}</p>`);
  return { slug: "rest", title: "REST API", group: "整合", lead: "介面、腳本與其他系統操作模組的 HTTP 端點。清單來自 protocol 的 `ENDPOINTS`，右欄是伺服器實際註冊這條路由的位置。", body: body.join("\n") };
}

export function mcpPage(): Page {
  const tools = mcpTools();
  const names = Object.keys(MCP_TOOLS);
  check("MCP_DOCS", names, MCP_DOCS);
  for (const n of names) if (!tools.some((t) => t.name === n)) problems.push(`MCP_TOOLS 的 ${n} 在 tools.ts 找不到註冊`);
  const rows = names.map((n) => {
    const t = tools.find((x) => x.name === n);
    const eff = (MCP_TOOLS as Record<string, { effect: string }>)[n]!.effect;
    return [
      `<code class="k">${esc(n)}</code>`,
      tag(eff, eff === "read" ? "mute" : eff === "write" ? "accent" : "warn"),
      `${md(MCP_DOCS[n] ?? "")}<div class="en">${esc(t?.description ?? "")}</div>`,
      t ? pin(t.at) : tag("未註冊", "warn"),
    ];
  });
  return {
    slug: "mcp",
    title: "Agent 介面（MCP）",
    group: "整合",
    lead: `Agent 透過 MCP（Streamable HTTP，\`${MCP_PATH}\`）使用 PactUI。模組的動作會變成 agent 的工具。`,
    body: [
      h2("actions", "模組動作變成工具"),
      ul([
        "用 run token 連線時，專案已接上、已啟用的模組裡，`exposeTo` 含 `agent` 的動作都會列成工具，名稱是 `<模組 ID>.<動作>`。",
        "工具說明是動作的 `description`，輸入格式由 `inputSchema` 轉換；`effect: read` 標 readOnly，`external` 標 openWorld。",
        "用個人 token 連線時不會列出模組動作。",
      ]),
      `<p class="src">出處：${pin(MCP_ACTION_TOOLS_AT())} ${pin(loc(MODSVC, "async agentActions("))}</p>`,
      h2("tools", "內建工具"),
      table(["工具", "效果", "說明（中文／程式裡的英文說明）", "註冊位置"], rows, "mcp"),
      `<p class="src">清單：${pin(loc("packages/protocol/src/mcp.ts", "export const MCP_TOOLS"))}</p>`,
      h2("publish", "Agent 發布模組"),
      p("Agent 可以自己寫模組：`pactui_module_scaffold` → 修改檔案 → `pactui_module_check` → `pactui_module_pack` → `pactui_module_publish`。發布會先開一個核准待決，人按核准後才寫進組織目錄；作者欄位會被改成這個 agent 與 run。安裝與接上仍由人做。"),
      `<p class="src">出處：${pin(loc(MODSVC, "async requestAgentPublish("))} ${pin(loc(MODSVC, "private async publishApproved("))}</p>`,
    ].join("\n"),
  };
}

export function cliPage(): Page {
  const cli = read(CLI);
  const cmds = [...cli.matchAll(/\.command\("((?:init|check|pack)[^"]*)"\)\s*\.description\("([^"]+)"\)/g)].map((m) => ({
    cmd: m[1]!,
    desc: m[2]!,
    at: loc(CLI, `.command("${m[1]}")`),
  }));
  if (cmds.length !== 3) throw new DocsError(`${CLI}: expected 3 module commands, found ${cmds.length}`);
  const zh: Record<string, string> = { init: "建立模組骨架。", check: "檢查 manifest：schema、宣告的讀取（敏感欄位會被拒絕）、名稱不重複。", pack: "檢查並打包成 `<id>-<version>.zip`，印出 SHA-256。" };
  return {
    slug: "cli",
    title: "開發工具（CLI）",
    group: "模組作者",
    lead: "`pactui` 主機程式（`apps/runner`）帶模組開發指令。檢查與打包和伺服器用同一套程式，本機通過就能上傳。",
    body: [
      h2("commands", "pactui module"),
      table(
        ["指令", "說明", "出處"],
        cmds.map((c) => [`<code class="k">pactui module ${esc(c.cmd)}</code>`, `${md(zh[c.cmd.split(" ")[0]!] ?? "")}<div class="en">${esc(c.desc)}</div>`, pin(c.at)]),
      ),
      h2("flow", "從零到上傳"),
      code(`pnpm --filter @pactui/runner dev module init acme.timeline --name 時間軸
# 編輯 acme.timeline/pactui.module.json（與 server.js）
pnpm --filter @pactui/runner dev module check acme.timeline
pnpm --filter @pactui/runner dev module pack acme.timeline
# 以組織 owner／admin 上傳
curl -X POST ${API_BASE}/modules -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/zip" --data-binary @acme.timeline/acme.timeline-1.zip`, "sh"),
      p("也可以在介面的「設定 → 模組」上傳、核准權限並啟用。"),
      h2("package", "套件規則"),
      ul([
        `zip 根目錄必須有 \`${MANIFEST_FILE}\`，大小不超過 ${(MAX_PACKAGE_BYTES / 1024 / 1024).toFixed(0)} MB。`,
        "支援未壓縮與 deflate 兩種 zip 項目。打包時檔名排序、時間固定，同樣的內容產生同樣的 SHA-256。",
        "`check` 與 `pack` 會略過點開頭的資料夾、`node_modules` 與 `.zip` 檔。",
      ]),
      `<p class="src">出處：${pin(loc(KIT, "export function unzip"))} ${pin(loc(KIT, "fixed time/date"))} ${pin(loc(CLI, "skips dot folders"))}</p>`,
    ].join("\n"),
  };
}

export function errorsPage(): Page {
  const codes = ErrorCode.options;
  check("ERROR_DOCS", codes, ERROR_DOCS);
  const m25 = lineOf25();
  return {
    slug: "errors",
    title: "錯誤碼",
    group: "整合",
    lead: "REST 回 `{ error: { code, message, details } }`；MCP 工具回 `code: message` 文字。模組程式丟出的錯誤若帶有下列代碼，會原樣轉給呼叫者。",
    body: [
      h2("codes", "代碼"),
      table(
        ["代碼", "HTTP", "什麼時候"],
        codes.map((c, i) => [`<code class="k">${esc(c)}</code>${i >= m25 ? ` ${tag("M2.5", "mute")}` : ""}`, String(ERROR_STATUS[c]), md(ERROR_DOCS[c] ?? "")]),
      ),
      `<p class="src">出處：${pin(loc(PROTO_API, "export const ErrorCode = z.enum"))} ${pin(loc(PROTO_API, "export const ERROR_STATUS"))}</p>`,
    ].join("\n"),
  };
}

function lineOf25(): number {
  const text = read(PROTO_API);
  const start = text.indexOf("export const ErrorCode = z.enum");
  const block = text.slice(start, text.indexOf("]);", start));
  const before = block.slice(0, block.indexOf("// M2.5"));
  return (before.match(/"[a-z_]+"/g) ?? []).length;
}

export function builtinPage(): Page {
  const rows = BUILTIN_MODULES.map((m) => [
    `<code class="k">${esc(m.id)}</code><div>${esc(m.name)}</div>`,
    md(m.description ?? ""),
    (m.interfaces ?? []).map((i) => `${esc(i.label)}${i.needsProject ? " " + tag("需選專案", "mute") : ""}`).join("<br>"),
    (m.actions ?? []).map((a) => `<code>${esc(a.name)}</code>`).join(" "),
    (m.capabilities ?? []).map((c) => `<code>${esc(c)}</code>`).join(" "),
    (m.requiresCore ?? []).map((c) => `<code>${esc(c)}</code>`).join(" "),
  ]);
  return {
    slug: "builtin",
    title: "內建模組",
    group: "參考",
    lead: "PactUI 自己的功能也是模組：由伺服器發布到組織目錄（`origin: builtin`），每個工作空間自動安裝，但不會自動接到專案。",
    body: [
      h2("list", "清單"),
      table(["模組", "說明", "介面", "動作", "權限", "需要的核心能力"], rows, "builtin"),
      p(`新工作空間的 rail 一開始只有：${DEFAULT_RAIL.map((r) => `\`${r.moduleId}\``).join("、")}。`),
      `<p class="src">出處：${pin(loc(BUILTIN, "export const BUILTIN_MODULES"))} ${pin(loc(BUILTIN, "export const DEFAULT_RAIL"))}</p>`,
      note("內建模組的畫面是 PactUI 網頁程式的一部分，動作的處理程式寫在伺服器裡；它們用的格式和上傳模組相同，但上傳模組不能提供自己的畫面。"),
    ].join("\n"),
  };
}

export function examplePage(): Page {
  const manifest = read(`${EXAMPLE}/pactui.module.json`);
  const server = read(`${EXAMPLE}/server.js`);
  return {
    slug: "example",
    title: "範例：目標看板",
    group: "參考",
    lead: "`example.goal-board`：用看板規劃要送出的 prompt。拖到「代辦」就排進 Worker 的佇列，執行時自動移到「進行」，結束移到「完成」。這是 repo 裡實際上傳測試用的模組。",
    body: [
      h2("uses", "用到的東西"),
      ul([
        "一個 `project` 範圍、有四個狀態的集合 `card`，PactUI 依狀態畫看板。",
        "三個動作 `create_card`、`move`、`assign`，介面、agent、API 都能呼叫。",
        "`dispatch:create`、`dispatch:cancel`：拖到「代辦」建立派工，拖回「計劃」取消。",
        "`subscribe:project`：`on` 掛勾收派工的開始、結束、失敗，帶動卡片狀態。",
      ]),
      h2("manifest", "pactui.module.json"),
      `<p class="src">${pin({ file: `${EXAMPLE}/pactui.module.json`, line: 1 }, `${EXAMPLE}/pactui.module.json`)}</p>`,
      code(manifest, "json"),
      h2("server", "server.js"),
      `<p class="src">${pin({ file: `${EXAMPLE}/server.js`, line: 1 }, `${EXAMPLE}/server.js`)}</p>`,
      code(server, "js"),
    ].join("\n"),
  };
}

export function boundaryPage(): Page {
  const { routes, byShape } = routeIndex();
  const all = ENDPOINTS as Record<string, { method: string; path: string }>;
  const declared = new Set(Object.values(all).map((e) => shape(e.method, e.path)));
  const missing = Object.entries(all).filter(([, e]) => !byShape.has(shape(e.method, e.path)));
  const undeclared = routes.filter((r) => !declared.has(shape(r.method, r.path)) && !r.path.startsWith("/teams"));
  const caps = Capability.options;
  const checks = capabilityChecks(caps);
  const declaredOnly = caps.filter((c) => checks.get(c)!.length === 0);
  const unusedFields = Object.entries(FIELD_DOCS)
    .filter(([, d]) => d.use && usage(d.use).length === 0)
    .map(([k]) => k);
  return {
    slug: "boundary",
    title: "能力邊界總表",
    group: "總覽",
    lead: "模組這一版做得到與做不到的事集中在這裡。下方三張表是建置時自動比對出來的：格式有、但程式還沒有行為的地方。",
    body: [
      h2("summary", "做得到與做不到"),
      boundary(
        [
          "由開發者或 agent 打包，上傳到組織目錄（agent 要經人核准）",
          "熱插拔：安裝、接上、拔掉、停用都不需要重新啟動",
          "宣告集合與狀態，PactUI 自動畫成看板",
          "宣告動作，同時給介面、REST、MCP 使用",
          "在沙盒裡跑伺服器程式，讀寫自己的集合、建立派工、回應專案事件",
          "逐欄宣告要讀的工作空間資料",
          "依賴其他模組或集合契約，安裝時檢查",
        ],
        [
          "上傳模組不能帶自己的前端畫面",
          "沙盒裡沒有網路、檔案、計時器、`require`，不能呼叫外部服務",
          "伺服器程式沒有可以呼叫的 LLM 或 agent 方法；要 agent 做事只能建立派工",
          "不能寫別的模組的集合，不能改任務、待決等核心資料（Harness API 沒有這些方法）",
          "不能讀敏感欄位，不能用萬用字元讀欄位",
          "事件掛勾失敗沒有回報",
          `大部分權限只是宣告（${declaredOnly.length}/${caps.length} 項沒有伺服器檢查）`,
        ],
      ),
      h2("caps", "只宣告、沒有檢查的權限"),
      declaredOnly.length ? `<p class="kw">${declaredOnly.map((c) => `<code>${esc(c)}</code>`).join(" ")}</p>` : p("沒有。"),
      p("詳見 [權限與實際檢查](capabilities.html)。"),
      h2("fields", "格式接受、但沒有程式讀取的欄位"),
      unusedFields.length ? `<p class="kw">${unusedFields.map((k) => `<code>${esc(k)}</code>`).join(" ")}</p>` : p("沒有。"),
      p("寫了不會報錯，也不會有任何效果。詳見 [Manifest 參考](manifest.html)。"),
      h2("routes", "契約與路由不一致"),
      p(`protocol 的 \`ENDPOINTS\` 有 ${Object.keys(all).length} 條，伺服器註冊了 ${routes.length} 條（含 \`/teams\` 舊別名）。`),
      missing.length
        ? table(["ENDPOINTS 有、伺服器沒有", ""], missing.map(([k, e]) => [`<span class="m m-${e.method.toLowerCase()}">${e.method}</span> <code class="path">${esc(e.path)}</code>`, `<code>${esc(k)}</code>`]), "compact")
        : p("ENDPOINTS 的每一條伺服器都有註冊。"),
      undeclared.length
        ? table(["伺服器有、ENDPOINTS 沒寫", "出處"], undeclared.map((r) => [`<span class="m m-${r.method.toLowerCase()}">${r.method}</span> <code class="path">${esc(r.path)}</code>`, pin(r.at)]), "compact")
        : p("伺服器的每一條路由 ENDPOINTS 都有寫。"),
    ].join("\n"),
  };
}
