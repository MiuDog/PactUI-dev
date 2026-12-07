# 05 Harness 規格

> 依據：D-0004（編排策略屬於 harness）、D-0005（harness 可跨 scope）、D-0007（Ollama）、A-4（兩種形式共用一份規格）

## 1. 定位

Harness 決定 agent 怎麼工作：角色、提示組裝、流程與編排、工具權限、記憶讀寫策略、評估點。PactUI 提供 **Harness Engine** 執行 harness，並只透過本規格定義的接口讓 harness 存取 Core。

兩種形式共用同一份 manifest 與 hook 介面：

| 形式 | 用途 | agent 迴圈在哪 |
|------|------|----------------|
| `proxy` | 包裝外部 ACP agent（Claude Agent、Codex CLI） | 外部 agent 內部；harness 只能改 prompt、注入上下文與工具、過濾回應 |
| `loop` | 驅動沒有 ACP agent 的模型（Ollama），或研究者需要完整控制 | PactUI 內建的 agent 迴圈；harness 可控制每一步 |

## 2. Manifest

Harness 套件是一個 zip，根目錄有 `pactui-harness.json`：

```json
{
  "id": "builtin.focus",
  "name": "單 agent 高專注",
  "version": 3,
  "specVersion": 1,
  "form": "proxy | loop | any",
  "scopeLevel": "worker | project | team",
  "entry": "index.js",
  "roles": [
    { "name": "dev", "description": "實作者", "agentSource": "inherit", "environment": "inherit", "systemPrompt": "prompts/dev.md" }
  ],
  "layer": "loop",
  "interfaces": { "web": "full", "acp": "full", "mcp": "full", "required": [] },
  "permissions": {
    "memory": { "read": ["project", "team"], "write": ["project"] },
    "tasks": { "read": true, "write": true },
    "decisions": true,
    "spawnRoles": true,
    "promotionPropose": false,
    "tools": ["git.diff", "imap.fetch"],
    "notify": false
  },
  "config": {
    "schema": { "type": "object", "properties": { "maxTurns": { "type": "integer", "default": 30 } } }
  },
  "evaluation": [
    { "id": "tests_pass", "description": "測試全部通過", "kind": "command", "command": "npm test" }
  ]
}
```

| 欄位 | 規則 |
|------|------|
| `id` + `version` | 套件身分；版本為整數，發布後不可變 |
| `specVersion` | 本規格版本，MVP 為 `1` |
| `form` | `any` 表示兩種形式都能跑（依 agent 來源決定） |
| `scopeLevel` | 宣告作用層級（D-0005）：`worker` 單一 Worker 任務編排；`project` 指揮多個 Worker；`team` 泛用流程（以 Team 資產發布，在 Project 內執行） |
| `entry` | 實作檔，在沙盒化的 JS 執行環境（MVP：Node.js `worker_threads`＋受限 API；不提供檔案系統與網路，只能用 Harness API） |
| `roles` | 角色清單；`agentSource`、`environment` 為 `inherit` 時使用 Run 指定的值，也可在 binding config 中為角色指定特定來源或執行環境（例如訓練角色指定 Colab 環境） |
| `permissions` | Harness API 的權限；超出宣告的呼叫被拒並產生 `harness.hook_failed` |
| `config.schema` | JSON Schema；Run 或 Worker binding 的 `config` 依此驗證 |
| `evaluation` | 評估點宣告（供自進化編排與研究者使用；MVP 只執行 `command` 型） |

## 3. 生命週期與 Hook

```mermaid
sequenceDiagram
  participant E as Harness Engine
  participant H as Harness
  participant A as Agent（ACP 或 loop）
  E->>H: onRunStart(ctx)
  H->>E: openSession(role) / 組裝 prompt
  E->>A: session/new + session/prompt
  A-->>E: session/update（串流）
  E->>H: onAgentUpdate(update)
  A-->>E: request_permission
  E->>H: onPermissionRequest(req)
  H-->>E: allow / deny / askHuman
  A-->>E: stopReason
  E->>H: onTurnEnd(result)
  H->>E: next：再 prompt / 交給其他角色 / 完成
  E->>H: onRunEnd(summary)
```

| Hook | 輸入 | 回傳 | 預設行為 |
|------|------|------|----------|
| `onRunStart(ctx)` | Run、Project、Task、Worker、config | `void` | 以第一個角色開 session，prompt＝使用者輸入 |
| `buildPrompt(role, input, ctx)` | 角色、原始輸入 | `ContentBlock[]` | 前置 Worker 職責＋`pactui_get_context` 摘要 |
| `onAgentUpdate(sessionId, update)` | ACP `session/update` 內容 | `update | null`（可修改或過濾） | 原樣通過 |
| `onPermissionRequest(sessionId, req)` | 工具與選項 | `"allow_once" | "allow_always" | "reject" | "ask_human"` | `ask_human` |
| `onTurnEnd(sessionId, result)` | stopReason、最後訊息 | `{action: "prompt", sessionId, content} | {action: "handoff", role, content} | {action: "complete", summary} | {action: "wait_decision", decisionId}` | `complete` |
| `onDecisionResolved(decision)` | Decision | 同 `onTurnEnd` 的 action | 繼續原 session |
| `onAction(actionId, input, caller)` | 本模組的動作被 UI、REST 或 agent 呼叫 | 結果或錯誤 | 拒絕（未實作） |
| `onRecordsChange(changes)` | 本模組訂閱的集合有變更 | 同 `onTurnEnd` 的 action | 忽略 |
| `onBuildContext(run, budget)` | 上下文層：每回合送 prompt 前，提供要注入的片段 | `{segments, tokens}` | 不注入 |
| `onRunEnd(summary)` | 結果、usage | `void` | 寫入一則 `summary` 記憶（`proposed`） |
| `loop.step(state)`（僅 `loop` 形式） | 對話歷史、可用工具 | `{messages}`（送模型前的最終訊息） | 見第 5 節 |

每個 hook 的逾時預設 10 秒（`loop.step` 為 120 秒）；逾時或丟出例外 → `harness.hook_failed` 事件，Run 進入 `failed`，除非 hook 標記為可略過。

## 4. Harness API（harness 可呼叫）

| 方法 | 說明 | 權限 |
|------|------|------|
| `ctx.openSession(role, opts?)` | 依角色開一個 agent session | — |
| `ctx.prompt(sessionId, content)` | 送出 prompt | — |
| `ctx.cancel(sessionId)` | | — |
| `ctx.memory.search(query, opts)` | 查詢記憶，依宣告的 read scope 過濾 | `memory.read` |
| `ctx.memory.write(item)` | 寫入記憶（`proposed`） | `memory.write` |
| `ctx.tasks.list/get/create/update` | | `tasks.*` |
| `ctx.decisions.request(spec)` | 建立 Decision | `decisions` |
| `ctx.workers.handoff(workerId, taskId, note)` | 交給其他 Worker，建立新 Run | `spawnRoles` |
| `ctx.promotion.propose(candidate, evidence)` | 提出沉澱（仍需人工審核，A-6） | `promotionPropose` |
| `ctx.evaluate(evaluationId)` | 經 Host Runner 執行評估點，回傳結果 | `evaluation` 宣告 |
| `ctx.collections.register(spec)` | 註冊本模組擁有的共享集合（schema、契約、狀態） | `provides` 宣告 |
| `ctx.records.list(filter)`／`since(collectionId, seq)` | 讀取可見的共享集合，可取增量 | `reads` 宣告 |
| `ctx.records.create/update/setState/archive` | 寫入本模組擁有的記錄（只能在 `onAction` 或 hook 內） | — |
| `ctx.leases.acquire(target)`／`release(id)` | 通用認領原語 | — |
| `ctx.tools.run(toolId, args, {environmentId?})` | 確定性步驟：在執行環境（經 Runner）或連接器中執行已註冊的工具，不開 agent session；結果與耗時寫成事件。`effect: external` 的工具一律先建立 Decision 等人核准 | `permissions.tools` |
| `ctx.notify({level, title, body, dedupeKey?})` | 送出通知，依使用者的通道、勿擾時段與彙整設定路由（M7.5） | `permissions.notify` |
| `ctx.emit(type, payload)` | 寫入 harness 自訂事件，type 前綴 `x.<harnessId>.` | — |
| `ctx.log(level, msg)` | 除錯日誌（不進事件日誌） | — |

**沙盒不開放網路**（[D-0023](../decisions/0023-harness-no-network.md)）：harness 需要外部資料時一律經 `ctx.tools.run`。**對外動作必經人**（[D-0019](../decisions/0019-external-effects.md)）：`onPermissionRequest` 對 `effect: external` 的請求回傳 `allow_*` 會被核心忽略，改為 `ask_human`。

自進化編排策略（D-0004）就是用 `ctx.evaluate` 取得評估結果、修改自己的流程設定，再以 `ctx.promotion.propose` 送出新版 SOP 或 harness 設定；PactUI 不額外提供專用機制。完整的自進化 harness 不在 MVP，但以上接口在 MVP 就必須存在。

## 5. `loop` 形式：自建 agent 迴圈（Ollama）

### 5.1 迴圈

```
loop:
  messages = harness.loop.step(state)          # harness 決定送什麼
  resp = model.chat(messages, tools, stream)   # Ollama /api/chat
  串流 → message.chunk / thought.chunk 事件
  if resp.tool_calls:
     for call in tool_calls:
        權限檢查（onPermissionRequest）
        執行工具 → tool_call.* 事件
        把結果加入 state
     continue
  else:
     → onTurnEnd
```

### 5.2 模型接口

| 項目 | 規格 |
|------|------|
| 端點 | AgentSource `config.baseUrl`（預設 `http://host.docker.internal:11434`）＋ `/api/chat`；若指定 `environmentId`（例如遠端 GPU 機器），經 Runner `port.forward` 取得位址 |
| 請求 | `{model, messages, tools, stream: true, options}` |
| 工具 | 以 JSON Schema 宣告；模型不支援工具呼叫時 Run 建立即失敗並提示（`agent_unavailable`, `reason: model_no_tools`） |
| 上下文上限 | 由 AgentSource `options.num_ctx` 決定；超過 80% 時觸發壓縮（見 5.4） |

### 5.3 內建工具（loop 形式）

| 工具 | 執行處 | 說明 |
|------|--------|------|
| `read_file`、`write_file`、`edit_file`、`list_dir`、`search` | 執行環境（經 Runner） | 限 workspace 內 |
| `run_command` | 執行環境（terminal） | 需權限 |
| PactUI MCP 全部工具（見 [04 第 3 節](04-protocols.md#3-mcp-server)） | Core | 直接呼叫，不經 HTTP |

### 5.4 上下文控管（回應 Sculpt 的經驗）

Engine 提供而非由每個 harness 自建：

- **固定區**：系統提示＋Worker 職責＋Project 目標，永遠保留。
- **記憶區**：每回合以目前任務為查詢自動檢索前 N 條記憶（N 預設 8，可由 harness 調整）。
- **對話區**：最近的訊息；超過上限時，最舊的段落由同一模型摘要成一則 `summary`，原文保留在事件日誌。
- Harness 可在 `loop.step` 中完全覆寫以上策略。

## 6. 內建 harness（MVP）

### 6.1 `builtin.focus`：單 agent 高專注

- `form: any`、`scopeLevel: worker`、一個角色 `dev`。
- 行為：開一個 session，prompt 前置 Worker 職責與相關記憶；每回合結束若 agent 沒有呼叫 `pactui_update_task` 標記完成，則保持 Run 在等待使用者輸入（編輯器情境）或標記 `in_review`（指派情境）。
- Run 結束時寫一則摘要記憶。

### 6.2 `builtin.trio`：多角色協作（PM＋開發＋審查）

- `form: any`、`scopeLevel: project`、三個角色：`pm`、`dev`、`reviewer`。
- 流程：
  1. `pm` 讀取 Project 目標與 Task，拆成子任務（`pactui_create_task`）並寫明驗收條件。
  2. 對每個子任務，指派給 `dev` 角色的 Worker（若 Project 有綁定）或臨時 session。
  3. `dev` 完成後狀態轉 `in_review`，交給 `reviewer`。
  4. `reviewer` 依驗收條件審查；通過 → `done`；不通過 → 回到 `in_progress` 並附意見，最多來回 3 次，超過則建立 Decision 交給人。
  5. 任何角色遇到無法決定的事 → `pactui_request_decision`，PM 看板出現待決卡。
- 角色可各自使用不同 agent 來源（例如 dev 用 Claude Agent、reviewer 用 Codex CLI）。

> 6.3、6.4 與 §2 manifest 中的 `layer`、`provides`、`requires`、`interfaces`、`actions` 欄位，以及模組組合方式，見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)。Project 預設不裝任何模組，以下兩個第一方模組都需另外安裝。

### 6.3 `builtin.whiteboard`：共享上下文白板（上下文層，[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)）

- `layer: context`，裝在 Project 上；同一 Project 的所有 Run 共用。不預設安裝。
- 擁有集合 `builtin.whiteboard:items`，提供契約 `context.board@1`。項目 `data`：`title`、`body`（Markdown）、`topic?`、`pinned`、`expiresAt?`、`supersedes?`。內建類型只有 `note`，其他模組可以註冊新類型（例如懸賞）。
- 動作：`post`、`edit`、`pin`、`archive`、`promote`（轉為記憶 `proposed` 或 Task）；`post` 和 `edit` 開放給 agent。
- `onBuildContext`：每回合把上次之後的白板增量（排除過期與被取代的項目）放進 prompt，受 token 預算限制。
- 介面：桌面與行動版由 `pactui.whiteboard` 面板呈現；ACP 和 CLI session 只靠 prompt 注入和工具；外部 session 只能經工具讀寫（[D-0020](../decisions/0020-external-sessions.md)）。

### 6.4 `builtin.bounty`：懸賞（指揮流程層，自主認領）

- `layer: flow`，需要 `context.board@1`。和 `builtin.trio` 的差別是**工作由 agent 自行認領，而不是由上層指派**。
- 在白板註冊 `bounty` 類型：`data` 含驗收條件（可帶 `command`）、`reward {priority, budget?, capability?}`（[D-0022](../decisions/0022-bounty-reward.md)）、`paths`、`blockedBy`。認領時檢查 `paths` 與其他進行中懸賞是否重疊；`blockedBy` 未完成時不可認領。狀態 `open → claimed → submitted → accepted`，可退回 `open` 或改為 `withdrawn`。
- 動作：`post`、`claim`（取得 `record` 租約）、`submit`、`accept`、`reject`、`withdraw`；前三項開放給 agent。
- `onRecordsChange` 讓閒置的 session 自動認領，依優先度、能力和 `paths` 不重疊挑選。
- 驗收條件帶 `command` 時以 `ctx.evaluate` 執行，通過即自動接受；否則由張貼者或人確認。
- 渲染器：提供懸賞卡片的 UI 渲染器（狀態、認領者、按鈕），在 `pactui.whiteboard` 內顯示。
- 獎勵屬於本模組 schema，不影響核心。依完成率與退回率累積的信譽延到 MVP 之後（[D-0022](../decisions/0022-bounty-reward.md)）。

Manifest 節錄：

```json
{
  "id": "builtin.bounty",
  "layer": "flow",
  "scopeLevel": "project",
  "requires": { "contracts": ["context.board@1"] },
  "provides": { "recordTypes": ["builtin.whiteboard:items/bounty"], "contracts": ["flow.bounty@1"] },
  "interfaces": { "web": "enhanced", "acp": "degraded", "mcp": "degraded", "required": [] },
  "actions": [
    { "id": "builtin.bounty.claim", "exposeTo": ["agent", "ui"], "inputSchema": { "type": "object", "required": ["recordId"] } },
    { "id": "builtin.bounty.submit", "exposeTo": ["agent", "ui"], "inputSchema": { "type": "object", "required": ["recordId", "summary"] } },
    { "id": "builtin.bounty.accept", "exposeTo": ["ui"], "roles": ["poster", "project.lead"] }
  ]
}
```

