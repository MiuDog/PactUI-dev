# ② ACP Gateway（編輯器使用）

## 邊界

| 項目 | 內容 |
|------|------|
| 呼叫者 | 支援 ACP 的編輯器（Zed、JetBrains、Neovim、VS Code 擴充等） |
| 進入點 | 主機上的 `pactui acp` 指令（stdio）→ WSS `/ws/acp` → 伺服器 `gateway-acp` |
| PactUI 角色 | ACP **agent**（對編輯器）；背後以 ACP **client** 驅動真正的 agent（見 [harness.md](harness.md)） |
| 驗證 | 環境變數 `PACTUI_TOKEN`（個人 token），於 ACP `authenticate` 驗證 |
| 協定版本 | ACP v1（`protocolVersion: 1`）；v2 定案後新增轉接 |

## `pactui acp` 指令

```
pactui acp --project <projectId> [--server <url>] [--worker <workerId>] [--harness <id@version>] [--agent <agentSourceId>]
```

| 參數 | 預設 | 說明 |
|------|------|------|
| `--server` | 設定檔中的伺服器，否則 `http://localhost:7300` | `team` 模式填公司主機網址（強制 https） |
| `--worker`、`--harness`、`--agent` | 無 | 預選值；也可在編輯器的 session 設定選項中切換 |

編輯器設定範例（Zed `settings.json`）：

```json
{ "agent_servers": { "PactUI": { "command": "pactui", "args": ["acp", "--project", "prj_01JF..."], "env": { "PACTUI_TOKEN": "pat_..." } } } }
```

## 方法對應

| ACP（編輯器 → PactUI） | PactUI 行為 | 對應應用服務 |
|------------------------|-------------|--------------|
| `initialize` | 回 `protocolVersion: 1`、`agentCapabilities: { loadSession: true, promptCapabilities: { image: true, embeddedContext: true }, mcpCapabilities: { http: true } }`、`authMethods: [{ id: "pactui-token" }]` | — |
| `authenticate` | 驗證 token | `identity.verify` |
| `session/new { cwd, mcpServers }` | 建 Run（`origin: "editor"`）；`cwd` 必須在 Project workspace 內；編輯器傳入的 `mcpServers` 依 toolPolicy 過濾後一併交給底層 agent | `execution.runs.start` |
| `session/load { sessionId }` | sessionId＝RunId；以 `session/update` 重播 transcript | `execution.runs.transcript` |
| `session/set_mode` 與設定選項 | 切換 harness、agent 來源、Worker、Task；回合中切換則下一回合生效 | `execution.runs.reconfigure` |
| `session/prompt { prompt }` | 交給 harness；回 `stopReason` | `execution.runs.send` |
| `session/cancel` | 取消目前回合（不結束 Run） | `harness-engine.cancelTurn` |

| ACP（PactUI → 編輯器） | 來源 |
|------------------------|------|
| `session/update`（`agent_message_chunk`、`agent_thought_chunk`、`tool_call`、`tool_call_update`、`plan`、`available_commands_update`） | 底層 agent 經 harness `onAgentUpdate` 後轉送；PactUI 狀態提示以系統訊息 chunk 送出 |
| `session/request_permission` | 底層 agent 的權限請求；同時建立 Decision（Web 端可回答，先到先得） |
| `fs/read_text_file`、`fs/write_text_file` | 編輯器宣告支援且路徑在編輯器開啟的專案內 → 轉給編輯器；否則由 Runner 處理 |
| `terminal/*` | 同上原則 |

## Session 設定選項

`session/new` 回應中提供（ACP config options）：

| id | 類型 | 選項來源 |
|----|------|----------|
| `harness` | 單選 | `client.harnesses.list(teamId)` |
| `agent` | 單選 | `client.agentSources.list(teamId)`（不可用者標示原因） |
| `worker` | 單選（可空） | Project 的 Worker |
| `task` | 單選（可空） | Project 中 `todo`／`in_progress` 的 Task |

## 實作要點

- `pactui acp` 是**無狀態轉接**：只做 stdio ↔ WSS 的逐行轉送與重連；所有語意在 `gateway-acp`。斷線時對編輯器保持 stdio 不關閉，重連後以 `session/load` 語意自動接續。
- 編輯器與 Web 同時操作同一個 Run：以 Run 為單位序列化 prompt，第二個 prompt 排隊並以系統訊息告知。
- 權限請求雙端回答的競態：見 [work.md 實作要點](work.md#實作要點)。
- 以 ACP 錄放測試驗證：錄製真實 Zed 與 agent 的 JSON-RPC 對話，重播時比對 PactUI 的輸出。
- 必測：`cwd` 不在 workspace 被拒；`session/load` 重播完整；編輯器關閉後 Run 不終止。
