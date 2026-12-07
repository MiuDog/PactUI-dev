# 10. 自動化與資料：觸發器、連接器、通知、預算、資料集（預留）

> 狀態：**預留接口**。MVP 只保留型別、ID 前綴與 manifest 欄位；觸發器、連接器、通知、預算在 M7.5 實作（[D-0016](../decisions/0016-triggers-m7-5.md)），資料集在 MVP 後實作（[D-0017](../decisions/0017-dataset.md)）。規劃書見 [spec/02 §4.11c](../spec/02-data-model.md)、[F-38 至 F-46](../spec/06-features.md)。

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.triggers`、`client.connectors`、`client.notifications`、`client.budgets`、`client.datasets` |
| 呼叫者 | Web UI、CLI、SDK 使用者；harness 經 `ctx.tools.run`、`ctx.notify` |
| 擴充點 | 觸發來源（Trigger Source）、連接器（Connector）、通知通道（Notification Channel）、工具 |
| 不變式 | 對外動作必經人（[D-0019](../decisions/0019-external-effects.md)）；harness 沙盒不開放網路（[D-0023](../decisions/0023-harness-no-network.md)） |

## 型別

```ts
type Effect = "read" | "write_internal" | "external";

interface Trigger extends Versioned {
  id: `trg_${string}`; projectId: ProjectId;
  target: { kind: "worker"; id: WorkerId } | { kind: "harness"; id: HarnessId; config?: object };
  source: "schedule" | "webhook" | "connector_event" | "watch" | string;   // string：第三方觸發來源
  spec: object; timezone: string; calendar?: string;
  retryPolicy: { maxAttempts: number; backoffSec: number; onMissed: "run_once" | "skip" };
  concurrency: "skip_if_running" | "queue" | "parallel";
  watchState?: { cursor?: string; lastHash?: string; seenIds?: string[] /* 上限 1000 */ };
  enabled: boolean; budgetId?: string;
}

interface Connector extends Versioned {
  id: `con_${string}`; kind: string; scope: ScopeRef;
  auth: "oauth2" | "apiKey" | "basic"; secretRef: string; scopes: string[];
  status: "active" | "needs_reauth" | "revoked"; sensitivity: "normal" | "confidential";
  actions: { id: string; effect: Effect; inputSchema: JSONSchema }[];
}

interface Notification { id: `ntf_${string}`; level: "info" | "digest" | "important" | "urgent"; title: string; body: string; channel?: string; dedupeKey?: string; recipient: UserId; source: Actor }

interface Budget { id: `bgt_${string}`; scope: ScopeRef | { kind: "worker" | "trigger"; id: string }; limits: { tokens?: number; amount?: number; period: "day" | "month" }; used: { tokens: number; amount: number } }

interface Dataset extends Versioned { id: `dst_${string}`; projectId: ProjectId; schema: JSONSchema; primaryKey?: string[]; retention?: string; sensitivity: "normal" | "confidential" }
```

## 方法（預定）

| 方法 | REST | 事件 |
|------|------|------|
| `triggers.create/update/enable/disable/delete` | `/projects/{P}/triggers` | `trigger.created`、`trigger.updated` |
| `triggers.fireTest(id)` | `POST /triggers/{id}/test` | `trigger.fired`（`test: true`） |
| 入站 webhook | `POST /hooks/{triggerId}`（簽章驗證） | `trigger.fired` |
| `connectors.authorize(kind, scope)` → 授權網址 | `POST /connectors/authorize` | `connector.authorized` |
| `connectors.revoke(id)` | `DELETE /connectors/{id}` | `connector.revoked` |
| `notifications.settings.get/set` | `/me/notification-settings` | — |
| `budgets.set(scope, limits)` | `PUT /budgets` | `budget.updated` |
| `datasets.create/appendBatch/query` | `/projects/{P}/datasets` | `dataset.created`、`dataset.batch_appended` |
| 出站 webhook 訂閱 | `/webhooks`（篩選事件類型、簽章、重試） | `webhook.delivered`／`webhook.failed` |

## 實作要點

- 排程器在伺服器內執行，只建立 Run，不執行 agent。每次觸發都帶冪等鍵 `triggerId + scheduledAt`。
- 連接器的 token 存在祕密庫，並在到期前自動更新（[spec/07 §6a](../spec/07-nfr-security.md)）。
- 資料集的列存在資料集儲存，不進事件日誌（MVP 後選定儲存方式）。
- 隱私分級：`confidential` 的連接器與資料集內容，只送往 `local` agent 來源。
