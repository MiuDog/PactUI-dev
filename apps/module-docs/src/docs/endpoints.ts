/**
 * One line per REST route, keyed by `METHOD path` as the server registers it (legacy `/teams` aliases
 * are listed automatically). `auth` is only for routes that check something other than a workspace role.
 * The build fails when a route has no entry here, or an entry names a route that no longer exists.
 */
export interface EndpointDoc {
  group: string;
  text: string;
  auth?: string;
  /** Response shape for routes ENDPOINTS gives no `res` (and that do not answer 204). */
  res?: string;
}

export const API_GROUPS: { id: string; title: string; lead: string }[] = [
  { id: "auth", title: "系統與認證", lead: "伺服器狀態、首次設定、登入，以及給程式用的個人 token。" },
  { id: "workspaces", title: "工作空間與成員", lead: "工作空間是最上層的範圍，所有資料、核心能力與模組都屬於某一個工作空間。" },
  { id: "core", title: "核心能力與 LLM", lead: "工作空間共用的能力：LLM、agent 來源、執行環境、Worker。harness 用這一組取得能力，並在伺服器上呼叫 LLM。" },
  { id: "projects", title: "專案", lead: "專案在工作空間裡，有目標、工作目錄與接上的模組；任務、Run、待決都屬於某個專案。" },
  { id: "tasks", title: "任務", lead: "任務有驗收條件、狀態、指派對象與阻擋關係。狀態只能用 transition 改，而且要符合允許的轉換。" },
  { id: "runs", title: "Run 與對話紀錄", lead: "Run 是一次 agent 執行；對話紀錄（transcript）是它的訊息、思考、工具呼叫與計畫。外部 session 也是一種 Run。" },
  { id: "decisions", title: "待決", lead: "需要人回答的問題：權限、選擇、核准或輸入。agent 透過 MCP 提出，人用這一組回答。" },
  { id: "workers", title: "Worker 與派工", lead: "Worker 是工作空間的執行者，一次做一件事；派工（dispatch）是排進某個 Worker 佇列的一件工作，開始時會建立一個 Run。" },
  { id: "events", title: "事件", lead: "所有狀態都由事件推導。歷史用 REST 分頁讀，即時變化用 WebSocket 訂閱；兩者用同一個 seq 接續。" },
  { id: "modules", title: "模組：目錄、安裝、接上、rail", lead: "模組先發布到組織目錄，再安裝到工作空間（核准權限與讀取），再接到專案。依產品定位，啟用模組只在設定裡進行。" },
  { id: "data", title: "集合、記錄與動作", lead: "模組的資料放在集合裡；改資料的唯一方式是呼叫模組宣告的動作。" },
  { id: "infra", title: "Agent 來源、Runner 與執行環境", lead: "agent 從哪裡來（ACP 指令或 Ollama）、在哪台機器上跑（Runner 回報的執行環境）。" },
  { id: "admin", title: "管理後台（root）", lead: "系統管理者（`root` 帳號）用的帳號與伺服器設定。root 不是任何工作空間的成員；harness 通常用不到這一組。" },
  { id: "transfer", title: "匯出與匯入", lead: "把整個工作空間（事件、上傳模組）打包帶走，或匯入另一台伺服器。" },
];

export const ENDPOINT_DOCS: Record<string, EndpointDoc> = {
  /* admin (root) */
  "GET /admin/overview": { group: "admin", text: "組織、伺服器版本與啟動時間、帳號／工作空間／專案數量，以及系統設定。", auth: "root 帳號" },
  "GET /admin/users": { group: "admin", text: "組織裡的所有帳號，含角色、狀態、所屬工作空間數、有效登入數與最後使用時間。", auth: "root 帳號" },
  "POST /admin/users": { group: "admin", text: "建立帳號並指定組織角色（不能是 `root`）；預設同時建立個人工作空間。", auth: "root 帳號" },
  "PATCH /admin/users/{userId}": { group: "admin", text: "改名稱、組織角色或狀態。停用的帳號不能登入，持有的 token 全部失效。組織至少要留一個有效的 owner；root 自己的角色與狀態不能在這裡改。", auth: "root 帳號" },
  "POST /admin/users/{userId}/password": { group: "admin", text: "重設密碼，並登出這個帳號所有的登入（root 重設自己時保留目前這個登入）。", auth: "root 帳號" },
  "POST /admin/users/{userId}/revoke-sessions": { group: "admin", text: "強制登出：撤銷這個帳號所有的登入 token。", auth: "root 帳號" },
  "GET /admin/workspaces": { group: "admin", text: "所有工作空間，含成員數、專案數與 owner。", auth: "root 帳號" },
  "GET /admin/settings": { group: "admin", text: "系統設定：是否開放註冊、註冊時是否建立個人工作空間。", auth: "root 帳號" },
  "PATCH /admin/settings": { group: "admin", text: "修改系統設定，發出 `org.settings_changed`。", auth: "root 帳號" },
  /* auth */
  "GET /status": { group: "auth", text: "伺服器版本、API 版本、部署型態，以及是否還沒完成首次設定。不需要 token。", auth: "不需要 token" },
  "POST /setup": { group: "auth", text: "首次啟動時建立組織、owner 帳號與第一個工作空間，回傳登入 token。只能成功一次。", auth: "不需要 token；只在尚未設定時可用" },
  "POST /auth/login": { group: "auth", text: "用 email 與密碼登入，回傳 session token（`pact_s_` 開頭，7 天，使用時自動延長）。", auth: "不需要 token" },
  "POST /auth/register": { group: "auth", text: "自行註冊：以 `member` 加入組織，回傳登入 token。系統設定 `registrationCreatesWorkspace` 沒關掉時，同時建立一個個人工作空間。註冊關閉時回 `forbidden`，email 已註冊回 `conflict`。", auth: "不需要 token；root 可以關閉註冊" },
  "POST /auth/logout": { group: "auth", text: "撤銷目前這個 token。", auth: "已登入" },
  "GET /me": { group: "auth", text: "目前的使用者、組織，以及他是成員的所有工作空間。harness 啟動時通常先呼叫這個。", auth: "已登入" },
  "POST /tokens": { group: "auth", text: "建立個人 token（`pact_p_` 開頭），給 CLI、腳本與外部 harness 用。token 只在這次回應出現一次；可以設到期時間。", auth: "已登入（只能替自己建立）" },
  "GET /tokens": { group: "auth", text: "列出自己的個人 token（不含 token 值）。", auth: "已登入" },
  "DELETE /tokens/{tokenId}": { group: "auth", text: "撤銷自己的一個個人 token。", auth: "已登入（只能撤銷自己的）" },

  /* workspaces */
  "GET /workspaces": { group: "workspaces", text: "自己是成員的工作空間。預設只列 `active`；`?status=active,archived` 可以一起列。", auth: "已登入" },
  "POST /workspaces": { group: "workspaces", text: "建立工作空間，同時建立預設 Worker 並安裝內建模組。", auth: "個人版任何人；團隊版要組織 owner／admin，或組織允許 member 建立" },
  "GET /workspaces/{workspaceId}": { group: "workspaces", text: "一個工作空間，含成員與核心能力的參照（`core`）。" },
  "PATCH /workspaces/{workspaceId}": { group: "workspaces", text: "改名稱、說明、圖示或設定。支援 `If-Match`。" },
  "POST /workspaces/{workspaceId}/archive": { group: "workspaces", text: "封存工作空間。封存後只能讀取、管理成員與重新開啟。" },
  "POST /workspaces/{workspaceId}/reopen": { group: "workspaces", text: "重新開啟封存的工作空間。" },
  "POST /workspaces/{workspaceId}/members": { group: "workspaces", text: "加入成員：送 `{ userId, role }` 或 `{ email, role }`（同組織的使用者）。" },
  "PATCH /workspaces/{workspaceId}/members/{userId}": { group: "workspaces", text: "改成員的角色。" },
  "DELETE /workspaces/{workspaceId}/members/{userId}": { group: "workspaces", text: "移除成員。" },
  "GET /workspaces/{workspaceId}/projects": { group: "projects", text: "工作空間裡的專案，分頁。" },
  "POST /workspaces/{workspaceId}/projects": { group: "projects", text: "建立專案，可以同時綁工作目錄。" },

  /* core */
  "GET /workspaces/{workspaceId}/core": { group: "core", text: "核心能力的現況：LLM、agent 來源、執行環境、Worker，以及 `missing`（還沒設定的項目）。不含金鑰。" },
  "PUT /workspaces/{workspaceId}/core": { group: "core", text: "設定工作空間用哪個 LLM 端點、哪些 agent 來源（順序是預設優先序）、哪個預設執行環境。只放參照；預設 Worker 要用 rebind 改。" },
  "GET /workspaces/{workspaceId}/context": { group: "core", text: "harness 的起點：工作空間、核心能力、（可選）專案與工作目錄、接上的模組、（可選）任務與它的未決待決。帶 `projectId`、`taskId` 縮小範圍。和 MCP 的 `pactui_get_context` 同形狀。" },
  "GET /workspaces/{workspaceId}/llm-endpoints": { group: "core", text: "工作空間的 LLM 端點。`check.keyPresent` 表示伺服器環境變數裡有沒有對應的金鑰；金鑰本身永遠不回傳。" },
  "POST /workspaces/{workspaceId}/llm-endpoints": { group: "core", text: "新增 LLM 端點。金鑰用 `keyRef: \"secret:<NAME>\"` 指向伺服器環境變數 `PACTUI_SECRET_<NAME>`；`baseUrl` 必須是 https（Ollama 與 localhost 除外）。" },
  "GET /llm-endpoints/{endpointId}": { group: "core", text: "一個 LLM 端點。" },
  "PATCH /llm-endpoints/{endpointId}": { group: "core", text: "改 LLM 端點；`provider` 不能改。" },
  "DELETE /llm-endpoints/{endpointId}": { group: "core", text: "刪除 LLM 端點；正被核心能力使用時回 `in_use`。" },
  "POST /llm-endpoints/{endpointId}/check": { group: "core", text: "實際連一次供應商，回延遲與錯誤，並寫一筆 `llm_endpoint.checked`。" },
  "POST /llm-endpoints/{endpointId}/complete": { group: "core", text: "用指定端點完成一次對話（不串流）。由伺服器呼叫供應商，金鑰不離開伺服器；失敗回 `llm_failed`，`details.reason` 說明原因。" },
  "POST /workspaces/{workspaceId}/llm/complete": { group: "core", text: "用工作空間核心能力設定的 LLM 完成一次對話。沒有設定 LLM 時回 `core_missing`（`details.missing: [\"llm\"]`）。外部 harness 建議用這一條，不必知道端點 ID。" },

  /* projects */
  "GET /projects/{projectId}": { group: "projects", text: "一個專案：目標、工作目錄、成員、接上的模組。" },
  "PATCH /projects/{projectId}": { group: "projects", text: "改名稱或目標。支援 `If-Match`。" },
  "POST /projects/{projectId}/archive": { group: "projects", text: "封存專案；封存後不能再寫入（`project_archived`）。" },
  "POST /projects/{projectId}/reopen": { group: "projects", text: "重新開啟專案。" },
  "PUT /projects/{projectId}/workdir": { group: "projects", text: "綁定專案的工作目錄：哪個執行環境、哪個路徑、直接用資料夾或 git worktree。" },

  /* tasks */
  "GET /projects/{projectId}/tasks": { group: "tasks", text: "專案的任務，可依狀態（逗號分隔）、指派對象（ID 或 `none`）、標籤、上層任務篩選。" },
  "POST /projects/{projectId}/tasks": { group: "tasks", text: "建立任務，可以帶驗收條件、上層任務、標籤、指派與阻擋關係。" },
  "GET /tasks/{taskId}": { group: "tasks", text: "一個任務，含驗收條件與子任務進度。" },
  "PATCH /tasks/{taskId}": { group: "tasks", text: "改標題、說明、標籤、驗收條件、排序或阻擋關係。不能改狀態（送 `status` 回 400）。支援 `If-Match`。" },
  "POST /tasks/{taskId}/transition": { group: "tasks", text: "改狀態；不在允許的轉換裡回 `invalid_transition`。可以順便給新的排序。" },
  "POST /tasks/{taskId}/assign": { group: "tasks", text: "指派給使用者或 Worker，取代原本的指派對象。" },
  "POST /tasks/{taskId}/unassign": { group: "tasks", text: "取消指派。" },

  /* events */
  "GET /events": { group: "events", res: "`{ items: EventEnvelopeBase[], nextCursor }`；`nextCursor` 是最後一筆的 seq，沒有更多時為 `null`", text: "讀一個範圍（`scope=workspace:wsp_…` 或 `project:prj_…`）的事件，依 seq 遞增。`afterSeq` 從哪裡之後開始；`types` 用逗號分隔，可寫 `task.*`。事件只能讀，不能改或刪（其他方法回 405）。" },

  /* runs */
  "GET /projects/{projectId}/runs": { group: "runs", text: "專案的 Run，可依狀態與任務篩選。" },
  "POST /projects/{projectId}/runs": { group: "runs", text: "直接開一個 Run：指定 agent 來源與第一則輸入。要排隊、交給 Worker 時改用派工。" },
  "GET /runs/{runId}": { group: "runs", text: "一個 Run：狀態、用量、停止原因。" },
  "GET /runs/{runId}/transcript": { group: "runs", text: "Run 的完整對話紀錄：訊息、思考、工具呼叫（含 diff）、計畫、狀態變化。這是 agent 工作過程的記憶來源。" },
  "POST /runs/{runId}/messages": { group: "runs", text: "在進行中的 Run 送一則訊息給 agent。" },
  "POST /runs/{runId}/cancel": { group: "runs", text: "取消 Run。" },
  "POST /projects/{projectId}/session-tokens": { group: "runs", text: "替外部 agent（例如自己開的 Claude Code）建立一個外部 session：回傳 `pact_x_` token 與它的 Run。這個 token 只能連 MCP，範圍限這個專案。" },

  /* decisions */
  "GET /projects/{projectId}/decisions": { group: "decisions", text: "專案的待決，`?status=open` 只列未回答的。" },
  "GET /decisions/{decisionId}": { group: "decisions", text: "一個待決與它的回答。" },
  "POST /decisions/{decisionId}/resolve": { group: "decisions", text: "回答待決：選一個選項（`optionId`）或填文字（`text`）。以它為阻擋的任務會移除這個阻擋；沒有其他阻擋的 `blocked` 任務回到 `in_progress`。" },

  /* workers & dispatches */
  "GET /workspaces/{workspaceId}/workers": { group: "workers", text: "工作空間的 Worker，可依專案與狀態篩選。" },
  "POST /workspaces/{workspaceId}/workers": { group: "workers", text: "建立 Worker：名稱、職責、綁定（agent 來源、執行環境、harness）。" },
  "GET /workers/{workerId}": { group: "workers", text: "一個 Worker。" },
  "PATCH /workers/{workerId}": { group: "workers", text: "改名稱或職責。" },
  "POST /workers/{workerId}/rebind": { group: "workers", text: "換 Worker 的綁定（agent 來源、執行環境、harness、設定）。預設 Worker 只能這樣改。" },
  "POST /workers/{workerId}/pause": { group: "workers", text: "暫停：不再從佇列取新的派工。" },
  "POST /workers/{workerId}/resume": { group: "workers", text: "恢復取派工。" },
  "POST /workers/{workerId}/retire": { group: "workers", text: "退役 Worker。預設 Worker 不能退役（`validation_failed`），佇列還有排隊或執行中的派工時回 `in_use`。" },
  "GET /workers/{workerId}/queue": { group: "workers", text: "Worker 的佇列，依順序，含 `position`。" },
  "GET /workspaces/{workspaceId}/dispatches": { group: "workers", text: "工作空間的派工，可依狀態篩選（逗號分隔）。" },
  "POST /workspaces/{workspaceId}/dispatches": { group: "workers", text: "派工：把一段輸入排進 Worker 的佇列（沒指定就用預設 Worker），可以綁任務、設最早開始時間。同一個任務已經有別的 Worker 的派工時回 `task_already_assigned`。harness 要 agent 做事就用這一條。" },
  "GET /projects/{projectId}/dispatches": { group: "workers", text: "專案的派工。" },
  "GET /dispatches/{dispatchId}": { group: "workers", text: "一個派工：狀態、佇列位置、開始後的 Run。" },
  "PATCH /dispatches/{dispatchId}": { group: "workers", text: "改還在排隊的派工（換 Worker、改輸入或時間）；已經開始回 `dispatch_started`。" },
  "POST /dispatches/{dispatchId}/cancel": { group: "workers", text: "取消排隊中的派工；已經開始回 `dispatch_started`（要停就取消它的 Run）。" },

  /* modules */
  "POST /modules": { group: "modules", text: "上傳模組套件（`application/zip`，或 JSON `{ packageBase64 }`）到組織目錄。", auth: "組織 owner 或 admin" },
  "GET /modules": { group: "modules", text: "組織目錄，每個模組只列最新版；`?origin=builtin,uploaded` 篩選。", auth: "已登入" },
  "GET /modules/{moduleId}/versions/{version}": { group: "modules", text: "目錄裡的一個模組版本，含完整 manifest。", auth: "已登入" },
  "GET /modules/{moduleId}/versions/{version}/files": { group: "modules", text: "讀模組套件裡的一個檔案（`?path=ui/index.html`），給 iframe app 的畫面用。文字檔以 UTF-8 回傳，其他以 base64；`pactui.module.json` 不提供。找不到回 `not_found`。", auth: "已登入" },
  "GET /workspaces/{workspaceId}/modules": { group: "modules", text: "工作空間安裝的模組與它們被核准的權限、讀取。" },
  "POST /workspaces/{workspaceId}/modules": { group: "modules", text: "安裝模組並核准權限與讀取（只能是 manifest 要求的子集）；會檢查依賴的模組與契約。" },
  "PATCH /workspaces/{workspaceId}/modules/{moduleId}": { group: "modules", text: "升級版本、啟用／停用、改設定或核准。升級到要求更多權限的版本時要同時送新的核准。" },
  "DELETE /workspaces/{workspaceId}/modules/{moduleId}": { group: "modules", text: "解除安裝：同時從所有專案拔掉、從 rail 移除它的介面。" },
  "GET /workspaces/{workspaceId}/modules/{moduleId}/data/{source}": { group: "modules", res: "`{ items, nextCursor }`；每一項只含核准的欄位", text: "用某個模組被核准的讀取讀資料：只回核准的欄位。`source` 是可讀來源或 `collection:<模組>:<集合>`。" },
  "GET /projects/{projectId}/modules": { group: "modules", text: "接在專案上的模組。" },
  "POST /projects/{projectId}/modules": { group: "modules", text: "把已安裝的模組接到專案。" },
  "PATCH /projects/{projectId}/modules/{moduleId}": { group: "modules", text: "改模組在這個專案的設定（`{ config }`）。" },
  "DELETE /projects/{projectId}/modules/{moduleId}": { group: "modules", text: "從專案拔掉模組。" },
  "GET /workspaces/{workspaceId}/interfaces": { group: "modules", text: "rail 上的介面，依順序。" },
  "POST /workspaces/{workspaceId}/interfaces": { group: "modules", text: "把模組的一個介面加到 rail。依產品定位，之後只保留排序與改名，啟用改在設定裡進行（規劃中）。" },
  "PATCH /workspace-interfaces/{itemId}": { group: "modules", text: "改 rail 項目的顯示名稱或位置（`before`／`after`）。" },
  "DELETE /workspace-interfaces/{itemId}": { group: "modules", text: "從 rail 移除一個介面。" },

  /* data */
  "GET /workspaces/{workspaceId}/collections": { group: "data", text: "工作空間裡所有模組註冊的集合與 schema。" },
  "GET /projects/{projectId}/collections": { group: "data", text: "專案接上的模組的集合。" },
  "GET /collections/{collectionId}/records": { group: "data", text: "集合的記錄，可依範圍、狀態篩選；`sinceSeq` 只取之後變動的記錄，適合增量同步。" },
  "POST /actions/{actionId}/invoke": { group: "data", text: "呼叫模組動作（`<模組 ID>.<動作>`），回傳結果與產生的事件 ID。這是寫入模組資料的唯一方式。" },

  /* infra */
  "GET /workspaces/{workspaceId}/agent-sources": { group: "infra", text: "agent 來源與它在各執行環境的可用狀態。" },
  "POST /workspaces/{workspaceId}/agent-sources": { group: "infra", text: "新增 agent 來源：ACP 指令（例如 `claude-agent-acp`）或 Ollama 模型。環境變數可以用 `secret:<名稱>`，讀取時遮蔽。" },
  "DELETE /agent-sources/{sourceId}": { group: "infra", text: "刪除 agent 來源；核心能力或 Worker 還在用時回 `in_use`。" },
  "POST /agent-sources/{sourceId}/check": { group: "infra", text: "重新檢查 agent 來源在各執行環境能不能用。" },
  "GET /workspaces/{workspaceId}/harnesses": { group: "infra", res: "`{ items: { id, version, name, form, scopeLevel, layer }[] }`", text: "可以綁到 Worker 或 Run 的內建 harness。" },
  "POST /workspaces/{workspaceId}/runners/pairing-codes": { group: "infra", text: "產生 Runner 配對碼（10 分鐘有效），在要執行 agent 的機器上用 `pactui runner pair` 輸入。" },
  "POST /runners/pair": { group: "infra", text: "Runner 用配對碼換取自己的 token。配對碼本身就是憑證。", auth: "不需要 token（用配對碼）" },
  "GET /workspaces/{workspaceId}/runners": { group: "infra", text: "工作空間的 Runner 與連線狀態。" },
  "POST /runners/{runnerId}/revoke": { group: "infra", text: "撤銷 Runner，它的連線立刻失效。" },
  "GET /workspaces/{workspaceId}/environments": { group: "infra", text: "Runner 回報的執行環境：作業系統、允許的根目錄、可用的 agent 指令、GPU、Ollama。" },
  "GET /environments/{environmentId}": { group: "infra", text: "一個執行環境。" },
  "POST /environments/{environmentId}/check": { group: "infra", text: "請 Runner 重新檢查這個環境；Runner 離線時回 `runner_offline`。" },

  /* transfer */
  "POST /workspaces/{workspaceId}/export": { group: "transfer", res: "`{ manifest: WorkspaceExportManifest, filename, packageBase64, download }`（`download` 是 data URL）", text: "匯出工作空間：事件（events.jsonl）與上傳模組打成 zip，回傳 manifest 與 base64 內容。" },
  "POST /workspaces/import": { group: "transfer", res: "`{ workspaceId, eventCount }`", text: "匯入匯出的 zip（`application/zip` 或 `{ packageBase64 }`）；同 ID 的工作空間已存在時回 `workspace_exists`。", auth: "組織 owner 或 admin" },
};
