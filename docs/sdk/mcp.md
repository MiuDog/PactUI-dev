# ③ MCP Server（agent 使用）

## 邊界

| 項目 | 內容 |
|------|------|
| 呼叫者 | 外部 agent（經 ACP `session/new` 的 `mcpServers` 注入）、Ollama 自建迴圈（程序內直接呼叫） |
| 端點 | `/mcp`，Streamable HTTP |
| 驗證 | `Authorization: Bearer <Run token>`（自動限定在該 Run 的 Project）；個人 token 需帶 `projectId` |
| 伺服器模組 | `gateway-mcp`（只做翻譯，呼叫 `work`、`memory`、`execution` 的應用服務） |
| 實作 | 官方 MCP TypeScript SDK 的 server |

## Tools

所有 tool 的輸入以 JSON Schema 宣告；下表為 TypeScript 等價型別。每次呼叫都寫入一個以 `actor.kind = "agent"` 標示、帶 `runId` 的事件（讀取類寫 `tool_call.*` 的審計事件，修改類寫對應的領域事件）。

| Tool | 輸入 | 輸出 | 對應應用服務 |
|------|------|------|--------------|
| `pactui_get_context` | `{}` | `{ project: { goal }, task?: Task, worker?: { name, responsibility }, memory: MemoryHit[], openDecisions: number }` | 組合查詢 |
| `pactui_list_tasks` | `{ status?: TaskStatus[]; assignee?: "me" \| string; limit?: number }` | `Task[]` | `work.tasks.list` |
| `pactui_get_task` | `{ taskId: TaskId }` | `Task` | `work.tasks.get` |
| `pactui_create_task` | `{ title: string; description?: string; parentId?: TaskId; acceptanceCriteria?: string[] }` | `Task` | `work.tasks.create` |
| `pactui_update_task` | `{ taskId: TaskId; status?: TaskStatus; note?: string; criterionMet?: string }` | `Task` | `work.tasks.transition`／`markCriterion`／`messages.post` |
| `pactui_search_memory` | `{ query: string; kind?: MemoryKind[]; tags?: string[]; includeTeam?: boolean; limit?: number }` | `MemoryHit[]` | `memory.search` |
| `pactui_write_memory` | `{ kind: MemoryKind; title: string; body: string; tags?: string[]; namespace?: "shared" \| "worker" }` | `MemoryItem` | `memory.write`（強制 `proposed`） |
| `pactui_request_decision` | `{ question: string; kind: "choice" \| "approval" \| "input"; options?: string[] }` | `{ decisionId: DecisionId }` | `work.decisions.request` |
| `pactui_get_decision` | `{ decisionId: DecisionId }` | `Decision` | `work.decisions.get` |
| `pactui_post_message` | `{ text: string; taskId?: TaskId }` | `Message` | `work.messages.post` |
| `pactui_attach_artifact` | `{ kind: "link" \| "pr" \| "doc"; title: string; uri: string; taskId?: TaskId }` | `Artifact` | `work.artifacts.link` |
| `pactui_records_read` | `{ collectionId: string; type?: string; state?: string; sinceSeq?: number }` | `{ records: Record[]; seq: number }` | `collab.records.list`／`since` |
| `pactui_claim`／`pactui_release` | `{ target: { kind: string; id: string } }` | `Lease` | `collab.leases.acquire`／`release` |
| `pactui_handoff` | `{ toWorkerId: WorkerId; taskId: TaskId; note: string }` | `{ runId?: RunId; queued: boolean }` | `execution.handoff` |

### 模組提供的工具（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）

Run 接上的 harness 模組中，`exposeTo` 含 `agent` 的動作，以 `<moduleId>__<action>`（`.` 換成 `_`）的名稱出現在 `tools/list`，例如：

| 工具 | 來源模組 | 說明 |
|------|---------|------|
| `builtin_whiteboard__post`／`__edit` | `builtin.whiteboard` | 張貼或修改白板項目 |
| `builtin_bounty__post`／`__claim`／`__submit` | `builtin.bounty` | 張貼、認領、提交懸賞 |

呼叫時轉為 `collab.actions.invoke(actionId, input)`，與 UI 按鈕走同一條路。模組增減時發送 `notifications/tools/list_changed`。

### 外部 session（[D-0020](../decisions/0020-external-sessions.md)）

使用者自己開的 CLI 或編輯器 session，以 `auth.createSessionToken` 換到的 token 連線 `/mcp`。scope 固定為一個 Project，actor 為 `external_session`。可用的工具和 Run token 相同：核心工具，以及 Project 已安裝模組開放給 agent 的動作。但不保證自動注入上下文或被喚醒。

### `effect` 標註（[D-0019](../decisions/0019-external-effects.md)）

每個工具在 `tools/list` 的 `annotations` 帶 `pactui/effect: read | write_internal | external`。`external` 的呼叫會先建立 Decision，回傳 `{ pendingDecisionId }`；人核准後才執行。

## Resources

| URI 樣板 | 內容 | MIME |
|----------|------|------|
| `pactui://project/{projectId}/goal` | Project 目標 | `text/markdown` |
| `pactui://task/{taskId}` | Task | `application/json` |
| `pactui://memory/{memoryId}` | 記憶內容 | `text/markdown` |
| `pactui://worker/{workerId}/responsibility` | Worker 職責 | `text/markdown` |

## 錯誤

以 MCP tool 結果的 `isError: true` 回傳，`content` 為人可讀說明，並在 `_meta.pactui.code` 放 `PactErrorCode`。協定層錯誤（未驗證、tool 不存在）用 JSON-RPC 錯誤。

## 實作要點

- **tool 描述是提示詞**：description 用英文撰寫、具體說明何時該用（agent 對英文描述的遵循度較穩定），中文說明放在本文件。
- `assignee: "me"` 解析為 Run 的 Worker；沒有 Worker 時為空結果。
- `pactui_write_memory` 的 `namespace: "worker"` 只有 Run 有 Worker 時可用。
- `pactui_get_context` 的記憶部分以目前 Task 標題＋描述為查詢，取前 8 條，總長截斷到 4,000 tokens。
- 速率限制：每個 Run token 每分鐘 120 次；超過回 `rate_limited`，避免 agent 陷入迴圈。
- 必測：以 MCP inspector 驗證 schema；Run token 帶其他 Project ID 一律 not found；每個 tool 的事件 actor 正確。
