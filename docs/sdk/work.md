# 3. 工作狀態：Task、訊息、待決、產出物

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.tasks`、`client.messages`、`client.decisions`、`client.artifacts` |
| 伺服器模組 | `work` |
| 也可經由 | MCP（[mcp.md](mcp.md)）、Harness API（[harness.md](harness.md)）、ACP 權限請求（[acp.md](acp.md)） |
| scope | 全部屬於 Project |

## 型別

```ts
type TaskStatus = "todo" | "in_progress" | "blocked" | "in_review" | "done" | "cancelled";

interface Task extends Versioned {
  id: TaskId; projectId: ProjectId; title: string; description: string;
  acceptanceCriteria: { id: string; text: string; met: boolean }[];
  status: TaskStatus;
  assignee?: { kind: "user"; id: UserId } | { kind: "worker"; id: WorkerId };
  parentId?: TaskId; labels: string[]; artifactIds: ArtifactId[];
  blockedBy: ({ kind: "task"; id: TaskId } | { kind: "decision"; id: DecisionId })[];
  progress?: { done: number; total: number };   // 子任務統計（投影計算）
}

type Channel = { kind: "project"; id: ProjectId } | { kind: "task"; id: TaskId } | { kind: "session"; id: SessionId };

interface Message extends Versioned {
  id: MessageId; channel: Channel; author: Actor; content: ContentBlock[];
  mentions: { kind: "worker" | "user"; id: string }[];
}

type DecisionKind = "permission" | "choice" | "approval" | "input";
interface Decision extends Versioned {
  id: DecisionId; projectId: ProjectId; runId?: RunId; taskId?: TaskId;
  kind: DecisionKind; question: string;
  options: { id: string; label: string; description?: string }[];
  status: "open" | "resolved" | "expired" | "cancelled";
  expiresAt?: string;
  resolution?: { optionId?: string; text?: string; by: Actor; at: string; via: "web" | "editor" | "api" };
}

interface Artifact extends Versioned {
  id: ArtifactId; projectId: ProjectId; kind: "file" | "diff" | "pr" | "link" | "doc";
  title: string; uri: string; producedBy: Actor; taskId?: TaskId; runId?: RunId;
}
```

## 方法

### Task

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `tasks.create(projectId, { title, description?, parentId?, acceptanceCriteria?, labels? })` | `POST /projects/{P}/tasks` | `task.created` | `project_archived` |
| `tasks.list(projectId, { status?, assignee?, label?, parentId? })` | `GET /projects/{P}/tasks` | — | |
| `tasks.get(id)` | `GET /tasks/{id}` | — | |
| `tasks.update(id, patch, opts)` | `PATCH /tasks/{id}` | `task.updated` | `conflict`；patch 含 `status` → `invalid_request` |
| `tasks.transition(id, { to, reason? }, opts)` | `POST /tasks/{id}/transition` | `task.status_changed` | `invalid_transition` |
| `tasks.assign(id, assignee, { autoRun? })` → `{ task, runId? }` | `POST /tasks/{id}/assign` | `task.assigned`（＋`run.created`） | `validation_failed`（Worker 已 retired） |
| `tasks.unassign(id)` | `DELETE /tasks/{id}/assign` | `task.unassigned` | |
| `tasks.markCriterion(id, criterionId, met)` | `POST /tasks/{id}/criteria/{cid}/met` | `task.criterion_met` | |

允許的轉移：見 [spec/02 §4.4](../spec/02-data-model.md#44-task)。`in_review → done` 在驗收條件未全部達成時必須帶 `reason`。

### Message

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `messages.post(projectId, { channel, content, mentions? })` | `POST /projects/{P}/messages` | `message.posted`（＋@Worker 時 `run.created` 或排入佇列） | |
| `messages.list(projectId, { channel, before?, limit? })` | `GET /projects/{P}/messages` | — | |

### Decision

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `decisions.list(projectId, { status? })` | `GET /projects/{P}/decisions` | — | |
| `decisions.get(id)` | `GET /decisions/{id}` | — | |
| `decisions.request(projectId, { kind, question, options?, runId?, taskId?, expiresAt? })` | `POST /projects/{P}/decisions` | `decision.requested` | |
| `decisions.resolve(id, { optionId?, text? })` | `POST /decisions/{id}/resolve` | `decision.resolved` | `conflict`（已解決）、`validation_failed`（optionId 不存在） |
| `decisions.cancel(id)` | `POST /decisions/{id}/cancel` | `decision.cancelled` | |

### Artifact

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `artifacts.upload(projectId, file, { title, taskId? })` | `POST /projects/{P}/artifacts`（multipart） | `artifact.created` | 超過大小上限（預設 100 MB）→ `validation_failed` |
| `artifacts.link(projectId, { kind, title, uri, taskId? })` | 同上（JSON） | `artifact.created` | |
| `artifacts.list(projectId, { taskId? })`、`get(id)`、`content(id)` → `ReadableStream` | `GET …` | — | |

## 實作要點

- **狀態機放在 reducer**：`task.status_changed` 寫入前以同一份轉移表驗證，API、MCP、harness 共用；不要在各閘道各寫一份。
- **@Worker 佇列**：每個 Worker 一條 FIFO（持久化在投影表），`worker.status_changed(idle)` 時取下一則；同一則訊息 @多個 Worker 時各自排入。
- **Decision 雙端回答**（編輯器＋Web）：`resolve` 以 `ifVersion` 做樂觀鎖，第二個回答者得到 `conflict`；ACP 閘道收到 `decision.resolved` 事件後，若自己的 `request_permission` 還在等待，回傳對應 outcome。
- **Decision 與 Run**：`kind=permission` 的 Decision 建立時，Run 轉 `waiting_decision`；`blockedBy` 包含 Decision 的 Task 在解決後自動轉回 `in_progress`（由 `work` 模組的 process manager 訂閱 `decision.resolved` 處理）。
- 產出物 blob 以內容雜湊命名存放，避免重複；`content()` 檢查 scope 後才串流。
- 必測：所有不允許的狀態轉移組合；Decision 兩端同時回答；封存 Project 的所有寫入被拒。
