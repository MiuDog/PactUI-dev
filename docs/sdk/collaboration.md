# 9. 多人協作：在線狀態、共同編輯、租約、共享集合與動作

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.presence`、`client.collab`、`client.leases`、`client.collections`、`client.records`、`client.actions` |
| 伺服器模組 | `collab`（在線狀態、CollabDoc）＋`work`／`execution`（租約） |
| 傳輸 | 在線狀態：`/ws` 的 `presence` op；共同編輯：`/ws/collab/{docId}`（Yjs 協定）；租約：REST |
| 適用 | Team 模式完整啟用；Personal 模式只有同一人多裝置同步（[D-0013](../decisions/0013-product-modes.md)） |

## 型別

```ts
interface PresenceEntry { userId: UserId; displayName: string; location: { kind: "project" | "task" | "run" | "memory" | "doc"; id: string }; cursor?: unknown; lastActiveAt: string }

type CollabTarget =
  | { kind: "project_goal"; id: ProjectId } | { kind: "task_description"; id: TaskId }
  | { kind: "memory_body"; id: MemoryId } | { kind: "artifact_doc"; id: ArtifactId };

interface Lease { id: `lse_${string}`; target: { kind: "run" | "task"; id: RunId | TaskId }; holder: Actor; expiresAt: string; status: "active" | "released" | "expired" | "transferred" }
```

## 方法

| 方法 | 傳輸 | 事件 | 錯誤 |
|------|------|------|------|
| `presence.join(location)`／`leave()` | WS `presence` | —（暫態） | |
| `presence.watch(scope)` → `AsyncIterable<PresenceEntry[]>` | WS | — | `forbidden` |
| `collab.open(target)` → `{ doc: Y.Doc, provider, close() }` | WS `/ws/collab/{docId}` | 結束編輯時 `*.updated` | `forbidden`（無寫入權限時以唯讀開啟） |
| `leases.acquire(target)` → `Lease` | `POST /leases` | `lease.acquired` | `conflict`（附 `details.holder`） |
| `leases.renew(id)`／`release(id)` | `POST /leases/{id}/renew|release` | `lease.renewed`／`lease.released` | |
| `leases.requestTransfer(id)` | `POST /leases/{id}/request-transfer` | `lease.transferred`（同意或逾時後） | |

`runs.send()` 會自動取得並續約 Run 租約；一般使用不需手動呼叫 `leases.*`。

```ts
const { doc, close } = await client.collab.open({ kind: "task_description", id: taskId });
const text = doc.getText("body");     // 綁定到編輯器（例如 TipTap / Monaco 的 Yjs binding）
```

## 共享集合與動作（[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)，形狀見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)）

白板、懸賞等都是 harness 模組，核心只提供下列原語。模組定義見 [spec/05 §6.3–6.4](../spec/05-harness-spec.md)。

```ts
interface Collection { id: string /* "<moduleId>:<name>" */; scope: ScopeRef; ownerModule: string; contract?: string; schema: JSONSchema; states?: string[] }
interface Record extends Versioned { id: `rec_${string}`; collectionId: string; type: string; data: unknown; state?: string; leaseId?: LeaseId; createdBy: Actor }
```

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `collections.list(scope)` | `GET /scopes/{S}/collections` | — | |
| `records.list(collectionId, { type?, state? })` | `GET /collections/{C}/records` | — | `forbidden` |
| `records.since(collectionId, seq)` | `GET /collections/{C}/records?sinceSeq=` | — | |
| `actions.list(scope)` | `GET /scopes/{S}/actions` | — | |
| `actions.invoke(actionId, input)` | `POST /actions/{actionId}` | `action.invoked`＋模組寫入的 `record.*` | `validation_failed`、`forbidden`、`conflict`、`action_failed` |

記錄沒有直接寫入的 API：所有寫入都經由 `actions.invoke`，交給擁有模組的 `onAction`。WebSocket 訂閱 Project 時一併收到 `record.*` 事件。

## 實作要點

- **事件日誌仍是唯一真相**：CollabDoc 是編輯中的暫存。所有人離開或閒置 5 秒時，以目前文字寫一個 `*.updated` 事件（`ifVersion = committedVersion`）；若期間有非協作管道改了同一欄位（例如 MCP），以 Yjs 套用該變更後再寫入，不丟失任何一方。
- **權限**：開啟 CollabDoc 時檢查寫入權；權限在編輯中被撤銷時，伺服器把該連線降為唯讀並通知。
- **在線狀態**只存在記憶體；`hosted` 多實例時以 pub/sub 廣播（介面預留）。每 15 秒心跳，30 秒無心跳移除。
- **租約**：Run 租約 5 分鐘、Task 租約 30 分鐘，持有者活動時自動續約；`request-transfer` 通知持有者，2 分鐘未回應自動轉移。同一使用者的多個裝置共用租約。
- Worker 也可以持有 Task 租約（`holder.kind = "worker"`），用來保證一個 Task 同時只有一個 Worker 處理。
- 共享集合依自己的 scope 受隔離規則約束；認領記錄即取得 `target.kind = "record"` 的通用租約。
- **跨介面一致**：狀態只有一份（事件日誌），寫入只有一條路（動作），讀取只有一種模型（投影加 `seq` 增量）。UI、REST、MCP 呼叫同一個動作必須產生相同事件，這一點列為必測。
- 必測：兩人同時打字無遺失；結束編輯只產生一個事件；租約衝突、轉移、過期；權限撤銷時降為唯讀。
