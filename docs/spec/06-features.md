# 06 功能規格與驗收條件

每項功能列出：目的、範圍、相關契約、驗收條件（AC）。AC 皆須可自動化測試，除非標記「人工」。優先級：**P0** MVP 必要、**P1** MVP 應有、**P2** MVP 可延後。

## 功能總表

| 編號 | 功能 | 領域 | 優先 |
|------|------|------|------|
| F-01 | 事件日誌與投影 | Core | P0 |
| F-02 | 即時訂閱 | Core | P0 |
| F-03 | 驗證、權限與 token | 安全 | P0 |
| F-04 | Team 與成員管理 | Scope | P0 |
| F-05 | Project 生命週期與工作區 | Scope | P0 |
| F-06 | 繼承與版本鎖定 | Scope | P1 |
| F-07 | 任務管理 | 工作狀態 | P0 |
| F-08 | 訊息與 @Worker | 工作狀態 | P0 |
| F-09 | 待決事項（Decision） | 工作狀態 | P0 |
| F-10 | Worker 管理 | Worker | P0 |
| F-11 | Run 執行與監控 | 執行 | P0 |
| F-12 | 記憶池 | 記憶 | P0 |
| F-13 | 沉澱與 Team 資產 | 記憶 | P1 |
| F-14 | Harness 註冊與執行框架 | Harness | P0 |
| F-15 | 內建 harness：單 agent 專注 | Harness | P0 |
| F-16 | 內建 harness：多角色協作 | Harness | P0 |
| F-17 | Ollama 自建迴圈 | Harness | P0 |
| F-18 | Agent 來源管理 | 接入 | P0 |
| F-19 | ACP client 端（外部 agent） | 接入 | P0 |
| F-20 | ACP agent 端（編輯器接入） | 接入 | P0 |
| F-21 | MCP server | 接入 | P0 |
| F-22 | Host Runner | 接入 | P0 |
| F-23 | PM Web UI | 介面 | P0 |
| F-24 | 匯出與重建 | 維運 | P1 |
| F-25 | 安裝與部署 | 維運 | P0 |
| F-26 | 執行環境：SSH 遠端與可用資源 | 接入 | P1（ssh）／P2（遠端 Runner） |
| F-27 | Theme 擴充 | 介面 | P1 |
| F-28 | UI 外掛 | 介面 | P1（介面定義與第一方使用）／P2（第三方載入） |
| F-29 | 行動裝置遠端操作（PWA） | 介面 | P1 |
| F-30 | 部署模式（solo／team） | 維運 | P0（solo）／P1（team） |
| F-31 | 產品模式：Personal／Team | 產品 | P0（Personal）／P1（Team） |
| F-32 | 多人即時協作：在線狀態、共同編輯 | 協作 | P1 |
| F-33 | 租約：避免同時指揮同一個 Run／Task | 協作 | P1 |
| F-34 | 角色權限與 Worker 權限（RBAC） | 安全 | P0（基本角色）／P1（Team 模式完整）／P2（自訂角色） |
| F-35 | 跨 Team 視察與管理、稽核 | 安全 | P1 |
| F-36 | 共享狀態原語、白板與懸賞模組 | 協作 | P1 |
| F-37 | Project 模組管理 | 擴充 | P1 |
| F-38 | 觸發器與排程 | 自動化 | P2（M7.5） |
| F-39 | 確定性步驟（`ctx.tools.run`） | 自動化 | P2（M7.5） |
| F-40 | 通知路由與通道 | 自動化 | P2（M7.5） |
| F-41 | 連接器框架與 OAuth | 自動化 | P2（M7.5） |
| F-42 | 預算與配額 | 安全 | P2（M7.5） |
| F-43 | 對外動作政策 | 安全 | P0（不變式與 `effect` 宣告）／P2（連接器動作） |
| F-44 | 多 session 總覽 | 介面 | P1（M4） |
| F-45 | 每 Run worktree 與路徑宣告 | 執行 | P1（M4） |
| F-46 | 資料集 | 資料 | P3（MVP 後） |

---

## F-01 事件日誌與投影（P0）

**目的**：所有狀態變更以事件追加，作為唯一真相來源（A-2）。
**契約**：[02 §3、§5](02-data-model.md#3-事件信封)

- **AC-1** 任何 API 修改請求成功後，對應 scope 的事件日誌恰好新增預期的事件，且 `seq` 連續無間隙。
- **AC-2** 同一 scope 兩個請求以相同 `expectedSeq` 並發寫入，恰好一個成功、另一個回 `409 conflict`。
- **AC-3** 事件無法經任何 API 修改或刪除（嘗試回 `405`）。
- **AC-4** 刪除所有投影表後執行重建，投影內容與重建前逐筆相同（以雜湊比對）。
- **AC-5** 寫入 `schemaVersion` 舊版的事件，經 upcaster 後投影結果正確。
- **AC-6** 串流 chunk 在 Run 結束後合併為一個 `message.posted`，長期日誌不含 `message.chunk`。

## F-02 即時訂閱（P0）

**契約**：[03 §3](03-api.md#3-websocket-即時訂閱)

- **AC-1** 訂閱 Project 後，另一個客戶端建立 Task，訂閱端在 500 毫秒內（本機）收到 `task.created`。
- **AC-2** 帶 `afterSeq` 重新訂閱，收到斷線期間的全部事件，順序與 `seq` 一致、無重複。
- **AC-3** 落後超過 10,000 筆時收到 `resync_required`。
- **AC-4** viewer 角色訂閱自己所屬 Team 的 Project 成功；訂閱不屬於自己 Team 的 Project 收到 `forbidden`。
- **AC-5** Run 進行中，訂閱端收到 `chunk` 訊息，文字順序與 agent 輸出一致。

## F-03 驗證、權限與 token（P0）

**契約**：[03 §2.1](03-api.md#21-身分)、[07 §2–3](07-nfr-security.md#2-權限矩陣)

- **AC-1** 首次啟動時引導建立 owner 帳號；未建立前所有 API 回 `503 setup_required`。
- **AC-2** 無 token 的請求回 `401`；過期 token 回 `401`。
- **AC-3** 依 [07 權限矩陣](07-nfr-security.md#2-權限矩陣) 逐格測試，結果一致。
- **AC-4** Run token 只能存取所屬 Project；存取其他 Project 一律回 `404`。
- **AC-5** Run 結束後其 Run token 立即失效。
- **AC-6** 個人 token 可撤銷，撤銷後下一個請求回 `401`。

## F-04 Team 與成員管理（P0）

- **AC-1** 建立 Team 後建立者為 owner，產生 `team.created` 與 `team.member_added`。
- **AC-2** owner 可新增、變更、移除成員；member 嘗試則回 `403`。
- **AC-3** 移除或降級最後一位 owner 回 `422`。
- **AC-4** 被移除的成員立即失去該 Team 所有 Project 的存取權（包含既有的 WebSocket 訂閱被關閉）。

## F-05 Project 生命週期與工作區（P0）

**契約**：[03 §2.3](03-api.md#23-project)、[04 §4.2 `workspace.prepare`](04-protocols.md#42-訊息)

- **AC-1** 建立 Project 時可指定目標（Markdown）與工作區（執行環境＋路徑）；路徑不在該環境 `allowedRoots` 內時回 `422`。
- **AC-2** `mode: worktree` 時，Host Runner 在指定分支建立 git worktree，Project 的 `workspace.rootPath` 指向該 worktree。
- **AC-3** 封存後所有寫入回 `422 project_archived`，讀取正常；重開後恢復寫入。
- **AC-4** 兩個 Project 的資料互不可見：以 Project A 的 Run token 呼叫任何 API 或 MCP 工具查詢 Project B 的資料，全部回 `404` 或空結果。
- **AC-5** 兩個 Project 綁定同一 repo 時，各自的 worktree 互不影響（A 的檔案變更不出現在 B）。
- **AC-6** workspace 可設 `isolation: project | run`，新建 Project 預設 `project`；設為 `run` 的行為見 F-45（[D-0021](../decisions/0021-workspace-isolation.md)）。

## F-06 繼承與版本鎖定（P1）

- **AC-1** 建立 Project 時繼承 Team 資產 v2，Project `inherited` 記錄 `{assetId, version: 2}`。
- **AC-2** Team 資產發布 v3 後，既有 Project 仍使用 v2；新建 Project 預設使用最新版。
- **AC-3** Project 執行 upgrade 到 v3 後產生 `project.asset_upgraded`，之後的新 Run 使用 v3，進行中的 Run 不受影響。
- **AC-4** Project 覆寫繼承設定不影響 Team 資產與其他 Project。

## F-07 任務管理（P0）

**契約**：[02 §4.4](02-data-model.md#44-task)、[03 §2.4](03-api.md#24-task)

- **AC-1** 建立、修改、指派、轉移狀態皆產生對應事件。
- **AC-2** 狀態轉移圖以外的轉移回 `422 invalid_transition`（逐一測試所有不允許的組合）。
- **AC-3** 可建立子任務；父任務的投影包含子任務的完成數／總數。
- **AC-4** 驗收條件可逐條標記達成；全部達成前，`in_review → done` 需附 `reason`（避免誤判）。
- **AC-5** `blockedBy` 指向未解決的 Decision 時，Decision 解決後 Task 自動回到 `in_progress`。
- **AC-6** 同一 Task 由 Web UI 與 MCP 同時修改，後到者收到 `409`，重試後成功；最終狀態與事件順序一致。

## F-08 訊息與 @Worker（P0）

- **AC-1** 在 Project 或 Task 頻道發訊息，產生 `message.posted`，訂閱者即時收到。
- **AC-2** 訊息中 @一位 `idle` 的 Worker，系統以該 Worker 的 binding 建立 Run，輸入為該訊息與頻道最近 20 則訊息。
- **AC-3** @一位 `running` 的 Worker，訊息排入該 Worker 的佇列，目前 Run 結束後依序處理（FIFO）。
- **AC-4** @`paused` 或 `retired` 的 Worker，回覆系統訊息說明無法處理，不建立 Run。
- **AC-5** Worker 的回覆出現在原頻道，作者為該 Worker。

## F-09 待決事項（P0）

**契約**：[02 §4.8](02-data-model.md#48-decision人要決定的事)、[03 §2.7](03-api.md#27-decision)

- **AC-1** agent 的權限請求未被 `toolPolicy` 自動允許時，建立 `kind=permission` 的 Decision，Run 狀態轉為 `waiting_decision`。
- **AC-2** PM 在 Web UI 回答後，Run 在 2 秒內繼續，agent 收到對應的 ACP permission outcome。
- **AC-3** 同一個 Decision 同時出現在編輯器（ACP `session/request_permission`）與 Web UI；任一端先回答即生效，另一端收到已解決並不能再回答（`409`）。
- **AC-4** 選擇「總是允許」後，同一 Worker 在同一 Project 再次請求相同工具時不再建立 Decision。
- **AC-5** Decision 可設定逾時（預設無）；逾時後轉 `expired`，harness 的 `onDecisionResolved` 收到 expired 狀態。
- **AC-6** Web UI 的「待決」清單只顯示 `open` 的 Decision，並依建立時間排序。

## F-10 Worker 管理（P0）

**契約**：[02 §4.3](02-data-model.md#43-workerd-0006)、[03 §2.5](03-api.md#25-worker)

- **AC-1** 建立 Worker 時必須指定 name、responsibility、binding；binding 的 harness config 依 manifest schema 驗證，失敗回 `422`。
- **AC-2** 替換 Worker 的 agent 來源（例如 Claude Agent → Ollama）後，Worker 的個人記憶、歷史 Run、職責不變；下一個 Run 使用新來源。
- **AC-3** 從 Team 範本建立 Project Worker，`templateRef` 記錄來源版本；修改 Project Worker 不影響範本。
- **AC-4** Worker 的個人記憶（`namespace: worker:<id>`）只在該 Worker 的 Run 中預設被檢索；其他 Worker 需明確指定才能讀取。
- **AC-5** `retire` 後不可再指派，歷史資料保留可讀。

## F-11 Run 執行與監控（P0）

**契約**：[02 §4.5](02-data-model.md#45-run)、[03 §2.6](03-api.md#26-run-與-session)

- **AC-1** 建立 Run 後狀態依序經過 `pending → running → completed`，各有對應事件。
- **AC-2** Run 的 transcript 包含所有訊息、思考、工具呼叫（含參數、結果、diff）、計畫，依 session 分組。
- **AC-3** 取消 Run 後，底層 agent 收到 ACP `session/cancel`（或 loop 中止），Run 轉 `cancelled`，5 秒內子程序結束。
- **AC-4** 負責該執行環境的 Runner 在 Run 進行中斷線，Run 轉 `failed`，`stopReason: runner_offline`；Runner 重連後不自動重跑。
- **AC-5** Run 結束時記錄 usage（token 數、耗時；有價格資訊時含成本）。
- **AC-6** 同一 Project 可同時有多個 Run（預設上限 4，可設定）；超過上限的 Run 排隊為 `pending`。

## F-12 記憶池（P0）

**契約**：[02 §4.9](02-data-model.md#49-memoryitem)、[03 §2.9](03-api.md#29-memory)、[04 §3.1](04-protocols.md#31-tools)

- **AC-1** 每條記憶都有 `source`；經 MCP 寫入時 `source` 由伺服器自動填入 actor 與 runId，客戶端無法偽造。
- **AC-2** agent 寫入的記憶預設 `proposed`；人或 harness 可 `accept`。預設查詢包含兩者，但 `accepted` 排序優先。
- **AC-3** 搜尋 `includeTeam=true` 時，結果包含 Project 與所屬 Team 的記憶，每筆標示 `scope`；永遠不包含其他 Project 的記憶。
- **AC-4** 過期記憶不出現在預設查詢，加 `includeExpired=true` 才出現。
- **AC-5** `supersede` 後舊條目不出現在預設查詢，新條目的 `supersedes` 指向舊條目。
- **AC-6** 在 1 萬條記憶的 Project 中，全文搜尋 p95 回應時間 < 300 毫秒（本機）。

## F-13 沉澱與 Team 資產（P1）

**契約**：[02 §4.12](02-data-model.md#412-team-資產與-promotion)、[03 §2.11](03-api.md#211-team-資產與沉澱)

- **AC-1** 從 Project 記憶提出沉澱，回應包含去識別預覽與報告；報告列出被移除的絕對路徑、Project 名稱、Team 成員以外的人名清單（若有設定）、符合憑證樣式（API key、token）的字串。
- **AC-2** 含有憑證樣式字串的候選，在 owner 手動確認報告前不能 approve（`422 redaction_unconfirmed`）。
- **AC-3** 只有 Team owner 能 approve／reject；approve 後發布 Team 資產新版本，`promotion.merged` 事件寫在 Team scope 且不含 Project 原文。
- **AC-4** Team 資產的版本歷史可追溯到來源 Project ID；無該 Project 權限的人看不到其內容（404）。
- **AC-5** 沉澱一律需人工審核（A-6）：harness 呼叫 `ctx.promotion.propose` 只會建立 `proposed`，不會自動合併。

## F-14 Harness 註冊與執行框架（P0）

**契約**：[05](05-harness-spec.md)

- **AC-1** 上傳格式正確的 harness 套件後可在 Team 中選用；manifest 缺必填欄位或 `specVersion` 不支援時回 `422` 並列出錯誤。
- **AC-2** 同一 `id` 上傳相同 `version` 被拒（版本不可變）。
- **AC-3** Harness 呼叫未宣告權限的 API 被拒，產生 `harness.hook_failed`。
- **AC-4** Hook 逾時或丟出例外時，Run 轉 `failed`，錯誤訊息包含 hook 名稱。
- **AC-5** Harness 無法存取檔案系統與網路（沙盒測試：嘗試 `require('fs')`、`fetch` 失敗）。
- **AC-6** 同一個 `form: any` 的 harness 能分別以 Claude Agent（proxy）與 Ollama（loop）跑完同一個測試任務。

## F-15 內建 harness：單 agent 專注（P0）

- **AC-1** 每個 session 的第一個 prompt 包含 Worker 職責與至少一條相關記憶（若存在）。
- **AC-2** 在編輯器中使用時，回合結束後 Run 保持 `running` 等待下一個 prompt。
- **AC-3** 由指派啟動時，agent 未標記完成則 Task 轉 `in_review`。
- **AC-4** Run 結束時寫入一則 `summary` 記憶（`proposed`）。

## F-16 內建 harness：多角色協作（P0）

- **AC-1** 給定一個有目標的 Task，`pm` 角色建立至少一個帶驗收條件的子任務。
- **AC-2** 子任務依序經過 `dev`（`in_progress → in_review`）與 `reviewer`（`in_review → done` 或退回）。
- **AC-3** reviewer 退回 3 次後建立 Decision 交給人，不再自動循環。
- **AC-4** 三個角色可設定不同 agent 來源，transcript 中每個 session 標示角色與來源。
- **AC-5** 端到端：以固定的測試 repo 與任務（見 [08 E2E-2](08-milestones.md)），流程能在無人介入下完成並使測試通過（允許重試 2 次，人工確認結果）。

## F-17 Ollama 自建迴圈（P0）

**契約**：[05 §5](05-harness-spec.md#5-loop-形式自建-agent-迴圈ollama)

- **AC-1** 新增 `kind: ollama` 的 agent 來源，`check` 能列出模型是否存在、是否支援工具呼叫。
- **AC-2** 使用支援工具的本地模型，能完成「讀取檔案 → 修改 → 執行測試」的任務，所有工具呼叫出現在 transcript。
- **AC-3** 對話超過上下文上限 80% 時自動壓縮，壓縮後 Run 繼續且固定區內容仍在。
- **AC-4** Ollama 不在線時，Run 建立回 `503 agent_unavailable`。
- **AC-5** 不支援工具呼叫的模型，Run 建立回 `agent_unavailable` 且 `reason: model_no_tools`。

## F-18 Agent 來源管理（P0）

- **AC-1** 可新增 `acp` 來源（指令、參數、環境變數）與 `ollama` 來源。
- **AC-2** 來源清單顯示可用狀態：Host Runner 在線與否、指令是否存在、Ollama 模型是否存在。
- **AC-3** 內建兩個預設 `acp` 來源範本：Claude Agent（`claude-agent-acp`）與 Codex CLI（`codex-acp`）。
- **AC-4** 環境變數中的祕密值以 secretRef 儲存，API 讀取時遮蔽（`***`）。

## F-19 ACP client 端（P0）

**契約**：[04 §2](04-protocols.md#2-acp-client-端驅動外部-agent)

- **AC-1** 對 Claude Agent 與 Codex CLI 各完成一次 `initialize → session/new → session/prompt → stopReason=end_turn` 流程。
- **AC-2** `session/new` 傳入的 `mcpServers` 包含 PactUI MCP server，agent 在 session 中成功呼叫 `pactui_get_context`。
- **AC-3** agent 讀寫 workspace 以外的路徑被拒，並記錄於 transcript。
- **AC-4** agent 的 `session/request_permission` 轉成 Decision（或依 toolPolicy 自動回答）。
- **AC-5** 以 ACP 協定錄放測試（錄製的 JSON-RPC 對話）驗證每一種 `session/update` 類型都正確轉成事件。

## F-20 ACP agent 端（編輯器接入）（P0）

**契約**：[04 §1](04-protocols.md#1-acp-agent-端編輯器接入)

- **AC-1** 在 Zed 中設定 `pactui acp --project <id>` 後，可開新對話並收到串流回應（人工＋自動化協定測試）。
- **AC-2** `session/new` 回傳的設定選項包含 Team 可用的 harness 與 agent 來源；選擇後生效。
- **AC-3** 編輯器中的對話同步出現在 Web UI 該 Project 的 Run 清單，且即時更新。
- **AC-4** 編輯器關閉再打開，以 `session/load` 接續同一個 Run，歷史完整重播。
- **AC-5** `cwd` 不在 Project workspace 內時，`session/new` 回錯誤並說明原因。
- **AC-6** 至少在 Zed 與一個 JetBrains IDE 上完成 AC-1（人工）。

## F-21 MCP server（P0）

**契約**：[04 §3](04-protocols.md#3-mcp-server)

- **AC-1** 以官方 MCP inspector 連線，列出全部 tools 與 resources，schema 合法。
- **AC-2** 每個 tool 有正向與錯誤測試；錯誤回應符合 MCP 格式。
- **AC-3** 每次 tool 呼叫都產生帶 `runId` 的事件。
- **AC-4** Run token 呼叫時，帶入其他 Project 的 ID 一律回 not found。
- **AC-5** 個人 token 可換發外部 session token（[D-0020](../decisions/0020-external-sessions.md)）：限一個 Project、可撤銷；撤銷後下一次呼叫回 401。以它呼叫產生的事件 actor 為 `external_session` 並帶名稱，Run 清單出現「外部 session」。
- **AC-6** 每個工具都宣告 `effect`；`effect: external` 的呼叫在未核准前不執行（[D-0019](../decisions/0019-external-effects.md)）。

## F-22 Host Runner（P0）

負責 `local` 環境與代理 `ssh` 環境（見 F-26）。

**契約**：[04 §4](04-protocols.md#4-host-runner-協定)

- **AC-1** 以配對碼完成配對；配對碼 10 分鐘後失效，重複使用失敗。
- **AC-2** Runner 啟動後 Web UI 顯示在線，含版本與偵測到的 agent 指令；停止後 45 秒內顯示離線。
- **AC-3** 容器重啟後 Runner 在 30 秒內自動重連。
- **AC-4** 要求存取 `allowedRoots` 外的路徑（含 `..` 與符號連結逃逸）一律拒絕。
- **AC-5** 支援 Windows、macOS、Linux（x64 與 arm64）；Windows 上路徑處理正確（人工測試 chiayu 的環境）。
- **AC-6** Runner token 撤銷後連線立即中斷且無法重連。

## F-23 PM Web UI（P0）

**契約**：只使用 [03 PactUI API](03-api.md)

| 頁面 | 內容 |
|------|------|
| 登入／初始設定 | 建立 owner、建立第一個 Team |
| Team 首頁 | Project 清單、Worker 範本、Team 資產、沉澱審核佇列、成員 |
| Project 看板 | 依狀態分欄的 Task 卡；拖拉轉移狀態；篩選 assignee、label |
| 待決面板 | 所有 `open` 的 Decision，可直接回答 |
| Task 詳情 | 描述、驗收條件、子任務、討論串、相關 Run、產出物 |
| 聊天 | Project 頻道；可 @Worker |
| Run 檢視 | 即時 transcript（訊息、思考可折疊、工具呼叫卡、diff、計畫） |
| Worker 頁 | 職責、binding（可替換）、個人記憶、歷史 Run |
| 記憶頁 | 搜尋、篩選、accept／expire、提出沉澱 |
| 設定 | Agent 來源、Harness、Runner 配對與執行環境、toolPolicy、token、Theme、UI 外掛 |

- **AC-1** 每個頁面的所有資料都來自公開 API（以網路記錄驗證，不存在私有端點）。
- **AC-2** 看板拖拉不允許的狀態轉移時，卡片回到原位並顯示原因。
- **AC-3** 另一個客戶端的變更在 1 秒內反映在看板（不需重新整理）。
- **AC-4** 待決面板有新 Decision 時顯示數量徽章與瀏覽器通知（使用者允許時）。
- **AC-5** 介面語言為繁體中文；文字集中管理以便日後多語。
- **AC-6** 主要流程可只用鍵盤完成；色彩對比符合 WCAG AA（人工抽查）。

## F-24 匯出與重建（P1）

- **AC-1** `pactui export --scope prj_...` 產生 JSONL，每行一個事件，可被 `pactui import` 匯入到新安裝並得到相同投影。
- **AC-2** `pactui rebuild-projections` 重建所有投影（同 F-01.AC-4）。
- **AC-3** 匯出內容不含憑證明文（secretRef 只輸出參照名稱）。

## F-25 安裝與部署（P0）

- **AC-1** 在乾淨的機器上，依 README 以 `docker compose up -d` 啟動，10 分鐘內可完成首次設定（人工）。
- **AC-2** 主機端以單一執行檔安裝 `pactui`（Windows `.exe`、macOS／Linux binary），`pactui --version` 與容器版本相容性檢查通過。
- **AC-3** 資料存於具名 volume；`docker compose down && up` 後資料完整。
- **AC-4** 升級容器版本時自動執行資料遷移；遷移失敗不啟動並保留原資料。
- **AC-5** 容器以非 root 使用者執行；預設只綁定 `127.0.0.1`。

## F-26 執行環境：SSH 遠端與可用資源（P1／P2）

**目的**：讓 agent 與工具能在本機以外的資源執行，例如自己的伺服器、實驗室 GPU 機器、Colab（D-0010）。
**契約**：[01 §2a](01-system-overview.md#2a-執行環境d-0010)、[02 §4.11a](02-data-model.md#411a-runner-與-executionenvironmentd-0009d-0010)、[03 §2.14](03-api.md#214-runner-與執行環境)、[04 §4.3–4.4](04-protocols.md#43-ssh-環境由-host-runner-代理)

### ssh 環境（P1，MVP）

- **AC-1** 在主機設定檔加入 SSH host alias 後，Host Runner 重新連線時該環境出現在環境清單；設定檔以外的主機無法經 API 新增。
- **AC-2** `check` 回報遠端作業系統、可用的 agent 指令（例如 `claude-agent-acp` 是否存在）、GPU（`nvidia-smi` 有輸出時）、Ollama 是否在線。
- **AC-3** Project workspace 綁定 ssh 環境後，以 `builtin.focus`＋Claude Agent 完成一個任務：agent 子程序在遠端執行，檔案變更發生在遠端，transcript 與本機環境相同。
- **AC-4** loop 形式（Ollama 在遠端）經 `port.forward` 完成一個任務。
- **AC-5** 資料庫、API 回應、事件、匯出中都找不到任何 SSH 私鑰、密碼或 known_hosts 內容（掃描測試）。
- **AC-6** 主機金鑰驗證失敗時，環境狀態為 `unavailable` 並顯示原因，不會自動接受新金鑰。
- **AC-7** SSH 斷線後 Host Runner 在 30 秒內重連；進行中的 Run 依 F-11.AC-4 處理。

### 遠端 Runner（P2，MVP 後；協定在 MVP 定義）

- **AC-8** 在 Colab notebook 中依文件安裝並配對 `pactui runner`，環境出現在清單，`capabilities` 顯示 GPU 型號。
- **AC-9** 未開啟 `remoteRunners.enabled` 時，遠端 Runner 的連線被拒；開啟後非 TLS 連線仍被拒。
- **AC-10** Colab 執行階段回收後環境轉 `unavailable`；以 `--env <envId>` 重新配對後恢復為同一環境，Project 綁定不必修改。
- **AC-11** 一個 harness 的兩個角色分別在 local 與 Colab 環境執行，transcript 中標示各自的環境。

## F-27 Theme 擴充（P1）

**目的**：介面外觀可替換、可由社群擴充（chiayu 第 4 點）。
**契約**：[sdk/ui §2 Theme](../sdk/ui.md#2-theme)

- **AC-1** 第一方介面的所有顏色、字型、圓角、密度、動態都來自語意 token（CSS 變數 `--pactui-*`，token 定義見 [docs/ui/design-guidelines §4](../ui/design-guidelines.md#4-theme-與-token)）；程式碼中沒有寫死的色碼（lint 規則檢查）。
- **AC-2** 上傳符合 `pactui-theme.json` 規格的 theme 套件後，可在 Org、Team、個人三層選用；優先順序為個人 > Team > Org > 內建預設。
- **AC-3** 切換 theme 不需重新整理頁面，1 秒內套用。
- **AC-4** Theme 缺少的 token 回退到內建預設值，不會造成畫面缺色。
- **AC-5** 上傳時檢查文字與背景 token 的對比度；未達 WCAG AA 時顯示警告並列出不合格的組合（owner 可強制上傳）。
- **AC-6** Theme 套件只能包含 tokens、字型與圖片；`advancedCss` 只有在 Org 設定允許時才生效，且限制在 `@layer pactui-theme` 內。
- **AC-7** 內建至少三個 theme：簡潔淺色（預設）、簡潔深色、高對比；並跟隨系統偏好自動切換（可關閉）。Theme manifest 格式見 [docs/ui/README.md](../ui/wireframes.md#theme-擴充建議) 與 [sdk/ui §2](../sdk/ui.md#2-theme)。

## F-28 UI 外掛（P1／P2）

**目的**：讓第三方擴充介面（D-0008、Panergo 的「核心＋擴充套件」）。
**契約**：[sdk/ui §3 UI 外掛](../sdk/ui.md#3-ui-外掛)

- **AC-1**（P1）桌面版為四區版面：rail、左 sidebar、stage、inspector（[sdk/ui §1](../sdk/ui.md#1-版面shell)）。可擴充區域（rail 項目、左 sidebar、stage、inspector 與 inspector 分頁、其他套件的檢視、產出物渲染器、指令、設定頁）以同一套 manifest 註冊；第一方元件也經由此機制載入。
- **AC-1a**（P1）套件提供的 sidebar、stage、inspector 內容依 [docs/ui/design-guidelines.md](../ui/design-guidelines.md) 與 [上架技術檢查](../sdk/ui-design-guidelines.md) 審查。
- **AC-2**（P2）上傳第三方 UI 外掛後，Org admin 核准才能啟用；核准畫面列出外掛宣告的權限。
- **AC-3**（P2）第三方外掛在沙盒 iframe 中執行，只能經 Host Bridge 呼叫宣告過的 SDK 方法；未宣告的呼叫被拒並記錄。
- **AC-4**（P2）外掛自動套用目前 theme 的 tokens（Host Bridge 推送 token 變更）。
- **AC-5**（P2）外掛發生錯誤時只影響自身區域，主介面持續運作，並顯示可停用該外掛的提示。

## F-29 行動裝置遠端操作（PWA）（P1）

**目的**：從手機遠端處理待決、看進度、聊天（D-0012）。

- **AC-1** Web UI 在 360 px 寬度以上可完整操作看板、待決面板、聊天、Run 檢視（唯讀 transcript）。
- **AC-2** 可安裝為 PWA（manifest、service worker），離線時顯示最後同步的資料並標示離線。
- **AC-3** 使用者允許後，新的 Decision 以 Web Push 通知；點通知直接開啟該 Decision。
- **AC-4** 在手機上回答 Decision 的流程不超過 2 次點擊（從通知開始）。
- **AC-5** `team` 模式下經內網或 VPN 以 HTTPS 存取時 PWA 功能正常（service worker 需 HTTPS）。

## F-30 部署模式（P0／P1）

**契約**：[01 §4](01-system-overview.md#4-部署模式d-0011)、[D-0011](../decisions/0011-deployment-profiles.md)

- **AC-1**（P0）`PACTUI_PROFILE=solo` 時只綁定 `127.0.0.1`，自動建立預設 Org，介面不出現 Org 相關操作。
- **AC-2**（P1）`PACTUI_PROFILE=team` 時未設定 TLS 憑證或反向代理標頭則拒絕啟動。
- **AC-3**（P1）`team` 模式下，兩台員工電腦各自配對 Runner，各自的 Project 綁定自己電腦的環境，互不干擾；同一 Project 可由另一位成員從自己電腦的編輯器接入（`pactui acp --server https://...`）。
- **AC-4**（P1）`team` 模式可設定 OIDC 登入（以測試用 IdP 驗證）。
- **AC-5**（P1）儲存層切換為 PostgreSQL 後，F-01 全部 AC 通過。
- **AC-6** 跨 Org 存取一律回 404（以兩個 Org 的測試資料驗證，`hosted` 預留）。

## F-31 產品模式：Personal／Team（P0／P1）

**契約**：[D-0013](../decisions/0013-product-modes.md)、[02 §4.0](02-data-model.md#40-org租戶d-0011)

- **AC-1**（P0）Personal 模式：首次設定後自動建立個人 Org 與預設 Team，介面不出現 Org、Team 管理與角色設定。
- **AC-2**（P1）Team 模式：Org 可建立多個 Team，每個 Team 有獨立的成員、Worker、Project 與資產。
- **AC-3**（P1）Personal Org 可升級為 Team Org（`org.edition_changed`），既有資料保留在原預設 Team；不支援反向降級（回 422）。
- **AC-4** 介面與文件中「多角色協作 harness」不使用「agent team」一詞（文字檢查）。

## F-32 多人即時協作：在線狀態、共同編輯（P1）

**契約**：[02 §4.11b](02-data-model.md#411b-協作leasecollabdocpresenced-0013)、[sdk/collaboration](../sdk/collaboration.md)

- **AC-1** 兩位成員打開同一個 Task，彼此在 1 秒內看到對方的在線標記；離開後 10 秒內消失。
- **AC-2** 兩位成員同時編輯同一個 Task 描述，雙方輸入都保留、無覆蓋，游標各自顯示。
- **AC-3** 所有人停止編輯 5 秒後，產生恰好一個 `task.updated` 事件，內容為合併結果；重建投影後一致。
- **AC-4** 結構化欄位（狀態、指派）同時修改時，後到者看到衝突提示，顯示對方的變更並可選擇保留哪一個。
- **AC-5** 50 位使用者同時在線於同一 Project 時，在線狀態更新延遲 p95 < 1 秒（負載測試）。

## F-33 租約（P1）

- **AC-1** 成員 A 對 Run 送出 prompt 時自動取得租約；成員 B 同時送出 prompt 回 `409`，介面顯示「A 正在指揮此 Run」。
- **AC-2** B 請求接手，A 收到通知；A 同意或 2 分鐘未回應後租約轉給 B（`lease.transferred`）。
- **AC-3** 持有者斷線或閒置超過租期，租約自動過期（`lease.expired`）。
- **AC-4** 一個 Task 同時只能被一個 Worker 處理；第二個 Worker 的指派排隊或被拒（依 harness 設定）。
- **AC-5** Personal 模式下同一人多裝置操作不受租約阻擋（同一使用者自動續用）。

## F-34 角色權限與 Worker 權限（P0／P1／P2）

**契約**：[07 §2](07-nfr-security.md#2-權限矩陣)

- **AC-1**（P0）依 [07 權限矩陣](07-nfr-security.md#2-權限矩陣) 逐格自動測試，結果一致。
- **AC-2**（P1）Project 角色可在 Team 角色之上收緊權限（例如 Team member 在某 Project 只是 viewer）。
- **AC-3**（P1）只有 Worker 的「可指揮者」能 @、指派或替換 binding；其他人嘗試回 `403` 並寫 `access.denied`。
- **AC-4**（P1）Worker 的實際權限為「指揮者權限 ∩ Worker 設定」：Team owner 指揮一個只允許讀取的 Worker 時，Worker 嘗試寫檔仍被拒。
- **AC-5**（P2）Org owner 可定義自訂角色（權限組合），並指派到 Team 或 Project。
- **AC-6** 權限變更即時生效：被降級的使用者的進行中請求與 WebSocket 訂閱在 5 秒內依新權限處理。

## F-35 跨 Team 視察與管理、稽核（P1）

- **AC-1** Org admin 以「視察」身分加入 Team 後可讀取該 Team 全部資料、不能寫入；以「管理」身分加入後擁有 Team owner 權限。
- **AC-2** Org auditor 只能以視察身分加入。
- **AC-3** 加入時寫入 `team.supervisor_joined`，Team owner 收到通知；成員清單顯示管理者／視察者標記。
- **AC-4** 管理身分的每個寫入事件都標示 `actor.via = "supervisor"`，稽核頁可篩選。
- **AC-5** 設定時效的加入在到期時自動退出（`team.supervisor_left`）。
- **AC-6** 稽核頁可依使用者、Team、事件類別、時間篩選，並匯出 CSV；Org owner／admin／auditor 可讀。

## F-36 共享狀態原語、白板與懸賞模組（P1，[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)，[D-0015](../decisions/0015-harness-modules-and-contracts.md)）

**目的**：讓同一 Project 內的多個 session／Worker 共享上下文，並可選用懸賞方式分工（vibe coder 同時管理多個 session 的情境）。白板與懸賞都是 harness 模組，核心只提供原語。

核心原語：

- **AC-1** 模組可註冊共享集合；寫入不符 schema 時回 `validation_failed`，且不寫入事件。
- **AC-2** 同一個動作從 UI、REST、MCP 工具呼叫，產生相同的事件；繞過動作直接寫記錄的請求一律被拒。
- **AC-3** 兩個 agent 同時對同一筆記錄取得租約，只有一個成功，另一個收到 `conflict` 與持有者。
- **AC-4** UI 套件宣告的 `requires` 契約不存在時，面板不出現；模組宣告的必需介面不存在時，Run 拒絕啟動並說明原因。

`builtin.whiteboard`：

- **AC-5** 新建 Project 不含白板；安裝 `builtin.whiteboard` 後，在任一第一方 stage 中 inspector 第一個分頁是白板，移除後分頁消失、項目保留唯讀。
- **AC-6** agent 經工具張貼項目，1 秒內出現在所有開啟該 Project 的 inspector。
- **AC-7** 經 PactUI 啟動的 session，每回合 prompt 帶入白板增量；過期或被取代的項目不注入。
- **AC-8** 項目可一鍵轉為記憶（`proposed`）或 Task。
- **AC-9** 同時有 12 個 Run 讀寫白板時，更新延遲 p95 < 1 秒。

`builtin.bounty`：

- **AC-10** 張貼懸賞後，在白板中以懸賞卡片顯示；只有一個 agent 能認領成功。
- **AC-11** 提交後狀態轉為待確認；張貼者（agent 或人）確認後關閉，結果連結到產出物或訊息。驗收條件帶 `command` 且通過時自動接受。
- **AC-12** 移除 `builtin.bounty` 後，白板仍正常運作，既有懸賞以一般項目唯讀顯示。
- **AC-13** 外部 session 以 session token 經模組工具讀寫白板（[D-0020](../decisions/0020-external-sessions.md)）。
- **AC-14** 懸賞宣告的 `paths` 與進行中的懸賞重疊時，認領會被拒並回報重疊路徑；`blockedBy` 未完成時不可認領，完成後 2 秒內等待者可認領。

## F-37 Project 模組管理（P1，[D-0015](../decisions/0015-harness-modules-and-contracts.md)）

**目的**：Project 預設只有核心底層能力；使用者依需要安裝 harness 模組（上下文、指揮流程、迴圈三層），組成這個 Project 的工作方式。

- **AC-1** 新建 Project 不含任何模組；此時 Run 由核心直通 agent，agent 只拿到核心 MCP 工具，inspector 只顯示選中對象詳情。
- **AC-2** Personal 模式由使用者本人安裝或移除模組；Team 模式只有 Project lead 可以，其他角色呼叫回 `forbidden`。Team maintainer 可以設定 Team 的預設模組組合，新建 Project 時可選擇套用（預設不套用）。
- **AC-3** 安裝時檢查 `requires`：缺少依賴契約（例如裝 `builtin.bounty` 但沒有 `context.board@1`）時拒絕並列出可提供該契約的模組。
- **AC-4** 安裝與移除寫成 `project.module_installed`／`project.module_removed` 事件；移除後該模組的記錄保留唯讀，模組提供的 MCP 工具在 1 秒內從 `tools/list` 消失（發送 `list_changed`）。
- **AC-5** 模組宣告的必需介面在目前介面不可用時，啟動 Run 會被拒並說明原因；宣告為 `degraded` 的介面照常啟動，並在 Run 詳情標示降級。

## F-38 觸發器與排程（M7.5，[D-0016](../decisions/0016-triggers-m7-5.md)）

- **AC-1** 可建立排程觸發器（cron＋時區＋選用的假日曆），到點建立 Run（`origin: trigger`），本身不執行 agent。
- **AC-2** 入站 webhook 端點驗證簽章；簽章錯誤回 401 並寫 `access.denied`。
- **AC-3** 每次觸發寫 `trigger.fired`，並帶冪等鍵；同一個鍵重送只建立一個 Run。
- **AC-4** 伺服器停機期間錯過的觸發，依 `retryPolicy` 補跑或略過（`trigger.skipped`）。
- **AC-5** 監看狀態以版本號寫入；提供「與上次比較」的去重輔助，同一筆內容不會觸發兩次。
- **AC-6** 觸發來源是擴充點：第三方來源以 Trigger Source 介面註冊後即可使用。

## F-39 確定性步驟（M7.5，[D-0016](../decisions/0016-triggers-m7-5.md)）

- **AC-1** `ctx.tools.run` 在指定執行環境（經 Runner）或連接器中執行已註冊的工具，不開 agent session；結果與耗時寫成事件。
- **AC-2** 未在 manifest `permissions.tools` 宣告的工具被拒（`forbidden`）。
- **AC-3** harness 沙盒內任何直接網路存取都失敗（[D-0023](../decisions/0023-harness-no-network.md)）。

## F-40 通知路由與通道（M7.5）

- **AC-1** `ctx.notify` 依等級（info、digest、important、urgent）路由；使用者可設定通道、勿擾時段和彙整頻率。
- **AC-2** `urgent` 在 1 分鐘內以 Web Push 送達；勿擾時段內的 `important` 延到時段結束，`urgent` 照送。
- **AC-3** 同一個 `dedupeKey` 在彙整週期內只送一次。
- **AC-4** 通道是擴充點：內建 Web Push，其他通道以外掛提供。

## F-41 連接器框架與 OAuth（M7.5）

- **AC-1** 伺服器完成 OAuth 授權碼流程，授權範圍在連接前顯示給人核准。
- **AC-2** token 在到期前自動更新；更新失敗時連接器轉為 `needs_reauth` 並通知擁有者。
- **AC-3** 連接器以 MCP server 或工具形式提供給 agent 與 `ctx.tools.run`，每個動作都宣告 `effect`。
- **AC-4** `confidential` 連接器的內容只會送往 `local` agent 來源。

## F-42 預算與配額（M7.5）

- **AC-1** Org、Team、Project、Worker、Trigger 都可設定日上限和月上限（token、金額）。
- **AC-2** 用量達 80% 時寫 `budget.threshold_reached` 並通知；達 100% 時暫停新 Run，並建立 Decision。
- **AC-3** 懸賞的 `reward.budget` 受所屬 Project 預算約束。

## F-43 對外動作政策（[D-0019](../decisions/0019-external-effects.md)）

- **AC-1** 工具、連接器動作、harness 模組動作都必須宣告 `effect`，未宣告的不能註冊。
- **AC-2** `effect: external` 預設 `ask_human`：未核准前沒有任何對外呼叫。
- **AC-3** harness 的 `onPermissionRequest` 對 external 請求回 `allow_*` 時被核心忽略並記錄警告。
- **AC-4** 例外只能由 Project lead 以上設定，寫入 `project.external_policy_set`，稽核頁可查。

## F-44 多 session 總覽（M4，[D-0018](../decisions/0018-vibe-coder-first.md)）

第一方 UI 套件，供 vibe coder 情境使用。

- **AC-1** stage 以網格顯示同一 Project 的所有 Run（含外部 session）：狀態、最近訊息、認領中的工作、是否等人。
- **AC-2** 注意力佇列依「等人決定」「失敗」「完成待確認」排序；點擊後跳到該 Run。
- **AC-3** 12 個 Run 同時更新時，網格更新延遲 p95 < 1 秒。

## F-45 每 Run worktree 與路徑宣告（M4，[D-0021](../decisions/0021-workspace-isolation.md)）

- **AC-1** `isolation: run` 時，每個 Run 啟動時由 Runner 建立獨立 worktree，Run 結束後依設定保留或清除。
- **AC-2** 兩個 Run 同時修改同一檔案，彼此的工作目錄互不影響。
- **AC-3** Task 可宣告 `paths`，認領或指派時檢查與進行中工作是否重疊，重疊時提示並需確認。

## F-46 資料集（MVP 後，[D-0017](../decisions/0017-dataset.md)）

- **AC-1** 以 JSON Schema 建立資料集；批次追加時驗證每一列，事件只記批次中繼資料。
- **AC-2** 每列帶 `provenance`；查詢結果可追溯到來源 Run 和連接器。
- **AC-3** 提供查詢 API 與 MCP 工具；`confidential` 資料集只對 `local` agent 來源開放。
- **AC-4** Team 可以沉澱資料集 schema，但不沉澱資料。
