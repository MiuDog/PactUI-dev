# 共用型別

`@pactui/sdk` 匯出以下型別，所有系統共用。資料模型完整欄位見 [spec/02](../spec/02-data-model.md)。

## 1. ID

```ts
type Ulid = string;
type OrgId = `org_${Ulid}`;      type TeamId = `team_${Ulid}`;
type ProjectId = `prj_${Ulid}`;  type UserId = `usr_${Ulid}`;
type WorkerId = `wkr_${Ulid}`;   type TaskId = `tsk_${Ulid}`;
type RunId = `run_${Ulid}`;      type SessionId = `ses_${Ulid}`;
type DecisionId = `dec_${Ulid}`; type MemoryId = `mem_${Ulid}`;
type ArtifactId = `art_${Ulid}`; type PromotionId = `prm_${Ulid}`;
type HarnessId = string;         // 套件 id，例如 "builtin.focus"（非 ULID）
type AgentSourceId = `src_${Ulid}`; type RunnerId = `rnr_${Ulid}`;
type EnvironmentId = `env_${Ulid}`; type ThemeId = string; type PluginId = string;
type EventId = `evt_${Ulid}`;    type MessageId = `msg_${Ulid}`;
```

**實作要點**：ID 在伺服器端產生；客戶端送來的 ID 一律忽略（匯入除外）。前綴驗證放在 API 層，錯誤前綴回 `400 invalid_request`。

## 2. Scope 與 Actor

```ts
type ScopeRef = { kind: "team"; id: TeamId } | { kind: "project"; id: ProjectId };

type Actor =
  | { kind: "user"; id: UserId }
  | { kind: "worker"; id: WorkerId; runId?: RunId }
  | { kind: "harness"; id: HarnessId; runId: RunId }
  | { kind: "agent"; id: AgentSourceId; runId: RunId; sessionId?: SessionId }
  | { kind: "system"; id: "system" };
```

**實作要點**：Actor 由伺服器依 token 判定，不接受客戶端指定。Run token 呼叫時 actor 為 `agent`，harness 內呼叫時為 `harness`。

## 3. ContentBlock

與 ACP v1 content block 相容，閘道可原樣轉送。

```ts
type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; mimeType: string; data: string /* base64 */ }
  | { type: "resource_link"; uri: string; name?: string; mimeType?: string }
  | { type: "resource"; resource: { uri: string; mimeType?: string; text?: string; blob?: string } };
```

## 4. 事件信封與分頁

```ts
interface PactEvent<T extends string = string, P = unknown> {
  id: EventId;
  type: T;                 // 例如 "task.created"
  schemaVersion: number;
  scope: ScopeRef;
  seq: number;             // scope 內單調遞增
  occurredAt: string;
  actor: Actor;
  causationId?: EventId;
  correlationId?: string;
  payload: P;
}

interface Page<T> { items: T[]; nextCursor?: string }
interface ListOptions { limit?: number /* ≤200 */; cursor?: string; signal?: AbortSignal }
interface MutateOptions { ifVersion?: number; idempotencyKey?: string; signal?: AbortSignal }

interface Versioned { createdAt: string; updatedAt: string; version: number }
```

## 5. 錯誤

```ts
class PactError extends Error {
  code: PactErrorCode;
  status: number;          // HTTP 狀態
  details?: Record<string, unknown>;
  requestId?: string;
}

type PactErrorCode =
  | "invalid_request" | "unauthenticated" | "forbidden" | "not_found"
  | "conflict" | "invalid_transition" | "validation_failed" | "project_archived"
  | "redaction_unconfirmed" | "rate_limited" | "setup_required"
  | "runner_offline" | "environment_unavailable" | "agent_unavailable"
  | "harness_error" | "internal";
```

| code | 何時 | 客戶端應該 |
|------|------|-----------|
| `conflict` | `ifVersion` 不符 | 重新 `get` 後重試 |
| `not_found` | 不存在或無權得知 | 不要重試 |
| `runner_offline`、`environment_unavailable`、`agent_unavailable` | 依賴不在線 | 提示使用者；可稍後重試 |
| `rate_limited` | 超過速率 | 依 `Retry-After` 重試（SDK 自動） |

**實作要點**：跨 scope 一律 `not_found`，不可回 `forbidden`（避免洩漏存在性）；`forbidden` 只用於「看得到但沒權限操作」。
