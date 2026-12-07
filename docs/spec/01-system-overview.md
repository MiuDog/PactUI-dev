# 01 系統總覽與部署

## 1. 元件

| 元件 | 位置 | 職責 |
|------|------|------|
| **Core** | 容器 | 事件日誌、投影、scope 與隔離、記憶池、Worker、沉澱與版本；唯一擁有狀態的元件 |
| **API Gateway** | 容器 | PactUI REST＋WebSocket API；驗證與權限檢查；所有其他元件都經由它存取 Core |
| **MCP Server** | 容器 | 把工作狀態與記憶以 MCP tools／resources 提供給 agent（Streamable HTTP） |
| **Harness Engine** | 容器 | 載入 harness、管理執行（Run）生命週期、呼叫 Hook、自建迴圈的推理呼叫 |
| **Web UI** | 容器 | React＋TypeScript（[D-0012](../decisions/0012-frontend.md)）；桌面為 rail／左 sidebar／stage／inspector 四區版面；PM 看板＋聊天、Worker 與沉澱審核頁面；響應式＋PWA 供行動裝置遠端操作；只呼叫公開 API；支援 theme 與 UI 外掛（F-27、F-28） |
| **Host Runner**（[D-0009](../decisions/0009-host-runner.md)） | 主機 | 與容器以 WebSocket 長連線；驅動 `local` 與 `ssh` 執行環境：啟動與管理 agent 子程序、存取專案目錄、執行終端機；提供 `pactui acp` 指令讓編輯器以 stdio 接入 |
| **遠端 Runner**（[D-0010](../decisions/0010-execution-environments.md)，MVP 後） | Colab、雲端 VM 等 | 同一個 `pactui runner` 程式，在遠端主動連回 PactUI，驅動一個 `runner` 執行環境 |
| **Storage** | 容器（volume）或外部 | 事件與投影：SQLite（`solo`、`team`）或 PostgreSQL（`team`、`hosted`）；檔案：volume 或 S3 相容儲存 |
| **Auth Provider** | 容器 | 內建本機帳號；可插拔 OIDC／LDAP（D-0011） |

## 2. 部署拓撲

```mermaid
flowchart LR
  subgraph Host["使用者主機"]
    ED["編輯器<br/>Zed / JetBrains / Neovim"]
    ACPBR["pactui acp<br/>（stdio 轉接）"]
    HR["Host Runner"]
    AG1["claude-agent-acp"]
    AG2["codex-acp"]
    OL["Ollama"]
    REPO["專案目錄 / worktree"]
  end
  subgraph Docker["Docker 容器"]
    GW["API Gateway<br/>REST + WS"]
    MCP["MCP Server"]
    HE["Harness Engine"]
    CORE["Core<br/>事件日誌 + 投影"]
    UI["Web UI"]
    DB[("SQLite + blobs")]
  end
  ED -- stdio ACP --> ACPBR -- WS --> GW
  HR <-- WS 控制通道 --> GW
  HR -- stdio ACP --> AG1 & AG2
  AG1 & AG2 -- MCP HTTP --> MCP
  HE -- HTTP --> OL
  AG1 & AG2 --- REPO
  UI --> GW
  GW --> CORE
  MCP --> CORE
  HE --> CORE
  CORE --> DB
```

- 容器對外只開一個 HTTP 埠（預設 `7300`），提供 Web UI、`/api/v1`、`/mcp`、`/ws`。
- Ollama 由容器經 `host.docker.internal:11434` 存取；可在設定中改為任意 URL。
- 單一 Docker Compose 檔＋主機上安裝一個 `pactui` 執行檔（含 Host Runner 與 `pactui acp`）。

## 2a. 執行環境（D-0010）

agent、工具、終端機、檔案操作都發生在某個**執行環境**中。Harness Engine 只對「環境」下指令，不管環境實際在哪。

| 類型 | 驅動者 | 連線 | MVP |
|------|--------|------|-----|
| `local` | Host Runner | 本機 | ✓ |
| `ssh` | Host Runner（代理） | Host Runner 以主機的 SSH 設定（`~/.ssh/config`、ssh-agent）連到遠端；agent 子程序以 `ssh -T host -- <cmd>` 啟動，ACP stdio 直接走 SSH 通道；檔案操作走 SFTP | ✓（A-9） |
| `runner` | 遠端 Runner | 遠端 `pactui runner` 經使用者提供的通道（Tailscale、Cloudflare Tunnel 等）以 WSS 連回 PactUI | 協定定義；實作在 MVP 後 |

```mermaid
flowchart LR
  HE["Harness Engine（容器）"] -- Runner Protocol / WS --> HR["Host Runner（主機）"]
  HR --> L["local 環境"]
  HR -- SSH / SFTP --> S["ssh 環境<br/>遠端伺服器"]
  RR["遠端 Runner<br/>Colab / VM"] -- Runner Protocol / WSS 經通道 --> HE
  RR --> R["runner 環境"]
```

規則：

- 每個 Project workspace 綁定 `{environmentId, rootPath}`；harness 的角色可指定不同環境（例如 `dev` 在 local、`trainer` 在 Colab GPU）。
- SSH 金鑰與密碼永遠留在使用者主機，不進容器、不進資料庫；PactUI 只存 SSH host alias。
- 外部 agent 要在 `ssh`／`runner` 環境執行，該環境必須已安裝並登入該 agent CLI；PactUI 會在環境檢查時回報缺少的指令。
- Ollama 也可以位於任一環境：`ssh` 環境由 Host Runner 建立連接埠轉送，Harness Engine 經 Host Runner 存取。

## 3. 主要流程

### 3.1 PM 建立任務並由 Worker 執行

1. PM 在 Web UI 建立 Task → API 寫入 `task.created` 事件。
2. PM 指派給 Worker → `task.assigned`。
3. Harness Engine 依 Worker 綁定的 harness 建立 Run → `run.started`。
4. 若 agent 來源為 ACP agent：Harness Engine 要求 Host Runner 啟動 agent 子程序，以 ACP `session/new` 建立 session，並在 `mcpServers` 中注入 PactUI MCP Server（附 Run 範圍的 token）。
5. 若 agent 來源為 Ollama：Harness Engine 在容器內跑自建迴圈，直接呼叫 Ollama `/api/chat`；工具呼叫中涉及檔案與終端機的部分交給 Host Runner 執行。
6. Agent 透過 MCP 讀記憶、更新任務；Harness 把 ACP `session/update` 轉成事件寫入 Core。
7. 需要人決定時 → `decision.requested`，PM 看板出現「待決」卡；回答後 `decision.resolved`，Run 繼續。
8. 完成 → `run.completed`、`task.status_changed(done)`；Web UI 經 WebSocket 即時更新。

### 3.2 開發者從編輯器接手

1. 編輯器設定 agent 指令為 `pactui acp --project <projectId>`。
2. `pactui acp` 以 stdio 與編輯器講 ACP（PactUI 扮演 agent），以 WebSocket 轉給 API Gateway。
3. 開發者選擇 harness 與 agent 來源（ACP `session/new` 的 config options）；PactUI 在背後由 Host Runner 啟動真正的 agent，並把雙向訊息經 harness 轉送。
4. 對話、工具呼叫、檔案變更都成為 Project 的事件；PM 看板同步看到。

## 4. 部署模式（D-0011）

同一個伺服器映像，以 `PACTUI_PROFILE` 選擇設定檔：

| 設定 | `solo` | `team` | `hosted`（MVP 只預留） |
|------|--------|--------|------------------------|
| 綁定位址 | `127.0.0.1:7300` | `0.0.0.0:7300`＋TLS（自帶憑證或反向代理） | 由 Ingress 提供 |
| 儲存 | SQLite＋volume | SQLite 或 PostgreSQL；volume 或 S3 | PostgreSQL＋S3 |
| 驗證 | 本機帳號 | 本機帳號＋OIDC／LDAP（選用） | OIDC |
| Org | 自動建立一個預設 Org | 一個 Org | 多個 Org |
| 部署工具 | Docker Compose | Docker Compose | Helm chart |

```mermaid
flowchart TB
  subgraph Solo["solo：單人本機"]
    S1["PactUI 容器"] --- R1["Host Runner（同一台）"]
  end
  subgraph Team["team：公司主機＋內網"]
    S2["PactUI 容器（公司主機）"]
    R2["員工 A 電腦 Runner"] -->|WSS| S2
    R3["員工 B 電腦 Runner"] -->|WSS| S2
    R3 -.SSH.-> C1["公司雲端機器（ssh 環境）"]
    R4["公司雲端機器遠端 Runner"] -->|WSS| S2
  end
  subgraph Hosted["hosted：本公司託管（參考）"]
    S3["PactUI 叢集（多 Org）"]
    R5["客戶電腦 Runner"] -->|WSS| S3
  end
```

規則：

- 伺服器本身不執行 agent 或指令（harness 沙盒除外）；所有執行都在 Runner。
- Runner 與 `pactui acp` 一律主動往外連；連到非 `localhost` 時強制 TLS。
- `team` 模式下，專案在員工自己電腦時由該電腦的 Runner 處理；在公司雲端時用 `ssh` 環境或遠端 Runner。
- Web UI 以 PWA 提供，行動裝置經同一網址（內網或 VPN）存取。

## 5. 不在 MVP 的部署形態

- `hosted` 模式的多租戶實作與水平擴展（介面在 MVP 預留）。
- Agent 在容器內執行（D-0009 未採用的方案）。
- 遠端 Runner（Colab 等）的實作（協定在 MVP 定義，A-9）。
- PostgreSQL 為 P1（`team` 模式可選）；MVP 預設 SQLite。
