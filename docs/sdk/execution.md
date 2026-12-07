# 4. Worker 與執行

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.workers`、`client.runs` |
| 伺服器模組 | `execution`（狀態）＋`harness-engine`（實際執行） |
| 關係 | 一次 Run＝介面 × harness × agent 來源 × 執行環境，可選掛在 Worker 下 |
| scope | Worker：Team（範本）或 Project；Run：Project |

## 型別

```ts
interface WorkerBinding {
  harness: { id: HarnessId; version: number };
  agentSourceId: AgentSourceId;
  environmentId?: EnvironmentId;          // 未指定則用 Project workspace 的環境
  config: Record<string, unknown>;        // 依 harness manifest 的 config.schema 驗證
  roleOverrides?: Record<string, { agentSourceId?: AgentSourceId; environmentId?: EnvironmentId }>;
}

interface Worker extends Versioned {
  id: WorkerId; scope: ScopeRef; name: string; responsibility: string /* Markdown */;
  binding: WorkerBinding; memoryNamespace: `worker:${WorkerId}`;
  status: "idle" | "running" | "paused" | "retired";
  templateRef?: { workerId: WorkerId; version: number };
  queueLength: number;
  commanders: ({ kind: "role"; role: TeamRole } | { kind: "user"; id: UserId })[];   // Team 模式
  permissions: { projects?: ProjectId[] | "all"; toolKinds?: string[]; canWriteMemory?: boolean };
}

type RunStatus = "pending" | "running" | "waiting_decision" | "completed" | "failed" | "cancelled";

interface Run extends Versioned {
  id: RunId; projectId: ProjectId; workerId?: WorkerId; taskId?: TaskId;
  harness: { id: HarnessId; version: number };
  agentSourceId: AgentSourceId; environmentId: EnvironmentId;
  origin: "web" | "editor" | "api" | "mention" | "handoff";
  status: RunStatus; sessions: SessionId[];
  usage?: { inputTokens: number; outputTokens: number; costUsd?: number; durationMs: number };
  stopReason?: string;
}

interface Transcript {
  runId: RunId;
  sessions: {
    id: SessionId; role?: string; agentSourceId: AgentSourceId; environmentId: EnvironmentId;
    items: TranscriptItem[];
  }[];
}

type TranscriptItem =
  | { kind: "message"; id: MessageId; author: Actor; content: ContentBlock[]; at: string }
  | { kind: "thought"; text: string; at: string }
  | { kind: "tool_call"; id: string; title: string; toolKind: string; status: "pending" | "in_progress" | "completed" | "failed";
      input?: unknown; output?: ContentBlock[]; locations?: { path: string; line?: number }[];
      diff?: { path: string; oldText?: string; newText: string }[]; at: string }
  | { kind: "plan"; entries: { content: string; status: "pending" | "in_progress" | "completed"; priority?: string }[]; at: string }
  | { kind: "decision"; decisionId: DecisionId; at: string };
```

## 方法

### Worker

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `workers.create(scope, { name, responsibility, binding })` | `POST /teams/{T}/workers` 或 `/projects/{P}/workers` | `worker.created` | `validation_failed`（config 不符 schema） |
| `workers.fromTemplate(projectId, { templateId, version })` | `POST /projects/{P}/workers/from-template` | `worker.created` | |
| `workers.list(scope)`、`get(id)` | `GET …` | — | |
| `workers.update(id, { name?, responsibility? }, opts)` | `PATCH /workers/{id}` | `worker.updated` | |
| `workers.rebind(id, binding, opts)` | `PUT /workers/{id}/binding` | `worker.rebound` | `validation_failed`、`agent_unavailable`（僅警告，不阻擋） |
| `workers.setCommanders(id, commanders)` | `PUT /workers/{id}/commanders` | `worker.commanders_changed` | `forbidden` |
| `workers.pause(id)`／`resume(id)`／`retire(id)` | `POST /workers/{id}/…` | `worker.status_changed`／`worker.retired` | `invalid_transition` |
| `workers.memory(id).search(q)` | 等同 `memory.search` 帶 `namespace` | — | |

### Run

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `runs.start(projectId, { harness, agentSourceId, environmentId?, workerId?, taskId?, input })` | `POST /projects/{P}/runs` | `run.created` → `run.started` | `agent_unavailable`、`environment_unavailable`、`runner_offline` |
| `runs.list(projectId, { status?, workerId?, taskId? })`、`get(id)` | `GET …` | — | |
| `runs.send(id, content)` | `POST /runs/{id}/messages` | `message.posted` | `invalid_transition`（Run 已結束） |
| `runs.cancel(id)` | `POST /runs/{id}/cancel` | `run.cancelled` | |
| `runs.transcript(id)` → `Transcript` | `GET /runs/{id}/transcript` | — | |
| `runs.stream(id)` → `AsyncIterable<RunStreamItem>` | WebSocket（見 [events.md](events.md)） | — | |

## 實作要點

- **Run 狀態機**：`pending → running ⇄ waiting_decision → completed | failed | cancelled`；只有 `harness-engine` 能把 Run 轉成 `running`／`completed`，API 只能 `cancel`。
- **併發上限**：每個 Project 預設 4 個 `running`，超過的停在 `pending`；排程器在 `run.completed|failed|cancelled` 時喚醒下一個。
- **Run token**：`run.started` 時發行，綁定 `(runId, projectId)`；`run.*` 終態時撤銷。存在記憶體快取＋資料庫，撤銷要同步讓快取失效。
- **串流**：`message.chunk`、`thought.chunk` 寫入 `stream_chunks` 表並即時推播；Run 結束時合併為 `message.posted`，再刪除 chunk。重連的客戶端以 `afterSeq` 先取已確認事件，再取尚未合併的 chunk。
- **Worker 替換不失憶**：`worker.rebound` 只改 binding；記憶以 `memoryNamespace` 歸屬 Worker，歷史 Run 保留舊 binding 的快照。
- **Worker 權限**：指揮動作（@、指派、rebind）先檢查呼叫者是否在 `commanders`；Run 執行時的有效權限 = 指揮者有效權限 ∩ `permissions`，在 Run token 發行時計算並寫入 token claims。
- **伺服器重啟**：啟動時把所有非終態 Run 標記為 `failed`（`stopReason: server_restart`），並通知 Runner 結束對應子程序。
- 必測：Run 取消後 5 秒內子程序結束；Runner 斷線 → Run `failed`；併發上限；替換 binding 後記憶仍可檢索。
