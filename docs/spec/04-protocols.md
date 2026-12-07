# 04 協定契約

PactUI 在四個位置講協定。協定閘道只做翻譯，內部一律使用 [02 的事件模型](02-data-model.md)，不以協定訊息為資料格式。

| # | 位置 | PactUI 的角色 | 對方 | 協定 |
|---|------|---------------|------|------|
| 1 | 編輯器 ↔ PactUI | ACP **agent** | Zed、JetBrains、Neovim 等 | ACP v1 over stdio（經 `pactui acp`） |
| 2 | PactUI ↔ 外部 agent | ACP **client** | claude-agent-acp、codex-acp 等 | ACP v1 over stdio（由 Host Runner 執行） |
| 3 | 任何 agent → PactUI | MCP **server** | 所有支援 MCP 的 agent | MCP，Streamable HTTP |
| 4 | Runner ↔ 容器 | 控制面 | Host Runner、遠端 Runner | PactUI Runner Protocol（JSON over WebSocket） |

## 1. ACP agent 端（編輯器接入）

### 1.1 啟動

編輯器的 agent 設定：

```json
{ "command": "pactui", "args": ["acp", "--project", "prj_01JF..."], "env": { "PACTUI_TOKEN": "<個人 token>" } }
```

`pactui acp` 讀取 stdio 的 ACP JSON-RPC，經 WebSocket（`/ws/acp`）轉給 API Gateway。所有語意在容器內的閘道處理，`pactui acp` 本身不保留狀態。

### 1.2 方法對應

| ACP 方法（編輯器 → PactUI） | PactUI 行為 |
|-----------------------------|-------------|
| `initialize` | 回 `protocolVersion: 1`；`agentCapabilities`：`loadSession: true`、`promptCapabilities: {image: true, embeddedContext: true}`、`mcpCapabilities: {http: true}`；`authMethods`：PactUI token |
| `authenticate` | 驗證 `PACTUI_TOKEN`；失敗回 ACP 錯誤 |
| `session/new` | 在 Project 內建立 Run（`origin: editor`）。`cwd` 必須在 Project workspace 之內，否則拒絕。回傳的 session 設定選項包含：harness（可選清單）、agent 來源、Worker（可選）、Task（可選） |
| `session/load` | 以 Run ID 重新載入，重播 transcript 為 `session/update` |
| `session/set_mode`／設定選項變更 | 切換 harness、agent 來源或 Worker；Run 進行中切換時，結束目前回合後生效 |
| `session/prompt` | 對應 `POST /runs/{id}/messages`；把 prompt 交給 harness，回傳 `stopReason` |
| `session/cancel` | 對應 `POST /runs/{id}/cancel` |

| ACP 方法（PactUI → 編輯器） | 時機 |
|-----------------------------|------|
| `session/update` | 轉送底層 agent 的 `agent_message_chunk`、`agent_thought_chunk`、`tool_call`、`tool_call_update`、`plan`；另加 PactUI 的狀態提示（任務狀態變更、其他人加入同一 Run）為 `agent_message_chunk` 中的系統訊息 |
| `session/request_permission` | 底層 agent 要求權限時轉給編輯器；**同時**建立 `decision.requested`，PM 端也看得到；先回答者生效，另一端收到已解決通知 |
| `fs/read_text_file`、`fs/write_text_file` | 底層 agent 要讀寫檔案且編輯器宣告支援時，轉給編輯器（讓未存檔的緩衝區生效）；否則由 Host Runner 處理 |
| `terminal/*` | 同上原則：編輯器支援時轉給編輯器，否則由 Host Runner 執行 |

### 1.3 規則

- 一個編輯器 session 對應一個 Run。
- 編輯器斷線不終止 Run；重連後以 `session/load` 接續。
- ACP v2 預覽版：閘道依 `initialize` 協商版本，v2 定案前只保證 v1。

## 2. ACP client 端（驅動外部 agent）

### 2.1 啟動

Harness Engine 決定要啟動 agent 時，經 Runner Protocol 送 `agent.spawn` 給負責該執行環境的 Runner；Runner 依 AgentSource config 在該環境執行子程序（`local` 直接執行、`ssh` 經 SSH 執行），並把子程序的 stdio 以 `agent.io` 訊息雙向轉送。ACP client 的邏輯在容器內的 Harness Engine，Host Runner 只轉送位元組與執行檔案、終端機操作。

### 2.2 方法對應

| 步驟 | PactUI 送出 | 內容 |
|------|-------------|------|
| 1 | `initialize` | `clientCapabilities: { fs: {readTextFile: true, writeTextFile: true}, terminal: true }` |
| 2 | `authenticate`（若 agent 要求） | 使用 Host Runner 上既有的登入；若需互動登入，建立 `decision.requested(kind=input)` 提示使用者在主機上完成 |
| 3 | `session/new` | `cwd` = Project workspace 路徑；`mcpServers` = `[{ type: "http", name: "pactui", url: "http://<容器對主機的位址>:7300/mcp", headers: [{name:"Authorization", value:"Bearer <run token>"}] }]` ＋ Project `toolPolicy` 允許的其他 MCP server |
| 4 | `session/prompt` | 由 harness 組裝的 prompt（見 05） |
| 5 | `session/cancel` | Run 取消時 |

| 收到 agent 的請求 | PactUI 處理 |
|-------------------|-------------|
| `session/update` | 經 harness 的 `onAgentUpdate` hook 後寫成事件（`message.chunk`、`tool_call.*`、`plan.updated`） |
| `session/request_permission` | 先查 Project `toolPolicy` 與 Worker 的「總是允許」紀錄；未命中則建立 Decision，等待人回答；回答後回傳對應 `outcome` |
| `fs/read_text_file`、`fs/write_text_file` | 路徑必須在 workspace 內，否則回錯誤；轉給 Host Runner 執行；寫入產生 `tool_call` 相關的 diff 事件 |
| `terminal/create`、`terminal/output`、`terminal/wait_for_exit`、`terminal/kill`、`terminal/release` | 轉給 Host Runner；`cwd` 限制同上 |

### 2.3 Run token

- 每個 Run 產生一個 Run token：只能存取該 Run 所在 Project（及所屬 Team 的共享層唯讀），Run 結束即失效。
- 外部 agent 只能拿到 Run token，不會拿到使用者 token。

## 3. MCP server

- 端點：`/mcp`，Streamable HTTP。驗證：`Authorization: Bearer <run token | 個人 token>`。
- 以 token 決定 scope：Run token 自動限定於該 Project；個人 token 需在工具參數帶 `projectId`。
- **外部 session token**（[D-0020](../decisions/0020-external-sessions.md)）：使用者自己開的 CLI 或編輯器 session，以個人 token 呼叫 `POST /projects/{P}/session-tokens {name}` 換發。限一個 Project、可撤銷，actor 為 `external_session`（帶名稱）；換發時建立 `origin: external_session` 的 Run，以「外部 session」出現在 Run 清單。可以讀寫記憶，也可以呼叫 Project 已安裝模組開放給 agent 的動作；但不保證自動注入上下文或被喚醒。

### 3.1 Tools

| Tool | 輸入 | 輸出 | 說明 |
|------|------|------|------|
| `pactui_get_context` | `{}` | Project 目標、目前 Task、Worker 職責、相關記憶摘要 | 建議 agent 每個 session 開頭呼叫 |
| `pactui_list_tasks` | `{status?, assignee?, limit?}` | Task[] | |
| `pactui_get_task` | `{taskId}` | Task（含驗收條件） | |
| `pactui_create_task` | `{title, description?, parentId?, acceptanceCriteria?}` | Task | 子任務拆解 |
| `pactui_update_task` | `{taskId, status?, note?, criterionMet?}` | Task | 狀態轉移規則同 API |
| `pactui_search_memory` | `{query, kind?, tags?, includeTeam?, limit?}` | MemoryItem[]（含 scope 與來源） | |
| `pactui_write_memory` | `{kind, title, body, tags?, namespace?}` | MemoryItem | 寫入預設為 `confidence: proposed`；`source` 由伺服器自動填入 |
| `pactui_request_decision` | `{question, kind, options?}` | `{decisionId}` | 非阻塞；以 `pactui_get_decision` 取結果 |
| `pactui_get_decision` | `{decisionId}` | Decision | |
| `pactui_post_message` | `{channel?, content}` | Message | 在 Project 或 Task 討論串留言 |
| `pactui_attach_artifact` | `{kind, title, uri}` | Artifact | |
| `pactui_records_read` | `{collectionId, type?, state?, sinceSeq?}` | Record[] | 讀取 Run 可見的共享集合，可只取增量 |
| `pactui_claim`／`pactui_release` | `{target: {kind, id}}` | Lease | 通用認領原語（租約） |
| `pactui_handoff` | `{toWorkerId, taskId, note}` | `{runId?}` | 交給其他 Worker（多角色 harness 使用） |

### 3.2 Resources

| URI | 內容 |
|-----|------|
| `pactui://project/{P}/goal` | Project 目標（Markdown） |
| `pactui://task/{id}` | 單一 Task |
| `pactui://memory/{id}` | 單一記憶 |
| `pactui://worker/{id}/responsibility` | Worker 職責 |

### 3.2a 模組提供的 tools

Run 接上的 harness 模組（含 Project 層模組）中，`exposeTo` 包含 `agent` 的動作，會由 PactUI MCP server 以 `<moduleId>__<action>` 的名稱暴露給 agent，例如 `builtin_whiteboard__post`、`builtin_bounty__submit`。呼叫會轉給模組的 `onAction`（[05 §4](05-harness-spec.md#4-harness-api-harness-可呼叫)）。UI 按鈕和 REST 呼叫的是同一個動作。

### 3.3 規則

- 每個工具呼叫都產生事件，`actor.kind = agent`、帶 `runId`。
- 工具錯誤回 MCP 標準錯誤格式，`message` 用人可讀的說明。

## 4. Runner 協定（Host Runner 與遠端 Runner 共用）

### 4.1 連線與配對

1. 使用者在 Web UI 產生一次性配對碼（10 分鐘有效）。
2. 主機執行 `pactui runner pair --url http://localhost:7300 --code XXXX`，取得長期 Runner token，存於主機使用者設定目錄（權限 0600）。
3. `pactui runner start` 以 WebSocket 連到 `/ws/runner`，送 `hello`。斷線時以指數退避重連（1 秒起，上限 30 秒）。

### 4.2 訊息

所有訊息：`{ "type": "...", "id": "<請求 ID>", ... }`。請求由容器送出，Runner 以相同 `id` 回應 `{type: "<原 type>.result", ok, data?, error?}`。

| type | 方向 | 內容 |
|------|------|------|
| `hello` | R → C | `{runnerId, kind: host|remote, version, os, arch, environments: {envKey, kind, allowedRoots, capabilities}[]}`；Host Runner 回報 `local` 與設定檔中的 `ssh` 環境 |
| `heartbeat` | 雙向 | 每 15 秒；45 秒未收到視為離線 |
| `agent.spawn` | C → R | `{processId, environmentId, command, args, env, cwd}`；`cwd` 必須在 `allowedRoots` 內 |
| `agent.io` | 雙向 | `{processId, stream: "stdin"|"stdout"|"stderr", data}`（UTF-8 行） |
| `agent.exit` | R → C | `{processId, code, signal?}` |
| `agent.kill` | C → R | `{processId}` |
| `fs.read` | C → R | `{environmentId, path, line?, limit?}` |
| `fs.write` | C → R | `{environmentId, path, content}`；回傳寫入前後的 diff |
| `fs.list` | C → R | `{environmentId, path, depth?}` |
| `terminal.create` | C → R | `{environmentId, terminalId, command, args, cwd, env, outputByteLimit}` |
| `terminal.output`／`terminal.wait`／`terminal.kill`／`terminal.release` | C → R | 對應 ACP terminal 方法 |
| `workspace.prepare` | C → R | `{environmentId, rootPath, mode: "directory"|"worktree", branch?, runId?}`；worktree 模式由 Runner 執行 `git worktree add`；`isolation: run` 時每個 Run 帶 `runId` 各建一個 worktree（[D-0021](../decisions/0021-workspace-isolation.md)） |
| `ollama.probe` | C → R | `{environmentId}`：檢查該環境的 Ollama 是否在線與模型清單 |
| `env.check` | C → R | `{environmentId}`：回傳連線狀態、agent 指令、GPU、作業系統 |
| `port.forward` | C → R | `{environmentId, remotePort}`：為 `ssh` 環境建立轉送（例如遠端 Ollama），回傳容器可存取的位址 |

### 4.3 `ssh` 環境（由 Host Runner 代理）

- 設定：使用者在主機的 `pactui` 設定檔中列出可用的 SSH host alias 與各自的 `allowedRoots`；Host Runner 在 `hello` 中回報。PactUI 無法新增設定檔以外的主機。
- 連線：使用主機既有的 `~/.ssh/config` 與 ssh-agent；Host Runner 維持每個環境一條多工連線（ControlMaster 或等效機制），斷線自動重連。
- `agent.spawn`：以 `ssh -T <alias> -- cd <cwd> && <command>` 啟動，stdio 即 ACP 通道。
- `fs.*`：經 SFTP；`terminal.*`：經 SSH 執行並串流輸出。
- 主機金鑰驗證失敗或需要互動輸入密碼時，`env.check` 回 `unavailable` 並附原因，不嘗試繞過。

### 4.4 `runner` 環境（遠端 Runner，MVP 後實作）

- 安裝：遠端執行 `pip install pactui-runner` 或下載 binary；Colab 範例：

  ```
  !pip install pactui-runner
  !pactui runner pair --url https://<使用者的通道網址> --code XXXX --ephemeral
  !pactui runner start --root /content
  ```

- 連線：WSS（強制 TLS）；PactUI 必須由使用者明確開啟遠端 Runner 連線（設定 `remoteRunners.enabled=true` 與對外網址），預設關閉。
- `ephemeral` Runner（Colab 等）被回收後狀態轉 `offline`；重新配對時沿用同一個環境 ID（以 `--env <envId>` 指定），讓 Project 綁定不必改。
- 檔案：遠端環境的檔案不會自動同步回主機；產出以 Artifact 上傳，或由 harness 明確指示同步（例如 git push）。

### 4.5 安全規則

- Runner 只接受各環境 `allowedRoots`（使用者在主機或遠端的設定檔中列出）底下的路徑；任何 `..` 或符號連結逃逸一律拒絕。
- SSH 金鑰、密碼、遠端憑證永遠不離開 Runner 所在機器。
- Runner 不接受容器送來的任意 shell 指令，只執行 AgentSource 中登錄的 agent 指令與 ACP `terminal/create` 請求；後者受 Project `toolPolicy` 與權限 Decision 控制。
- Runner token 可在 Web UI 撤銷；撤銷後連線立即中斷。
