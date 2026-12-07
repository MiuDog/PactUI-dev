# ⑤ Runner Protocol（`@pactui/runner`）

## 邊界

| 項目 | 內容 |
|------|------|
| 呼叫者 | Host Runner、遠端 Runner、第三方執行環境外掛（例如 Kubernetes） |
| 傳輸 | WebSocket `/ws/runner`（非 localhost 強制 WSS） |
| 驗證 | Runner token（由一次性配對碼換取） |
| 方向 | Runner 主動連線；伺服器送請求、Runner 回應；Runner 主動送 `hello`、`heartbeat`、`agent.io`、`agent.exit` |
| 伺服器模組 | `runner-hub` |

## 1. 訊息框架

```ts
type RunnerFrame =
  | { type: string; id: string; [k: string]: unknown }                                   // 請求
  | { type: `${string}.result`; id: string; ok: true; data?: unknown }                   // 成功
  | { type: `${string}.result`; id: string; ok: false; error: { code: RunnerErrorCode; message: string } };

type RunnerErrorCode = "path_denied" | "env_unavailable" | "command_not_found" | "spawn_failed" | "timeout" | "not_found" | "internal";
```

## 2. 訊息目錄

| type | 方向 | 參數 | 回應 data |
|------|------|------|-----------|
| `hello` | R→S | `{ runnerId?, kind: "host"\|"remote", version, os, arch, environments: { envKey: string; kind: "local"\|"ssh"\|"runner"; hostAlias?: string; allowedRoots: string[] }[] }` | `{ runnerId, environmentIds: Record<envKey, EnvironmentId> }` |
| `heartbeat` | 雙向 | `{}` | —（每 15 秒；45 秒無訊息視為離線） |
| `env.check` | S→R | `{ environmentId }` | `ExecutionEnvironment["capabilities"]` |
| `workspace.prepare` | S→R | `{ environmentId, rootPath, mode, branch? }` | `{ rootPath }`（worktree 實際路徑） |
| `agent.spawn` | S→R | `{ environmentId, processId, command, args, env, cwd }` | `{ pid }` |
| `agent.io` | 雙向 | `{ processId, stream: "stdin"\|"stdout"\|"stderr", data: string }` | —（逐行，不回應） |
| `agent.exit` | R→S | `{ processId, code, signal? }` | — |
| `agent.kill` | S→R | `{ processId, graceMs?: number }` | `{}` |
| `fs.read` | S→R | `{ environmentId, path, line?, limit? }` | `{ content }` |
| `fs.write` | S→R | `{ environmentId, path, content }` | `{ diff: { oldText?, newText } }` |
| `fs.list` | S→R | `{ environmentId, path, depth? }` | `{ entries: { name, type, size? }[] }` |
| `terminal.create` | S→R | `{ environmentId, terminalId, command, args, cwd, env, outputByteLimit }` | `{}` |
| `terminal.output` | S→R | `{ terminalId }` | `{ output, truncated, exitStatus? }` |
| `terminal.wait` | S→R | `{ terminalId }` | `{ exitCode, signal? }` |
| `terminal.kill`、`terminal.release` | S→R | `{ terminalId }` | `{}` |
| `port.forward` | S→R | `{ environmentId, remotePort }` | `{ url }`（伺服器可存取的位址） |
| `ollama.probe` | S→R | `{ environmentId }` | `{ url, models: { name, supportsTools }[] }` |

## 3. 撰寫執行環境外掛

```ts
import { RunnerHost, type EnvironmentAdapter } from "@pactui/runner";

const k8s: EnvironmentAdapter = {
  kind: "k8s",
  async describe() { return { allowedRoots: ["/workspace"] }; },
  async check() { return { os: "linux", agents: [], gpu: [] }; },
  async spawn({ command, args, env, cwd }) { /* 建立 Pod 並回傳 stdio 串流 */ return { stdin, stdout, stderr, kill, wait }; },
  fs: { read, write, list },
  terminal: { create, output, wait, kill, release },
  portForward: async (port) => ({ url: "http://…" }),
};

new RunnerHost({ serverUrl, token, adapters: [k8s] }).start();
```

`EnvironmentAdapter` 是 `local`、`ssh` 內建實作所用的同一個介面。

## 4. 實作要點

- **路徑守門在 Runner 端**（伺服器端也檢查，雙重防護）：`realpath` 後必須以某個 `allowedRoots` 為前綴；拒絕符號連結逃逸與 `..`。Windows 需正規化磁碟代號與大小寫。
- **Runner 不執行任意指令**：`agent.spawn` 的 `command` 必須存在於伺服器端 AgentSource，且 Runner 端另有允許清單（設定檔 `allowedAgentCommands`，預設內建 claude-agent-acp、codex-acp）；`terminal.create` 只在 ACP 權限流程通過後才會被伺服器送出。
- **`ssh` 轉接**：每個 alias 一條多工連線；`agent.spawn` → `ssh -T alias -- cd <cwd> && exec <cmd>`；`fs.*` 經 SFTP；主機金鑰不符直接失敗。
- **`agent.io` 背壓**：每個 process 的待送緩衝上限 4 MB，超過暫停讀取子程序 stdout。
- **重連**：斷線時子程序保持 30 秒寬限，重連後以 `processId` 對應恢復；超過寬限則 kill 並回報 `agent.exit`。
- **版本相容**：`hello.version` 與伺服器比對主版本，不相容時伺服器回錯誤並關閉連線，Runner 顯示需升級哪一方。
- 必測：路徑逃逸矩陣（含 Windows）；ssh 主機金鑰不符；斷線 30 秒內恢復與超時 kill。
