/**
 * The words people wrote: one explanation per schema field, enum value and tool. The build fails when
 * the code gains a field, capability, source, error code, method or tool that has no entry here, and
 * when an entry here names something the code no longer has. Keep explanations to what the code does.
 */

/** Field docs: `<Schema>.<field>` → explanation. `use` is a pattern for the code that reads the field. */
export interface FieldDoc {
  text: string;
  use: RegExp | null;
}

const f = (text: string, use: RegExp | null): FieldDoc => ({ text, use });

export const FIELD_DOCS: Record<string, FieldDoc> = {
  /* ModuleManifest */
  "ModuleManifest.specVersion": f("Manifest 格式版本。這一版只接受 `2`。", null),
  "ModuleManifest.id": f("反向網域格式的模組 ID，例如 `acme.timeline`。`pactui.` 開頭保留給內建模組，上傳時會被拒絕。", /manifest\.id\.startsWith\("pactui\."\)/),
  "ModuleManifest.version": f("整數版本，同一個 ID 每次發布都要遞增；同版本重複發布回 `conflict`。", /getModule\(manifest\.id, manifest\.version\)/),
  "ModuleManifest.displayVersion": f("給人看的版本字串（例如 `1.2.0`）。", /displayVersion/),
  "ModuleManifest.name": f("模組名稱，1 至 40 字。介面上沒有標籤時用它當名稱。", /manifest\.name/),
  "ModuleManifest.description": f("一段說明，設定頁的模組清單會顯示。", /manifest\.description/),
  "ModuleManifest.author": f("作者：`kind` 是 `user` 或 `agent`。由 agent 經 MCP 發布時，伺服器會改寫成該 agent 與 run。", /author: \{ kind: "agent"/),
  "ModuleManifest.requiresCore": f("整個模組需要的核心能力（`llm`、`agents`、`runtime`、`workers`）。", /manifest\.requiresCore|m\.requiresCore/),
  "ModuleManifest.interfaces": f("工作介面：出現在工作空間左側 rail 的入口。見下方「InterfaceContribution」。", /manifest\.interfaces/),
  "ModuleManifest.panels": f("面板宣告，格式未定（任意物件）。", /manifest\.panels|m\.panels/),
  "ModuleManifest.collections": f("模組自己的資料集合（記錄的結構與狀態）。安裝時註冊到工作空間。見「CollectionDecl」。", /manifest\.collections/),
  "ModuleManifest.actions": f("模組提供的動作：人、agent 與 API 只能用動作改變模組的資料。見「ActionDecl」。", /manifest\.actions/),
  "ModuleManifest.harness": f("Harness 進入點。`layer: \"command\"` 的 `entry` 是伺服器程式（在沙盒執行），檔案必須在套件裡。", /\.harness\?\.(find|some)/),
  "ModuleManifest.requires": f("相依：`modules`（模組 ID 與最低版本）與 `contracts`（需要已安裝模組提供的集合契約）。安裝或升級時檢查，缺少時回 `module_dependency_missing` 並列出可提供的模組。", /m\.requires\.(modules|contracts)/),
  "ModuleManifest.reads": f("宣告要讀取的欄位。只能宣告「可讀欄位」頁列出的欄位，不能用萬用字元；敏感欄位一律拒絕。", /m\.reads|manifest\.reads/),
  "ModuleManifest.capabilities": f("要求的權限。安裝時由工作空間管理者核准其中一部分或全部。見「權限」頁。", /manifest\.capabilities|m\.capabilities/),
  "ModuleManifest.configSchema": f("模組設定的 JSON Schema；安裝與改設定時以它驗證 `config`。", /m\.configSchema/),
  "ModuleManifest.entry": f("頂層進入點欄位。伺服器程式請改用 `harness` 的 `command` 層。", /manifest\.entry\b|m\.entry\b/),
  "ModuleManifest.migrations": f("版本間的資料遷移宣告（`from`、`to`、`entry`）。", /manifest\.migrations|m\.migrations/),

  /* InterfaceContribution */
  "InterfaceContribution.id": f("介面 ID，模組內唯一，小寫英數、`_`、`-`，最多 40 字。", /i\.id === req\.interfaceId|x\.id === i\.interfaceId/),
  "InterfaceContribution.label": f("rail 上的名稱，最多 12 字；工作空間可以另外改名。", /interfaces(\.find\([^)]*\)\?|\[0\]\?)\.label/),
  "InterfaceContribution.icon": f("圖示，SVG 字串，最多 4000 字。", /interfaces[^;]*\.icon/),
  "InterfaceContribution.stage": f("主畫面的視圖名稱 `{ view }`。上傳模組目前沒有前端程式，PactUI 一律依集合狀態畫成看板，不看 `view` 的值。", /stage\??\.view/),
  "InterfaceContribution.sidebar": f("左側 sidebar 的視圖名稱。", /\.sidebar\??\.view/),
  "InterfaceContribution.needsProject": f("是否要先選專案才能開。", /needsProject/),
  "InterfaceContribution.badge": f("rail 徽章：`none`、`count`、`dot`。", /interfaces[^;]*\.badge/),
  "InterfaceContribution.mobile": f("手機底部分頁的優先順序。", /interfaces[^;]*\.mobile/),

  /* CollectionDecl */
  "CollectionDecl.name": f("集合名稱，小寫英數與 `_`。完整 ID 是 `<模組 ID>:<name>`。", /`\$\{moduleId\}:\$\{name\}`|`\$\{m\.id\}:\$\{c\.name\}`|\$\{manifest\.id\}:\$\{c\.name\}/),
  "CollectionDecl.scope": f("記錄存在哪一層：`workspace`（整個工作空間一份）或 `project`（每個專案各自一份）。", /c\.scope === "workspace"/),
  "CollectionDecl.contract": f("集合契約名稱（例如 `sop.task_state@1`），讓別的模組用 `requires.contracts` 依賴它。", /c\.contract/),
  "CollectionDecl.schema": f("記錄 `data` 的 JSON Schema。建立與更新記錄時驗證；支援的關鍵字見下方。", /validateJson\(c\.schema/),
  "CollectionDecl.states": f("記錄可用的狀態。建立記錄沒給狀態時用第一個；上傳模組的看板以它當欄位。", /c\.states/),
  "CollectionDecl.uniqueBy": f("在同一個範圍內必須唯一的欄位；重複時回 `conflict`。", /c\.uniqueBy/),

  /* ActionDecl */
  "ActionDecl.name": f("動作名稱，小寫英數與 `_`。完整動作 ID 是 `<模組 ID>.<name>`。", /a\.name === name/),
  "ActionDecl.description": f("說明；agent 看到的 MCP 工具說明就是它。", /description: action\.description/),
  "ActionDecl.inputSchema": f("輸入的 JSON Schema，呼叫時驗證；也轉成 MCP 工具的輸入格式。", /action\.inputSchema/),
  "ActionDecl.outputSchema": f("輸出的 JSON Schema。", /outputSchema/),
  "ActionDecl.exposeTo": f("誰能呼叫：`ui`、`agent`、`api`。宣告 `ui` 的動作也能從 REST 呼叫（介面就是走 REST）。", /action\.exposeTo/),
  "ActionDecl.effect": f("效果：`read`、`write_internal`、`external`。不是 `read` 的動作需要寫入權限的角色；MCP 上 `external` 標為 openWorld。", /action\.effect/),
  "ActionDecl.roles": f("限定可呼叫的工作空間角色。", /action\.roles/),
  "ActionDecl.requiresCore": f("這個動作需要的核心能力；缺少時回 `core_missing`。", /action\.requiresCore/),

  /* FieldRead */
  "FieldRead.source": f("資料來源：內建來源名稱，或 `collection:<模組 ID>:<集合>`。", /r\.source/),
  "FieldRead.fields": f("欄位路徑，例如 `title`、`assignee.kind`、`acceptanceCriteria[].text`。不能用萬用字元。", /g\.fields|r\.fields/),
  "FieldRead.scope": f("`workspace` 或 `project`。`project` 只回傳模組已接上的專案的資料。", /g\.scope === "project"/),
  "FieldRead.where": f("篩選條件（任意物件）。", /\.where\b/),
};

/** Capabilities: what the grant means. Where the server checks it is computed, not written here. */
export const CAPABILITY_DOCS: Record<string, string> = {
  "task:write": "寫入任務。",
  "decision:answer": "回答待決。",
  "run:control": "啟動、傳訊與取消 Run。",
  "task:read": "舊版：讀取整筆任務（非敏感欄位），保留一個版本。新模組請用 `reads` 宣告欄位。",
  "decision:read": "舊版：讀取整筆待決，保留一個版本。",
  "run:read": "舊版：讀取整筆 Run，保留一個版本。",
  "memory:read": "讀取記憶。",
  "memory:write": "寫入記憶。",
  "message:read": "讀取 Run 的訊息。",
  "message:write": "傳送訊息到 Run。",
  "action:invoke": "呼叫動作。",
  "subscribe:project": "收到專案事件：模組伺服器程式的 `on` 掛勾只有在核准這一項時才會被呼叫。",
  "context:read": "讀取工作空間上下文。",
  "storage:module": "模組自己的儲存空間。",
  "worker:manage": "管理 Worker。",
  "dispatch:create": "在模組程式裡建立與修改派工（`ctx.dispatch.create`、`ctx.dispatch.update`）。",
  "dispatch:cancel": "在模組程式裡取消派工（`ctx.dispatch.cancel`）。",
  "llm:invoke": "呼叫工作空間設定的 LLM。",
};

export const READ_SOURCE_DOCS: Record<string, string> = {
  workspace: "工作空間本身（一筆）。",
  core: "核心能力檢視（一筆）：LLM、agent、執行環境、Worker 與缺少的項目。",
  project: "專案。`project` 範圍只回傳已接上的專案。",
  task: "任務。",
  decision: "待決。",
  run: "Run。",
  worker: "Worker。`project` 範圍時，回傳工作空間層級與已接上專案的 Worker。",
  dispatch: "派工。",
  member: "工作空間成員：只有 `userId`、`role`、`displayName`。",
};

export const CORE_KIND_DOCS: Record<string, string> = {
  llm: "工作空間的 LLM 端點。",
  agents: "至少一個可用的 agent 來源。",
  runtime: "執行環境（本機、SSH 或 Runner）。",
  workers: "預設 Worker。",
};

/** Harness API: signature + explanation. */
/**
 * Harness API (`ctx.*` in module server code), one entry per method in the order of a reference page:
 * signature, text, parameters, returns, errors it can throw. Facts checked against
 * apps/server/src/modules/harness-api.ts.
 */
export interface HarnessDoc {
  sig: string;
  text: string;
  params: { name: string; type: string; optional?: boolean; text: string }[];
  returns: { type: string; text: string };
  throws?: string[];
  notes?: string[];
}
const REC = "HarnessRecord";
const DSP = "HarnessDispatch";
export const HARNESS_DOCS: Record<string, HarnessDoc> = {
  "records.list": {
    sig: "list(query: { collection: string; state?: string; includeArchived?: boolean; limit?: number }): Promise<HarnessRecord[]>",
    text: "列出集合的記錄。集合在 `project` 範圍時只看目前專案。",
    params: [
      { name: "query.collection", type: "string", text: "集合名稱。自己的集合寫名稱（`card`），別的模組的集合寫 `<模組 ID>:<名稱>`，而且要核准對應的 `collection:` 讀取。" },
      { name: "query.state", type: "string", optional: true, text: "只列這個狀態的記錄。" },
      { name: "query.includeArchived", type: "boolean", optional: true, text: "是否包含已封存的記錄，預設 `false`。" },
      { name: "query.limit", type: "number", optional: true, text: "最多幾筆，預設與上限都是 500。" },
    ],
    returns: { type: `${REC}[]`, text: "記錄陣列。" },
    throws: ["`capability_not_granted`：讀別的模組的集合但沒有核准。", "`not_found`：集合不存在。", "`validation_failed`（`reason: project_required`）：專案範圍的集合在沒有專案的呼叫裡使用。"],
  },
  "records.get": {
    sig: "get(recordId: string): Promise<HarnessRecord | null>",
    text: "讀一筆記錄。",
    params: [{ name: "recordId", type: "string", text: "記錄 ID（`rec_…`）。" }],
    returns: { type: `${REC} | null`, text: "找不到或不在目前範圍時回 `null`，不丟錯。" },
  },
  "records.find": {
    sig: "find(collection: string, field: string, value: unknown): Promise<HarnessRecord | null>",
    text: "以欄位值找第一筆記錄（例如以 `dispatchId` 找卡片）。",
    params: [
      { name: "collection", type: "string", text: "集合名稱，規則同 `records.list`。" },
      { name: "field", type: "string", text: "`data` 裡的欄位名稱。" },
      { name: "value", type: "unknown", text: "要相等的值。" },
    ],
    returns: { type: `${REC} | null`, text: "第一筆符合的記錄；沒有就是 `null`。" },
  },
  "records.create": {
    sig: "create(collection: string, data: object, state?: string): Promise<HarnessRecord>",
    text: "建立記錄，發出 `record.created`。只能寫自己的集合。",
    params: [
      { name: "collection", type: "string", text: "自己的集合名稱。" },
      { name: "data", type: "object", text: "記錄內容，以集合的 `schema` 驗證。" },
      { name: "state", type: "string", optional: true, text: "初始狀態；省略時用集合 `states` 的第一個。" },
    ],
    returns: { type: REC, text: "建立好的記錄。" },
    throws: ["`forbidden`：寫別的模組的集合。", "`validation_failed`：不符合 schema，或狀態不在 `states` 裡。", "`conflict`：違反 `uniqueBy`。"],
  },
  "records.update": {
    sig: "update(recordId: string, patch: object): Promise<HarnessRecord>",
    text: "把 `patch` 淺層合併到 `data`，合併後重新驗證，發出 `record.updated`。",
    params: [
      { name: "recordId", type: "string", text: "自己集合裡的記錄 ID。" },
      { name: "patch", type: "object", text: "要改的欄位；沒寫的欄位不變。" },
    ],
    returns: { type: REC, text: "更新後的記錄。" },
    throws: ["`not_found`：記錄不存在或不在目前範圍。", "`forbidden`：別的模組的記錄。", "`validation_failed`、`conflict`：同 `records.create`。"],
  },
  "records.setState": {
    sig: "setState(recordId: string, state: string): Promise<HarnessRecord>",
    text: "改狀態，發出 `record.state_changed`；狀態沒變時不發事件。",
    params: [
      { name: "recordId", type: "string", text: "自己集合裡的記錄 ID。" },
      { name: "state", type: "string", text: "新狀態，必須在集合的 `states` 裡。" },
    ],
    returns: { type: REC, text: "更新後的記錄。" },
    throws: ["`validation_failed`：狀態不在 `states` 裡。", "`not_found`、`forbidden`：同 `records.update`。"],
  },
  "records.archive": {
    sig: "archive(recordId: string): Promise<{ id: string; archived: true }>",
    text: "封存記錄（不刪除），發出 `record.archived`。已封存時不再發事件。",
    params: [{ name: "recordId", type: "string", text: "自己集合裡的記錄 ID。" }],
    returns: { type: "{ id: string; archived: true }", text: "封存的記錄 ID。" },
    throws: ["`not_found`、`forbidden`：同 `records.update`。"],
  },
  "dispatch.create": {
    sig: "create(request: { prompt?: string; input?: ContentBlock[]; workerId?: string; taskId?: string; notBefore?: string | null; recordId?: string }): Promise<HarnessDispatch>",
    text: "在目前專案建立派工，派給 Worker 執行。沒指定 Worker 就用預設 Worker。",
    params: [
      { name: "request.prompt", type: "string", optional: true, text: "給 agent 的文字；和 `input` 擇一。" },
      { name: "request.input", type: "ContentBlock[]", optional: true, text: "完整的輸入內容；有寫時優先於 `prompt`。" },
      { name: "request.workerId", type: "string", optional: true, text: "指定的 Worker（`wkr_…`）。" },
      { name: "request.taskId", type: "string", optional: true, text: "相關的任務（`tsk_…`）。" },
      { name: "request.notBefore", type: "string | null", optional: true, text: "最早開始時間（ISO 8601）。" },
      { name: "request.recordId", type: "string", optional: true, text: "觸發這次派工的記錄，會記在派工的 `origin.recordId`。" },
    ],
    returns: { type: DSP, text: "建立的派工。" },
    throws: ["`capability_not_granted`：沒有核准 `dispatch:create`。", "`validation_failed`（`reason: action_only`）：在事件掛勾裡呼叫。", "`validation_failed`（`reason: project_required`）：沒有專案的呼叫。"],
  },
  "dispatch.update": {
    sig: "update(dispatchId: string, changes: { workerId?: string; notBefore?: string | null; prompt?: string; input?: ContentBlock[] }): Promise<HarnessDispatch>",
    text: "修改自己建立、尚未開始的派工。",
    params: [
      { name: "dispatchId", type: "string", text: "自己建立的派工 ID。" },
      { name: "changes", type: "object", text: "要改的欄位：`workerId`、`notBefore`、`prompt` 或 `input`。" },
    ],
    returns: { type: DSP, text: "修改後的派工。" },
    throws: ["`capability_not_granted`：沒有核准 `dispatch:create`。", "`not_found`：不是這個模組建立的派工。", "`validation_failed`（`reason: action_only`）：在事件掛勾裡呼叫。"],
  },
  "dispatch.cancel": {
    sig: "cancel(dispatchId: string): Promise<HarnessDispatch>",
    text: "取消自己建立的派工。",
    params: [{ name: "dispatchId", type: "string", text: "自己建立的派工 ID。" }],
    returns: { type: DSP, text: "取消後的派工。" },
    throws: ["`capability_not_granted`：沒有核准 `dispatch:cancel`。", "`not_found`：不是這個模組建立的派工。", "`validation_failed`（`reason: action_only`）：在事件掛勾裡呼叫。"],
  },
  "dispatch.get": {
    sig: "get(dispatchId: string): Promise<HarnessDispatch | null>",
    text: "讀自己建立的派工。",
    params: [{ name: "dispatchId", type: "string", text: "派工 ID（`dsp_…`）。" }],
    returns: { type: `${DSP} | null`, text: "別的模組或人建立的派工一律回 `null`。" },
  },
  "llm.complete": {
    sig: "complete(request: LlmCompleteRequest): Promise<LlmCompletion>",
    text: "用工作空間核心能力的 LLM 完成一次對話。",
    params: [{ name: "request", type: "LlmCompleteRequest", text: "`{ system?, messages, maxTokens?, temperature? }`，格式與 REST 的 LLM 端點相同。" }],
    returns: { type: "LlmCompletion", text: "`{ text, stopReason, usage, endpointId, provider, model, latencyMs }`。" },
    throws: [
      "`capability_not_granted`：沒有核准 `llm:invoke`。",
      "`validation_failed`（`reason: llm_action_only`）：不在 `requiresCore` 含 `llm` 的動作裡。",
      "`validation_failed`：請求格式不對。",
      "`core_missing`、`llm_failed`：工作空間沒有設定 LLM，或供應商回錯。",
    ],
    notes: ["這種動作在寫入交易之外執行，期限放寬到 180 秒；動作裡每次資料呼叫各自提交，不是一個原子操作。"],
  },
  "util.rankBetween": {
    sig: "rankBetween(a: string | null, b: string | null): Promise<string>",
    text: "產生排在 `a` 與 `b` 之間的排序字串（拖曳排序用）。",
    params: [
      { name: "a", type: "string | null", text: "前一筆的排序字串；放在最前面時是 `null`。" },
      { name: "b", type: "string | null", text: "後一筆的排序字串；放在最後面時是 `null`。" },
    ],
    returns: { type: "string", text: "介於兩者之間的新排序字串。" },
  },
};

/** MCP tools: Chinese summary next to the English description from the code. */
export const MCP_DOCS: Record<string, string> = {
  pactui_get_context: "讀取專案上下文。",
  pactui_list_tasks: "列出任務。",
  pactui_get_task: "讀一筆任務。",
  pactui_create_task: "建立任務。",
  pactui_update_task: "更新任務。",
  pactui_request_decision: "向人提出待決。",
  pactui_get_decision: "讀待決的狀態與回答。",
  pactui_post_message: "在 Run 留訊息。",
  pactui_list_workers: "列出 Worker。",
  pactui_dispatch: "建立派工。",
  pactui_get_dispatch: "讀派工。",
  pactui_list_records: "列出已接上模組的集合記錄。",
  pactui_module_scaffold: "產生新模組的骨架檔案。",
  pactui_module_check: "檢查模組（schema、宣告的讀取欄位、名稱不重複）。",
  pactui_module_pack: "檢查並打包，回傳 base64 與 SHA-256。",
  pactui_module_publish: "發布到組織目錄：先開一個核准待決，人核准後才上架。",
};

export const ERROR_DOCS: Record<string, string> = {
  invalid_request: "請求格式不對（缺參數、型別錯）。",
  unauthenticated: "沒有登入或 token 無效。",
  forbidden: "角色或身分不允許。例如只有組織 owner 或 admin 能上傳模組。",
  not_found: "找不到。沒有權限看到的東西也回這個。",
  conflict: "衝突：同版本重複發布、重複安裝、`uniqueBy` 重複。",
  invalid_transition: "狀態轉換不允許。",
  validation_failed: "內容不符合 schema、manifest 檢查失敗，或動作沒有伺服器程式（`reason: no_handler`）。",
  project_archived: "專案已封存。",
  rate_limited: "請求太頻繁。",
  setup_required: "伺服器還沒完成首次設定。",
  runner_offline: "Runner 離線。",
  environment_unavailable: "執行環境無法使用。",
  agent_unavailable: "Agent 無法使用。",
  internal: "伺服器錯誤；模組程式丟出非 API 錯誤碼的錯誤，或掛勾逾時，也回這個（`reason` 為 `hook_failed`、`hook_timeout`）。",
  capability_not_granted: "模組沒有被核准這項權限或讀取；或新版本要求更多權限，需要重新核准。",
  field_not_readable: "宣告或核准了不可讀、或不存在的欄位。",
  module_not_attached: "模組沒有接上這個專案。",
  core_missing: "需要的核心能力還沒設定；`missing` 列出缺的項目。",
  module_dependency_missing: "缺少相依模組或契約；`providers` 列出可提供的模組。",
  module_disabled: "模組已停用。",
  dispatch_started: "派工已經開始，不能再改或撤回。",
  task_already_assigned: "這個任務已經有另一個 Worker 的派工。",
  worker_unavailable: "Worker 無法使用。",
  workspace_exists: "匯入的工作空間已經存在。",
  in_use: "還在使用中，不能移除。",
  llm_failed: "呼叫 LLM 供應商失敗；`details.reason` 是 `key_missing`、`base_url_missing`、`timeout`、`unreachable`、`http_<狀態碼>` 或 `bad_response`。供應商的回應內容不會轉出。",
};
