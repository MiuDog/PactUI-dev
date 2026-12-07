# 03 PactUI API

> 所有第一方介面與內建 harness 也只透過本 API 運作（D-0008）。

## 1. 通則

| 項目 | 規格 |
|------|------|
| Base URL | `http://<host>:7300/api/v1` |
| 格式 | JSON（UTF-8）；時間為 ISO 8601 UTC |
| 驗證 | `Authorization: Bearer <token>`（見 [07](07-nfr-security.md#3-驗證與-token)） |
| 版本 | URL 主版本（`/v1`）；新增欄位不升版，移除或改語意才升版；回應帶 `PactUI-API-Version` |
| 並發 | 修改型請求可帶 `If-Match: <version>`；不符回 `409` |
| 冪等 | `POST` 可帶 `Idempotency-Key`；24 小時內相同 key 回傳第一次的結果 |
| 分頁 | 游標式：`?limit=50&cursor=<opaque>`；回應 `{ items, nextCursor }`；`limit` 上限 200 |
| 篩選 | 查詢參數，如 `?status=todo,in_progress&assignee=wkr_...` |

### 錯誤格式

```json
{ "error": { "code": "invalid_transition", "message": "todo → done 不是允許的轉移", "details": { "from": "todo", "to": "done" }, "requestId": "req_01JF..." } }
```

| HTTP | code | 情境 |
|------|------|------|
| 400 | `invalid_request` | 欄位格式錯誤 |
| 401 | `unauthenticated` | 無 token 或過期 |
| 403 | `forbidden` | 角色或 token 範圍不足；跨 Project 存取 |
| 404 | `not_found` | 不存在，或無權得知其存在（跨 scope 一律回 404） |
| 409 | `conflict` | `If-Match`／`expectedSeq` 不符 |
| 422 | `invalid_transition`、`validation_failed` | 違反業務規則 |
| 429 | `rate_limited` | |
| 503 | `runner_offline`、`environment_unavailable`、`agent_unavailable` | 依賴不在線 |

## 2. 資源與端點

`{T}`＝teamId、`{P}`＝projectId。除特別註明外，回應主體為該實體的投影（見 [02](02-data-model.md#4-實體與投影)）。

### 2.1 身分

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/auth/login` | 本機帳密登入，回 session token |
| `GET` | `/me` | 目前使用者與所屬 Team |
| `POST` | `/tokens` | 建立個人存取 token（給 CLI、SDK）；body `{name, scopes, expiresAt}` |
| `DELETE` | `/tokens/{id}` | 撤銷 |
| `POST` | `/projects/{P}/session-tokens` | 換發外部 session token（[D-0020](../decisions/0020-external-sessions.md)）；body `{name, expiresAt?}`，回 `{token, runId}` |

### 2.2 Team

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams` | 建立；建立者為 owner |
| `GET` | `/teams`、`/teams/{T}` | |
| `PATCH` | `/teams/{T}` | 名稱、settings |
| `POST` | `/teams/{T}/members` | `{userId|email, role}` |
| `PATCH`／`DELETE` | `/teams/{T}/members/{userId}` | 最後一位 owner 不可移除或降級（422） |
| `POST` | `/teams/{T}/supervise` | Org admin／auditor 以視察或管理身分加入 `{mode: observe|manage, expiresAt?}` |
| `DELETE` | `/teams/{T}/supervise` | 退出 |

### 2.3 Project

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams/{T}/projects` | `{name, goal, workspace?, inherit?: {assetId, version}[]}` |
| `GET` | `/teams/{T}/projects` | |
| `GET`／`PATCH` | `/projects/{P}` | |
| `POST` | `/projects/{P}/archive`、`/projects/{P}/reopen` | 封存後只讀（寫入回 422 `project_archived`） |
| `PUT` | `/projects/{P}/workspace` | 綁定執行環境與路徑 `{environmentId, rootPath, mode, branch?}` |
| `POST` | `/projects/{P}/inherit` | `{assetId, version}` |
| `POST` | `/projects/{P}/upgrade` | `{assetId, toVersion}` |

### 2.3a 協作

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/leases` | `{target}` 取得租約；已被他人持有回 `409` 並附持有者 |
| `POST` | `/leases/{id}/renew`、`/release` | |
| `POST` | `/leases/{id}/request-transfer` | 請求接手，通知持有者；持有者同意或逾時後轉移 |
| `PUT` | `/projects/{P}/members` | 設定 Project 角色 |
| `PUT` | `/workers/{id}/commanders` | 設定 Worker 可指揮者 |
| WS | `/ws/collab/{docId}` | Yjs 同步協定（y-websocket 相容） |

### 2.4 Task

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/projects/{P}/tasks` | |
| `GET` | `/projects/{P}/tasks` | 篩選 `status`、`assignee`、`label`、`parentId` |
| `GET`／`PATCH` | `/tasks/{id}` | `PATCH` 不能改 `status` |
| `POST` | `/tasks/{id}/transition` | `{to, reason?}` |
| `POST` | `/tasks/{id}/assign` | `{kind: user|worker, id}`；指派給 Worker 時 `?autoRun=true` 會立即建立 Run |
| `POST` | `/tasks/{id}/criteria/{cid}/met` | 標記驗收條件已達成 |

### 2.5 Worker

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams/{T}/workers`（範本）、`/projects/{P}/workers` | |
| `POST` | `/projects/{P}/workers/from-template` | `{templateId, version}` |
| `GET`／`PATCH` | `/workers/{id}` | |
| `PUT` | `/workers/{id}/binding` | 替換 harness 或 agent 來源，產生 `worker.rebound` |
| `POST` | `/workers/{id}/pause`、`/resume`、`/retire` | |

### 2.6 Run 與 Session

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/projects/{P}/runs` | `{harness:{id,version}, agentSourceId, environmentId?, workerId?, taskId?, input: ContentBlock[]}` |
| `GET` | `/projects/{P}/runs`、`/runs/{id}` | |
| `POST` | `/runs/{id}/messages` | 追加使用者訊息（對應 ACP `session/prompt`） |
| `POST` | `/runs/{id}/cancel` | 對應 ACP `session/cancel` |
| `GET` | `/runs/{id}/transcript` | 依 session 分組的訊息、工具呼叫、計畫 |

### 2.7 Decision

| 方法 | 路徑 | 說明 |
|------|------|------|
| `GET` | `/projects/{P}/decisions?status=open` | |
| `POST` | `/decisions/{id}/resolve` | `{optionId?, text?}`；已解決再送回 409 |

### 2.8 Message

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/projects/{P}/messages` | `{channel, content, mentions?}`；@Worker 觸發 Run（F-08） |
| `GET` | `/projects/{P}/messages?channel=...` | |

### 2.9 Memory

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams/{T}/memory`、`/projects/{P}/memory` | Team 層直接寫入僅限 owner；其他人經沉澱 |
| `GET` | `/projects/{P}/memory/search` | `?q=&kind=&tags=&namespace=&includeTeam=true&limit=`；回傳依相關度排序，含 `scope` 標示來源層 |
| `GET`／`PATCH` | `/memory/{id}` | |
| `POST` | `/memory/{id}/accept`、`/expire`、`/supersede` | |

### 2.10 Artifact

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/projects/{P}/artifacts` | 檔案以 multipart 上傳，或 `{kind:"link"|"pr", uri}` |
| `GET` | `/projects/{P}/artifacts`、`/artifacts/{id}`、`/artifacts/{id}/content` | |

### 2.11 Team 資產與沉澱

| 方法 | 路徑 | 說明 |
|------|------|------|
| `GET` | `/teams/{T}/assets`、`/assets/{id}` | 含所有版本 |
| `POST` | `/projects/{P}/promotions` | `{candidate:{kind, refId}, targetAssetId?, evidence?}`；回應含 `redactedContent` 與 `redactionReport` 預覽 |
| `GET` | `/teams/{T}/promotions?status=proposed` | 審核佇列 |
| `PATCH` | `/promotions/{id}` | 審核前可修改 `redactedContent` |
| `POST` | `/promotions/{id}/approve`、`/reject` | 僅 Team owner；approve 即合併並發布新版本 |

### 2.12 Harness 與 Agent 來源

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams/{T}/harnesses` | 上傳 harness 套件（zip，含 manifest） |
| `GET` | `/teams/{T}/harnesses`、`/harnesses/{id}/versions/{v}` | |
| `POST` | `/teams/{T}/agent-sources` | `{kind, name, config}` |
| `GET` | `/teams/{T}/agent-sources` | 含每個來源的可用狀態（Host Runner 是否在線、Ollama 模型是否存在） |
| `POST` | `/agent-sources/{id}/check` | 主動檢查可用性 |

### 2.13 事件與匯出

| 方法 | 路徑 | 說明 |
|------|------|------|
| `GET` | `/scopes/{kind}/{id}/events?afterSeq=&types=&limit=` | 原始事件查詢 |
| `POST` | `/scopes/{kind}/{id}/export` | 產生 JSONL 匯出（背景工作），回下載連結 |

### 2.14 Runner 與執行環境

| 方法 | 路徑 | 說明 |
|------|------|------|
| `POST` | `/teams/{T}/runners/pairing-codes` | 產生一次性配對碼（10 分鐘）；`{kind: host|remote}` |
| `POST` | `/runners/pair` | Runner 以配對碼註冊，回長期 Runner token |
| `GET` | `/teams/{T}/runners` | 在線狀態、版本、平台 |
| `POST` | `/runners/{id}/revoke` | 撤銷 |
| `POST` | `/teams/{T}/environments` | `{name, kind, runnerId, config}`；`local` 在 Host Runner 配對時自動建立 |
| `GET` | `/teams/{T}/environments`、`/environments/{id}` | 含 capabilities 與狀態 |
| `POST` | `/environments/{id}/check` | 重新檢查連線、agent 指令、GPU、Ollama |
| `DELETE` | `/environments/{id}` | 仍有 Project 綁定時回 `422` |

## 3. WebSocket 即時訂閱

- 端點：`ws://<host>:7300/ws?token=...`
- 訊息格式為 JSON。

客戶端 → 伺服器：

```json
{ "op": "subscribe", "id": "c1", "scope": { "kind": "project", "id": "prj_..." }, "afterSeq": 1040, "types": ["task.*", "decision.*"] }
{ "op": "unsubscribe", "id": "c1" }
{ "op": "ping" }
{ "op": "presence", "location": { "kind": "task", "id": "tsk_..." }, "cursor": null }
```

伺服器 → 客戶端：

```json
{ "op": "event", "sub": "c1", "event": { ...事件信封... } }
{ "op": "chunk", "sub": "c1", "runId": "run_...", "sessionId": "ses_...", "kind": "message|thought", "text": "..." }
{ "op": "resync_required", "sub": "c1", "reason": "seq_gap_too_large" }
{ "op": "error", "id": "c1", "error": { "code": "forbidden" } }
{ "op": "presence", "sub": "c1", "users": [ { "userId": "usr_...", "location": { "kind": "task", "id": "tsk_..." }, "lastActiveAt": "..." } ] }
```

規則：

- 帶 `afterSeq` 訂閱時，伺服器先補送 `afterSeq` 之後的所有事件，再推送即時事件；順序保證以 `seq` 遞增。
- 落後超過 10,000 筆時回 `resync_required`，客戶端應重新以 REST 取投影。
- 訂閱權限依 token 的使用者角色檢查，無權的 scope 回 `forbidden`。
