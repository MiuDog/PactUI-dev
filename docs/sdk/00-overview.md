# PactUI SDK Reference

> 版本：v0.1（對應規劃書 v0.1） · 日期：2026-12-07 · 狀態：草案，實作前的契約來源

本 reference 依**系統**劃分，列出 PactUI 對外暴露的每一個邊界：誰呼叫、經什麼傳輸、確切簽章、產生哪些事件、會回哪些錯誤，以及伺服器端的**實作要點**。目標是一份文件就能看清楚所有暴露邊界，並能直接拿來實作與寫測試。

- 「做什麼、怎麼驗收」看 [規劃書](../spec/README.md)。
- 「確切長什麼樣、怎麼實作」看本 reference。
- 兩者衝突時以本 reference 為準，並回頭修正規劃書。

## 1. 邊界總覽

PactUI 一共暴露 **6 種邊界**（外加伺服器內部的 Server SPI）；PactUI API 再依系統分成 10 組（第 10 組為預留）。

```mermaid
flowchart TB
  subgraph Clients["呼叫者"]
    UI["Web UI / PWA"]
    CLI["CLI / 腳本 / 研究者"]
    ED["編輯器"]
    AG["外部 agent"]
    HN["Harness 程式"]
    RN["Runner"]
    PL["UI 外掛 / Theme"]
  end
  subgraph Boundaries["暴露邊界"]
    B1["① PactUI API<br/>REST + WebSocket"]
    B2["② ACP Gateway"]
    B3["③ MCP Server"]
    B4["④ Harness API"]
    B5["⑤ Runner Protocol"]
    B6["⑥ UI Extension API"]
  end
  UI & CLI --> B1
  ED --> B2
  AG --> B3
  HN --> B4
  RN --> B5
  PL --> B6
  B6 -.Host Bridge.-> B1
```

| # | 邊界 | 呼叫者 | 傳輸 | 驗證 | 套件 | 文件 |
|---|------|--------|------|------|------|------|
| ① | PactUI API | Web UI、CLI、SDK 使用者 | HTTPS REST＋WebSocket | Session／個人 token | `@pactui/sdk` | 下表 1–9 |
| ② | ACP Gateway | 編輯器 | ACP v1 over stdio → WSS | 個人 token | `pactui acp`（CLI） | [acp.md](acp.md) |
| ③ | MCP Server | 外部 agent、Ollama 迴圈、外部 session | MCP Streamable HTTP | Run token、外部 session token | —（標準 MCP） | [mcp.md](mcp.md) |
| ④ | Harness API | Harness 程式 | 程序內（沙盒） | 由 manifest 權限決定 | `@pactui/harness` | [harness.md](harness.md) |
| ⑤ | Runner Protocol | Host Runner、遠端 Runner、環境外掛 | WSS（JSON 訊息） | Runner token | `@pactui/runner` | [runner.md](runner.md) |
| ⑥ | UI Extension API | Theme、介面套件 | 靜態資源＋iframe postMessage | Org 核准 | `@pactui/ui` | [ui.md](ui.md)、[docs/ui/](../ui/README.md) |
| — | Server SPI | 伺服器擴充（驗證、儲存） | 程序內介面 | — | `@pactui/server-spi` | [server-spi.md](server-spi.md) |

### PactUI API 依系統劃分

| # | 系統 | 管什麼 | `@pactui/sdk` 命名空間 | 文件 |
|---|------|--------|------------------------|------|
| 1 | 身分與驗證 | 登入、token、Org 成員、驗證提供者 | `client.auth`、`client.orgs` | [auth.md](auth.md) |
| 2 | Scope | Team、Project、工作區、繼承 | `client.teams`、`client.projects` | [scope.md](scope.md) |
| 3 | 工作狀態 | Task、訊息、待決、產出物 | `client.tasks`、`client.messages`、`client.decisions`、`client.artifacts` | [work.md](work.md) |
| 4 | Worker 與執行 | Worker、Run、Session、transcript | `client.workers`、`client.runs` | [execution.md](execution.md) |
| 5 | 記憶與沉澱 | 記憶池、沉澱、Team 資產 | `client.memory`、`client.promotions`、`client.assets` | [memory.md](memory.md) |
| 6 | 執行資源 | Agent 來源、Harness 套件、Runner、執行環境 | `client.agentSources`、`client.harnesses`、`client.runners`、`client.environments` | [resources.md](resources.md) |
| 7 | 事件與即時 | 事件查詢、即時訂閱、匯出 | `client.events`、`client.realtime` | [events.md](events.md) |
| 8 | 外觀 | 版面、Theme、介面套件的註冊與選用 | `client.themes`、`client.plugins` | [ui.md](ui.md)；設計規範見 [docs/ui/design-guidelines.md](../ui/design-guidelines.md) |
| 9 | 多人協作與共享狀態 | 在線狀態、共同編輯、租約、共享集合與動作 | `client.presence`、`client.collab`、`client.leases`、`client.collections`、`client.records`、`client.actions` | [collaboration.md](collaboration.md) |
| 10 | 自動化與資料（預留） | 觸發器、連接器、通知、預算、資料集 | `client.triggers`、`client.connectors`、`client.notifications`、`client.budgets`、`client.datasets` | [automation.md](automation.md) |

共用型別（ID、Actor、ContentBlock、事件信封、分頁、錯誤）見 [types.md](types.md)。

## 2. 套件

| 套件 | 環境 | 用途 |
|------|------|------|
| `@pactui/sdk` | 瀏覽器、Node.js、Bun、Deno | PactUI API client；Web UI 本身也用它 |
| `@pactui/harness` | Harness 沙盒 | 撰寫 harness 的型別與輔助函式 |
| `@pactui/runner` | Node.js | Runner Protocol 實作；撰寫執行環境外掛 |
| `@pactui/ui` | 瀏覽器 | Theme token 型別、UI 外掛的 contribution 與 Host Bridge |
| `@pactui/server-spi` | 伺服器 | 驗證提供者、儲存後端的介面 |
| `pactui`（執行檔） | 主機 | `pactui runner`、`pactui acp`、`pactui export` 等 CLI |

Python SDK（`pactui`）在研究者 SDK 階段提供，介面與 `@pactui/sdk` 一一對應。

## 3. 通則（所有 `@pactui/sdk` 方法適用）

### 3.1 建立 client

```ts
import { PactClient } from "@pactui/sdk";

const client = new PactClient({
  baseUrl: "http://localhost:7300",      // team 模式為 https://pactui.company.local
  token: process.env.PACTUI_TOKEN,        // 個人 token 或 session token
  fetch?: typeof fetch,                   // 可注入（測試、Node 舊版）
  retry?: { max: 3, baseMs: 200 },        // 只重試 429、503 與網路錯誤；不重試非冪等請求，除非帶 idempotencyKey
});
```

### 3.2 慣例

| 項目 | 規則 |
|------|------|
| 方法命名 | `create`、`get`、`list`、`update`、動詞（`archive`、`transition`…）；全部回傳 `Promise` |
| 修改型方法 | 可傳 `{ ifVersion }`（對應 `If-Match`）與 `{ idempotencyKey }` |
| 列表 | `list()` 回傳 `Page<T>`；`listAll()` 回傳 `AsyncIterable<T>` 自動翻頁 |
| 錯誤 | 一律丟出 `PactError`（見 [types.md](types.md#5-錯誤)），以 `err.code` 判斷 |
| 時間 | `string`（ISO 8601 UTC）；SDK 不自動轉 `Date` |
| 取消 | 每個方法可傳 `{ signal: AbortSignal }` |

### 3.3 每份系統文件的格式

每個系統文件依序包含：

1. **邊界**：呼叫者、權限、所屬 scope。
2. **型別**：該系統的資料型別。
3. **方法**：簽章 → 對應 REST → 產生事件 → 錯誤。
4. **實作要點**：伺服器端的模組歸屬、不變式、交易邊界、常見陷阱、必測項目。

## 4. 伺服器模組對照

| 伺服器模組 | 負責的系統 | 擁有的事件前綴 |
|------------|------------|----------------|
| `identity` | 1 | `org.*`、`user.*`、`token.*` |
| `scope` | 2 | `team.*`、`project.*` |
| `work` | 3 | `task.*`、`message.*`、`decision.*`、`artifact.*` |
| `execution` | 4 | `worker.*`、`run.*`、`session.*`、`tool_call.*`、`plan.*`、`thought.*` |
| `memory` | 5 | `memory.*`、`promotion.*`、`asset.*` |
| `resources` | 6 | `agent_source.*`、`harness.*`、`runner.*`、`environment.*` |
| `eventstore` | 7 | —（提供儲存、投影、訂閱） |
| `appearance` | 8 | `theme.*`、`plugin.*` |
| `collab` | 9 | `lease.*`（在線狀態不寫事件） |
| `gateway-acp`、`gateway-mcp` | ②③ | 不擁有事件，只呼叫上列模組 |
| `harness-engine` | ④ | `x.<harnessId>.*`（harness 自訂事件） |
| `runner-hub` | ⑤ | 透過 `resources` 寫入 `runner.*` |

**規則**：模組之間只透過各自的應用服務介面呼叫，不直接讀寫彼此的投影表；閘道（②③）與第一方 Web UI 都只能呼叫應用服務，不得繞過權限檢查。
