# 02 資料模型與事件

> 依據：A-2（事件溯源）、A-3（Team 成員模型）、D-0005（harness 跨 scope）、D-0006（Worker）

## 1. 原則

1. **事件日誌是唯一真相來源**。所有狀態變更都以事件追加（append-only），不可修改或刪除；查詢使用由事件推導的**投影（projection）**。
2. 每個事件屬於且只屬於一個 **scope**（某個 Team 或某個 Project）。跨 scope 的資料流只有兩條：繼承（Team → Project，讀）與沉澱（Project → Team，經審核寫）。
3. 投影可隨時由事件重建；重建結果必須與線上投影一致（見 F-01.AC-4）。
4. 結構演進以事件 `schemaVersion` 處理，舊事件以 upcaster 轉成新格式，不改寫原始資料。

## 2. ID 規則

- 格式：`<前綴>_<ULID>`，例如 `prj_01JF3Z...`。ULID 保證時間可排序。
- 前綴：

| 前綴 | 實體 | 前綴 | 實體 |
|------|------|------|------|
| `org` | Org | `thm` | Theme |
| `lse` | Lease | `doc` | CollabDoc |
| `rec` | Record（共享集合記錄） | `trg`／`con`／`ntf`／`dst`／`bgt` | 預留（4.11c） |
| `usr` | User | `run` | Run |
| `team` | Team | `ses` | AgentSession |
| `prj` | Project | `dec` | Decision |
| `wkr` | Worker | `mem` | MemoryItem |
| `tsk` | Task | `art` | Artifact |
| `hrn` | Harness（套件） | `prm` | Promotion |
| `src` | AgentSource | `evt` | Event |
| `msg` | Message | `tok` | AccessToken |
| `env` | ExecutionEnvironment | `rnr` | Runner |

## 3. 事件信封

所有事件共用信封：

```json
{
  "id": "evt_01JF...",
  "type": "task.created",
  "schemaVersion": 1,
  "scope": { "kind": "project", "id": "prj_01JF..." },
  "seq": 1042,
  "occurredAt": "2026-12-07T12:00:00.000Z",
  "actor": { "kind": "user|worker|harness|agent|external_session|system", "id": "usr_01JF...", "runId": "run_01JF..." },
  "causationId": "evt_01JF...",
  "correlationId": "run_01JF...",
  "payload": { }
}
```

| 欄位 | 規則 |
|------|------|
| `seq` | 每個 scope 內單調遞增、無間隙；用於樂觀並發控制與 WebSocket 續傳 |
| `actor` | 必填；`kind=agent` 時必須帶 `runId` |
| `causationId` | 觸發本事件的事件；人為操作可為空 |
| `correlationId` | 同一業務流程共用，通常是 `runId` 或 `taskId` |

**並發控制**：寫入時帶 `expectedSeq`（該 scope 目前的最後 seq，或某實體的最後版本）；不符則回 `409 conflict`，呼叫端重新讀取後重試。

## 4. 實體與投影

以下為投影後的讀取模型。「欄位」列出 MVP 必要欄位；所有實體另含 `createdAt`、`updatedAt`、`version`（該實體最後一個事件的 seq）。

### 4.0 Org（租戶，D-0011）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `org_*` | `solo` 模式自動建立一個，使用者感受不到 |
| `name` | string | |
| `edition` | enum | `personal`／`team`（[D-0013](../decisions/0013-product-modes.md)） |
| `members` | `{userId, role}[]` | role：`owner`／`admin`／`auditor`／`member` |
| `authProviders` | object[] | 本機帳號、OIDC、LDAP 設定 |
| `settings` | object | 預設 theme、允許的外掛、遠端 Runner 開關 |

所有 Team、Runner、ExecutionEnvironment 皆屬於某個 Org；跨 Org 存取一律回 404。

### 4.1 Team

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `team_*` | |
| `orgId` | `org_*` | 不可變 |
| `name` | string(1–80) | |
| `members` | `{userId, role, supervisor?: {mode: "observe"|"manage", expiresAt?}}[]` | role：`owner`／`maintainer`／`member`／`viewer`；Org admin／auditor 以 `supervisor` 身分加入（D-0013） |
| `settings` | object | 預設 harness、預設 agent 來源、記憶保留政策 |

### 4.2 Project

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `prj_*` | |
| `teamId` | `team_*` | 不可變 |
| `name`, `goal` | string | `goal` 為 Markdown |
| `status` | enum | `active`／`archived` |
| `workspace` | object | `{ environmentId, rootPath, mode: "directory"|"worktree", branch?, isolation: "project"|"run" }`；`isolation` 預設 `project`，`run` 時每個 Run 自動建立 worktree（[D-0021](../decisions/0021-workspace-isolation.md)） |
| `inherited` | `{assetId, version}[]` | 繼承的 Team 資產與鎖定版本 |
| `overrides` | object | 覆寫的設定 |
| `toolPolicy` | object | 允許的工具、MCP server 白名單 |
| `credentialMap` | `{name, secretRef}[]` | 只存參照，不存明文（見 07） |
| `members` | `{userId, role: "lead"|"contributor"|"viewer"}[]` | 選用；在 Team 角色之上收緊或放寬單一 Project 的權限 |

### 4.3 Worker（D-0006）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `wkr_*` | |
| `scope` | Team 或 Project | Team 層為範本，可被 Project 繼承（產生 Project 內的 Worker） |
| `name` | string | 例如「後端開發 Worker」 |
| `responsibility` | Markdown | 職責範圍描述，會注入到 harness 的上下文 |
| `binding` | `{harnessId, harnessVersion, agentSourceId, config}` | 可隨時替換；替換產生 `worker.rebound` 事件 |
| `memoryNamespace` | string | Worker 個人記憶的命名空間（屬於所在 scope） |
| `status` | enum | `idle`／`running`／`paused`／`retired` |
| `templateRef` | `{workerId, version}?` | 由 Team 範本繼承時記錄來源 |
| `commanders` | `({kind: "role", role} | {kind: "user", id})[]` | 誰能 @、指派、替換 binding（Team 模式；Personal 模式為擁有者） |
| `permissions` | object | Worker 自身權限上限：可寫的 Project、可用工具類別；實際權限 = 指揮者權限 ∩ 此設定 |

### 4.4 Task

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `tsk_*` | |
| `projectId` | `prj_*` | |
| `title` | string(1–200) | |
| `description` | Markdown | |
| `acceptanceCriteria` | `{id, text, met: bool}[]` | 驗收條件 |
| `status` | enum | `todo`／`in_progress`／`blocked`／`in_review`／`done`／`cancelled` |
| `assignee` | `{kind: user|worker, id}?` | |
| `parentId` | `tsk_*?` | 子任務 |
| `labels` | string[] | |
| `artifactIds` | `art_*[]` | |
| `blockedBy` | `{kind: task|decision, id}[]` | |

狀態轉移（其他轉移一律拒絕，回 `422 invalid_transition`）：

```mermaid
stateDiagram-v2
  [*] --> todo
  todo --> in_progress
  todo --> cancelled
  in_progress --> blocked
  blocked --> in_progress
  in_progress --> in_review
  in_review --> in_progress
  in_review --> done
  in_progress --> done
  done --> in_progress: 重開
  in_progress --> cancelled
  blocked --> cancelled
```

### 4.5 Run

一次執行＝介面 × harness × agent 來源（可選掛在 Worker 下）。

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `run_*` | |
| `projectId` | `prj_*` | Run 一律在 Project 內執行（Team 層 harness 也在某個 Project 內被執行，D-0005） |
| `workerId` | `wkr_*?` | |
| `taskId` | `tsk_*?` | |
| `harness` | `{id, version}` | |
| `agentSourceId` | `src_*` | |
| `environmentId` | `env_*` | 預設為 Project workspace 的環境；角色可另指定 |
| `origin` | enum | `web`／`editor`／`api`／`external_session`／`trigger`（`trigger` 帶 `triggerId`，M7.5 才產生，[D-0016](../decisions/0016-triggers-m7-5.md)） |
| `status` | enum | `pending`／`running`／`waiting_decision`／`completed`／`failed`／`cancelled` |
| `sessions` | `ses_*[]` | 底層 agent session（多角色 harness 可有多個） |
| `usage` | `{inputTokens, outputTokens, costUsd?, durationMs}` | |
| `stopReason` | string? | 對應 ACP stopReason 或 PactUI 錯誤碼 |

### 4.6 AgentSession

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `ses_*` | |
| `runId` | `run_*` | |
| `role` | string? | harness 指定的角色名（如 `pm`、`dev`、`reviewer`） |
| `agentSourceId` | `src_*` | |
| `externalSessionId` | string? | ACP agent 回傳的 sessionId |
| `transcript` | 由 `message.*` 與 `tool_call.*` 事件投影 | |

### 4.7 Message

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `msg_*` | |
| `channel` | `{kind: project|task|session, id}` | 聊天出現的位置 |
| `author` | actor | |
| `content` | ContentBlock[] | 與 ACP content block 相容：`text`、`image`、`resource_link`、`resource` |
| `mentions` | `{kind, id}[]` | @Worker 會觸發 F-08 |

### 4.8 Decision（需要人決定的事）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `dec_*` | |
| `projectId`, `runId?`, `taskId?` | | |
| `kind` | enum | `permission`（工具權限）／`choice`（多選）／`approval`（審核）／`input`（自由輸入） |
| `question` | string | |
| `options` | `{id, label, description?}[]` | `permission` 對應 ACP 的 allow_once／allow_always／reject_once／reject_always |
| `status` | enum | `open`／`resolved`／`expired`／`cancelled` |
| `resolution` | `{optionId?, text?, by, at}` | |

### 4.9 MemoryItem

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `mem_*` | |
| `scope` | Team／Project | |
| `namespace` | string | `shared`（scope 共用）或 `worker:<wkrId>` |
| `kind` | enum | `decision`／`convention`／`fact`／`summary`／`lesson`／`skill`／`sop` |
| `title` | string(1–200) | |
| `body` | Markdown（≤ 32 KB） | |
| `tags` | string[] | |
| `source` | `{actor, runId?, eventId?, url?}` | 必填，來源標記 |
| `confidence` | enum | `proposed`／`accepted` |
| `expiresAt` | timestamp? | 過期後不出現在預設查詢 |
| `supersedes` | `mem_*?` | 取代舊條目 |
| `embedding` | vector? | MVP 可選；無則以全文檢索 |

### 4.10 Artifact

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `art_*` | |
| `projectId` | `prj_*` | |
| `kind` | enum | `file`／`diff`／`pr`／`link`／`doc` |
| `title` | string | |
| `uri` | string | 檔案為 blob 參照，PR／link 為 URL |
| `producedBy` | actor | |

### 4.11 Harness 套件與 AgentSource

- **Harness**：見 [05 Harness 規格](05-harness-spec.md#2-manifest)。資料庫存 `{id, name, version, manifest, scopeLevel, packageBlobRef}`；屬於 Team 資產，版本不可變。
- **AgentSource**：`{id, teamId, kind: "acp"|"ollama", name, config}`。`acp` 的 config 為 `{command, args, env, registryId?}`（在 Run 指定的執行環境中執行）；`ollama` 為 `{baseUrl | environmentId, model, options}`。

### 4.11a Runner 與 ExecutionEnvironment（D-0009、D-0010）

**Runner**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `rnr_*` | |
| `teamId` | `team_*` | |
| `kind` | enum | `host`（Host Runner）／`remote`（遠端 Runner） |
| `name`, `os`, `arch`, `version` | | 由 `hello` 回報 |
| `status` | enum | `online`／`offline`／`revoked` |
| `ephemeral` | bool | 遠端 Runner 在 Colab 等會被回收的環境為 `true` |

**ExecutionEnvironment**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `env_*` | |
| `teamId` | `team_*` | |
| `name` | string | 例如「本機」、「實驗室 GPU 伺服器」、「Colab T4」 |
| `kind` | enum | `local`／`ssh`／`runner` |
| `runnerId` | `rnr_*` | `local`、`ssh` 為某個 Host Runner；`runner` 為該遠端 Runner |
| `config` | object | `ssh`：`{hostAlias, remoteShell?}`（只存 alias，不存金鑰）；其他為空 |
| `allowedRoots` | string[] | 允許存取的路徑（`local` 由主機設定檔決定，`ssh` 由使用者在 Host Runner 設定檔中為該 alias 指定） |
| `capabilities` | object | 檢查結果：可用的 agent 指令、GPU、Ollama、作業系統 |
| `status` | enum | `available`／`unavailable`／`checking` |

### 4.11b 協作：Lease、CollabDoc、Presence（D-0013）

**Lease**（租約，寫入事件）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `lse_*` | |
| `target` | `{kind: "run"|"task"|"record"|string, id}` | 通用：任何目標都可被認領，harness 可用自訂 kind |
| `holder` | Actor | 人或 Worker |
| `expiresAt` | timestamp | 預設 Run 5 分鐘、Task 30 分鐘；持有者活動時自動續約 |
| `status` | enum | `active`／`released`／`expired`／`transferred` |

**CollabDoc**（富文字共同編輯）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `doc_*` | |
| `target` | `{kind: "project_goal"|"task_description"|"memory_body"|"artifact_doc", id}` | |
| `yjsState` | binary | Yjs 文件狀態（存 blob，定期壓實） |
| `committedVersion` | number | 最後一次寫成事件時，目標實體的 version |

編輯結束（所有人離開或閒置 5 秒）時，伺服器把文字寫成目標實體的 `*.updated` 事件；事件日誌仍是唯一真相來源，CollabDoc 只是編輯中的暫存。

**Collection**（共享集合，核心原語，[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)，形狀見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | string | `<moduleId>:<name>`，例如 `builtin.whiteboard:items` |
| `scope` | ScopeRef | Org／Team／Project／Run |
| `ownerModule` | string | 擁有它的 harness 模組；只有該模組的動作能寫入 |
| `contract` | string | 對外契約，例如 `context.board@1`；UI 套件以 `requires` 綁定 |
| `schema` | JSON Schema | 驗證 `Record.data` |
| `states` | string[]? | 宣告的狀態欄位值，供 UI 篩選 |

**Record**

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `rec_*` | |
| `collectionId` | string | |
| `type` | string | 集合內的記錄類型；由模組註冊，可帶 UI 渲染器 |
| `data` | object | 依 schema 驗證，核心不解讀 |
| `state` | string? | |
| `leaseId` | `lse_*`? | 被認領時的租約 |
| `createdBy` | Actor | |
| `version` | int | 樂觀鎖 |

**Action**（模組宣告）：`{ id: "<moduleId>.<name>", inputSchema, exposeTo: ("ui"|"agent"|"api")[], effect?: "internal"|"external", roles? }`。所有介面的寫入都經由動作，交給模組的 `onAction` 驗證後寫入事件。

事件：`collection.registered`、`record.created`、`record.updated`、`record.state_changed`、`record.archived`、`action.invoked`、`action.failed`；認領走通用租約事件。

> 白板與懸賞的資料形狀是模組定義的 schema，見 [05 §6.3–6.4](05-harness-spec.md)，不屬於核心資料模型。

**Presence**（暫態，不寫事件）：`{userId, location: {kind, id}, cursor?, lastActiveAt}`，只存在記憶體與 WebSocket。

### 4.11c 預留實體：自動化與資料（[D-0016](../decisions/0016-triggers-m7-5.md)、[D-0017](../decisions/0017-dataset.md)）

MVP 只預留 ID 前綴與 schema，不實作。M7.5 實作 Trigger、Connector、Notification；Dataset 在 MVP 後實作。

| 實體 | 前綴 | 主要欄位 |
|------|------|---------|
| Trigger | `trg` | `projectId`、`target: {kind: "worker"｜"harness", id}`、`source: "schedule"｜"webhook"｜"connector_event"｜"watch"`、`spec`、`timezone`、`calendar?`、`retryPolicy`、`concurrency`、`enabled`、`watchState? {cursor?, lastHash?, seenIds[]（有上限）}`、`budgetId?` |
| Connector | `con` | `kind`、`scope`、`auth: "oauth2"｜"apiKey"｜"basic"`、`secretRef`、`scopes[]`、`status`、`sensitivity: "normal"｜"confidential"` |
| Notification | `ntf` | `level: "info"｜"digest"｜"important"｜"urgent"`、`channel?`、`dedupeKey`、`recipient`、`source` |
| Dataset | `dst` | `projectId`、`schema`（JSON Schema）、`primaryKey?`、`retention`、`sensitivity`；列存在資料集儲存，每列帶 `provenance {sourceUrl?, connectorId?, runId, fetchedAt}` |
| Budget | `bgt` | `scope`（Org／Team／Project／Worker／Trigger）、`limits {tokens?, amount?, period: "day"｜"month"}`、`used` |

預留事件：`trigger.fired`（帶冪等鍵）、`trigger.skipped`、`connector.authorized`、`connector.revoked`、`notification.sent`、`dataset.batch_appended`（只記批次中繼資料）、`budget.threshold_reached`、`budget.exhausted`。

**工具宣告的 `effect`**（[D-0019](../decisions/0019-external-effects.md)）：每個工具、連接器動作與 harness 模組動作都宣告 `effect: "read"｜"write_internal"｜"external"`。`external` 預設 `ask_human`；例外只能由 Project lead 以上的人設定（`project.external_policy_set` 事件）。

### 4.12 Team 資產與 Promotion

- **TeamAsset**：`{id, teamId, kind: harness|worker_template|memory|sop, versions: {version, contentRef, promotedFrom?}[]}`。版本為遞增整數，一經發布不可變。
- **Promotion**（A-6，一律人工審核）：

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | `prm_*` | |
| `fromProjectId` | `prj_*` | |
| `candidate` | `{kind, refId}` | 指向 Project 內的記憶、harness 調整或 Worker |
| `redactedContent` | object | 去識別後的內容（預覽） |
| `redactionReport` | `{rule, matches}[]` | 去除了哪些路徑、名稱、憑證樣式 |
| `evidence` | Markdown? | 效果證據 |
| `targetAssetId` | 既有資產或新建 | |
| `status` | enum | `proposed`／`approved`／`rejected`／`merged` |
| `review` | `{by, at, comment}` | |

## 5. 事件型別目錄（MVP）

命名：`<實體>.<過去式動詞>`。payload 只列主要欄位。

| 類別 | 事件 | payload 要點 |
|------|------|-------------|
| Team | `team.created`、`team.renamed`、`team.member_added`、`team.member_role_changed`、`team.member_removed`、`team.settings_changed` | |
| Project | `project.created`、`project.updated`、`project.archived`、`project.reopened`、`project.asset_inherited`、`project.asset_upgraded`、`project.workspace_bound` | `asset_inherited`：`{assetId, version}` |
| Worker | `worker.created`、`worker.updated`、`worker.rebound`、`worker.status_changed`、`worker.retired` | `rebound`：新舊 binding |
| Task | `task.created`、`task.updated`、`task.assigned`、`task.unassigned`、`task.status_changed`、`task.criterion_met`、`task.artifact_linked` | `status_changed`：`{from, to, reason?}` |
| Run | `run.created`、`run.started`、`run.status_changed`、`run.completed`、`run.failed`、`run.cancelled` | `completed`：`{stopReason, usage}` |
| Session | `session.opened`、`session.closed` | `{role, agentSourceId, externalSessionId}` |
| 對話 | `message.posted`、`message.chunk`（僅串流，投影時合併）、`thought.chunk` | |
| 工具 | `tool_call.started`、`tool_call.updated`、`tool_call.completed` | 對應 ACP tool_call／tool_call_update；含 `kind`、`locations`、`diff?` |
| 計畫 | `plan.updated` | 對應 ACP plan entries |
| 決定 | `decision.requested`、`decision.resolved`、`decision.expired`、`decision.cancelled` | |
| 記憶 | `memory.written`、`memory.updated`、`memory.accepted`、`memory.expired`、`memory.superseded` | |
| 產出 | `artifact.created` | |
| 沉澱 | `promotion.proposed`、`promotion.approved`、`promotion.rejected`、`promotion.merged`、`asset.version_published` | `merged` 寫在 Team scope，含 `fromProjectId` 但不含 Project 內容 |
| Harness | `harness.registered`、`harness.version_published`、`harness.hook_failed` | |
| 協作與權限 | `org.edition_changed`、`team.supervisor_joined`、`team.supervisor_left`、`project.member_set`、`worker.commanders_changed`、`lease.acquired`、`lease.renewed`、`lease.released`、`lease.expired`、`lease.transferred`、`access.denied` | `supervisor_joined`：`{userId, mode, expiresAt}` |
| 系統 | `runner.paired`、`runner.connected`、`runner.disconnected`、`runner.revoked`、`environment.created`、`environment.checked`、`environment.removed` | |

`message.chunk`、`thought.chunk` 為高頻事件：寫入短期串流表並即時推播，Run 結束時合併為一個 `message.posted`；長期日誌只保留合併後的事件（SHOULD）。

## 6. 儲存

- MVP：單一 SQLite 檔（WAL 模式）。表：`events`（主鍵 `(scope_id, seq)`）、各投影表、`stream_chunks`、`blobs`。
- 儲存層介面需可換成 PostgreSQL（不在 MVP 實作）。
- 備份：停機複製 volume 即可；提供 `pactui export <scope>` 輸出 JSONL 事件檔（F-13）。
