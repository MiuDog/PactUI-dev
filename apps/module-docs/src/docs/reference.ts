/**
 * Words for the constants and helper functions `@pactui/protocol` exports. The build fails when the
 * package exports a constant without an entry here, or an entry names something no longer exported.
 */

export const CONST_DOCS: Record<string, { text: string; internal?: boolean }> = {
  AGENT_SOURCE_TEMPLATES: { text: "新增 agent 來源時可選的範本（例如 Claude Agent 的 ACP 設定）。" },
  API_BASE: { text: "REST API 的路徑前綴，所有端點都接在它後面。" },
  API_VERSION: { text: "API 版本，`GET /status` 也會回這個值。" },
  BUILTIN_HARNESSES: { text: "內建的 harness 範本（單 agent、多 agent 等），建立 Worker 時可以選。" },
  CURRENT_SCHEMA_VERSION: { text: "事件 payload 目前的格式版本。舊版本的事件讀出時會先升級。" },
  DISPATCH_TERMINAL: { text: "派工的結束狀態；到這些狀態後不會再變。" },
  EMPTY_CORE: { text: "還沒設定任何核心能力的工作空間的核心設定。" },
  ENDPOINTS: { text: "協定裡宣告的端點表：名稱、方法、路徑與請求、回應格式。REST 模組頁的方法名稱就是這張表的鍵。" },
  ERROR_STATUS: { text: "每個錯誤碼對應的 HTTP 狀態。" },
  EVENT_TYPES: { text: "所有事件類型。訂閱與查詢可以用 `task.*` 這種寫法比對。" },
  FIRST_RANK: { text: "空清單裡第一筆的排序字串；之後用 `rankBetween` 產生新的。" },
  ID_PREFIX: { text: "每種 ID 的前綴，例如專案是 `prj_`。ID 是 `<前綴>_<26 字元 ULID>`。" },
  MCP_PATH: { text: "MCP 端點的路徑（不在 `/api/v1` 底下）。" },
  MCP_TOOLS: { text: "內建 MCP 工具與它們的效果（read 或 write）。" },
  PAIRING_CODE_TTL_MS: { text: "Runner 配對碼的有效時間。", internal: true },
  READABLE_FIELDS: { text: "模組可以宣告讀取的欄位，依來源分。不在表裡的欄位，`module check` 會回 `field_not_readable`。" },
  READ_SOURCES: { text: "模組 `reads` 可以用的來源。集合另外寫成 `collection:<模組>:<集合>`。" },
  RUNNER_HEARTBEAT_MS: { text: "Runner 送心跳的間隔。", internal: true },
  RUNNER_OFFLINE_AFTER_MS: { text: "多久沒有心跳就把 Runner 視為離線。", internal: true },
  RUNNER_PROTOCOL_VERSION: { text: "Runner 與伺服器之間的協定版本。", internal: true },
  RUNNER_WS_PATH: { text: "Runner 連線用的 WebSocket 路徑。", internal: true },
  RUN_TERMINAL: { text: "Run 的結束狀態；到這些狀態後不會再變。" },
  TASK_BOARD_COLUMNS: { text: "任務看板的欄位順序。" },
  TASK_TRANSITIONS: { text: "任務狀態允許的轉換；`POST /tasks/{taskId}/transition` 只接受表裡的轉換。" },
  UNREADABLE_FIELDS: { text: "任何模組都不能讀的敏感欄位（金鑰、email、密碼、token 等）。" },
  WORKSPACE_EXPORT_FORMAT: { text: "工作空間匯出檔的格式名稱與版本。" },
  WS_MAX_REPLAY: { text: "WebSocket 訂閱最多補送幾筆舊事件；落後更多時回 `resync_required`。" },
  WS_PATH: { text: "WebSocket 端點的路徑。" },
};

export interface FnDoc {
  text: string;
  params: { name: string; type: string; optional?: boolean; text: string }[];
  returns: { type: string; text: string };
  notes?: string[];
}

export const FN_DOCS: Record<string, FnDoc> = {
  canTransition: {
    text: "任務能不能從一個狀態轉到另一個狀態，規則同 `TASK_TRANSITIONS`。",
    params: [
      { name: "from", type: "TaskStatus", text: "目前狀態。" },
      { name: "to", type: "TaskStatus", text: "目標狀態。" },
    ],
    returns: { type: "boolean", text: "允許時是 `true`。" },
  },
  checkManifest: {
    text: "檢查模組 manifest：schema、宣告的讀取（敏感或不存在的欄位會被拒絕）、名稱不重複。`pactui module check` 與伺服器上傳時用的是同一個函式。",
    params: [{ name: "input", type: "unknown", text: "manifest 的 JSON。" }],
    returns: { type: "{ manifest: ModuleManifest | null; issues: ManifestIssue[] }", text: "`issues` 是空陣列時才算通過；schema 不對時 `manifest` 是 `null`。" },
  },
  isId: {
    text: "值是不是某種 ID（前綴與長度都對）。",
    params: [
      { name: "kind", type: "IdKind", text: "ID 種類，`ID_PREFIX` 的鍵。" },
      { name: "value", type: "unknown", text: "要檢查的值。" },
    ],
    returns: { type: "boolean", text: "是這種 ID 時是 `true`。" },
  },
  matchesType: {
    text: "事件類型是否符合篩選。篩選可以寫完整類型或 `task.*`。",
    params: [
      { name: "type", type: "string", text: "事件類型。" },
      { name: "patterns", type: "readonly string[] | undefined", text: "篩選；沒有給時一律符合。" },
    ],
    returns: { type: "boolean", text: "符合時是 `true`。" },
  },
  newId: {
    text: "產生新的 ID：`<前綴>_<ULID>`，依時間排序。",
    params: [
      { name: "kind", type: "IdKind", text: "ID 種類。" },
      { name: "now", type: "number", optional: true, text: "時間（毫秒），測試用。" },
    ],
    returns: { type: "string", text: "新的 ID。" },
  },
  parseEvent: {
    text: "驗證並解析一筆事件，舊版本的 payload 會先升級。",
    params: [{ name: "input", type: "unknown", text: "事件 JSON。" }],
    returns: { type: "PactEvent", text: "目前格式的事件。" },
    notes: ["格式不對時丟出 zod 錯誤。"],
  },
  rankBetween: {
    text: "產生排在兩個排序字串之間的新字串，拖曳排序用。",
    params: [
      { name: "before", type: "string | null", text: "前一筆；放在最前面時是 `null`。" },
      { name: "after", type: "string | null", text: "後一筆；放在最後面時是 `null`。" },
    ],
    returns: { type: "string", text: "介於兩者之間的排序字串。" },
  },
  upcastEvent: {
    text: "把舊格式的事件升級成目前的格式（例如 M2.5 之前的 `team.*` 事件）。",
    params: [{ name: "e", type: "RawEvent", text: "從儲存讀出的事件。" }],
    returns: { type: "RawEvent", text: "目前格式的事件；已是目前格式時原樣回傳。" },
  },
};
