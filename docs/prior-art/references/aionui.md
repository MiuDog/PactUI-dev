# AionUi

> 類型：線上參考 · 來源：[github.com/iOfficeAI/AionUi](https://github.com/iOfficeAI/AionUi) · 分析日期：2026-12-07（依 README）

## 它是什麼

開源的「24/7 Cowork」桌面與網頁 app，讓 agent 在使用者自己的電腦上讀檔、寫程式、瀏覽網頁與自動化工作。

- 內建 agent 引擎（aionrs），裝好即可用；也能接 Claude Code、Codex、Gemini CLI、Goose、OpenCode、Copilot、Cursor Agent 等 20 多種 CLI agent。模型支援 30 多個平台與本地模型。
- 21 個內建助理、三層技能（內建、自訂、擴充），內建 PPT／Word／Excel 工作流與 10 多種格式預覽。
- 排程任務（cron、間隔、一次性），可接續既有對話。
- 遠端：Telegram、Lark、釘釘、微信。
- **Team Mode**：Leader agent 拆解工作，經內建的 Team MCP Server 委派給 Teammate agent；Teammate 共用非同步信箱、任務板與共享資料夾，各自有權限確認，可在執行中增減成員。外部 agent 在 Team Mode 經 ACP 接入。
- MCP 統一管理，依各 agent 能力注入或同步。
- 部署：macOS／Windows／Linux 桌面、Homebrew，以及可獨立跑的 WebUI（HTTP server，可區網或伺服器部署）；repo 有 Dockerfile 但 README 未說明 Docker 流程。
- 技術：Electron 前端（AionUi）＋本機後端（AionCore），TypeScript、Bun。
- 資料：全部存在本機 SQLite，每個對話有自己的上下文。
- 授權：Apache-2.0。規模：約 34k stars、6,000 多 commits。

## 和 PactUI 的異同

| 面向 | AionUi | PactUI 構想 |
|------|--------|-------------|
| 定位 | 個人的全能 Cowork app | 共享工作狀態與記憶的中介層 |
| 介面 | 自家 Electron／WebUI，加上聊天軟體 | 可插拔；開發者用自己的編輯器經 ACP 接入 |
| 狀態與記憶 | 以「對話」為單位的上下文，存 SQLite | 跨介面、跨 agent 的工作狀態＋記憶池 |
| 多 agent | Team Mode：Leader＋Teammates，信箱＋任務板 | 多角色 harness（PM／開發／審查） |
| Harness | 助理與技能可自訂，但協作流程固定為 Leader 模式 | harness 是可替換、可版本化的元件 |
| Scope | 對話、團隊 | Team／Project 兩層，含沉澱 |
| 對外協定 | 消費 ACP 與 MCP（作為 client） | 同時**提供** ACP agent 端與 MCP server |

## 要帶走的

- **Team Mode 的協作原語**：Leader 拆解、任務板、非同步信箱、經 MCP server 委派。這幾乎就是 PactUI「多角色協作 harness」的雛形，而且證明了以 MCP 作為 agent 之間協作通道可行。
- **MCP 統一管理並依 agent 能力注入**：PactUI 的 harness ↔ agent 邊界要做同一件事。
- 排程任務與「接續對話」：PactUI 目前範圍沒有排程，可考慮列入後續版本。
- WebUI 的無頭 HTTP 模式：和 D-0002 的 Docker 自架形態相近。

## 要避開或差異

- AionUi 的協作狀態（任務板、信箱）綁在 AionUi 自己的 UI 裡，開發者無法從 Zed 看到同一塊板。PactUI 要把這塊做成任何介面都能讀寫的共享狀態。
- 範圍很廣（Office 輸出、聊天軟體、30 多個模型平台）。PactUI 不做模型與 agent 本體，應避免被拉進這些功能。

## 想跟 chiayu 討論的落差

1. 你想像的「多角色協作」，跟 Team Mode 的 Leader＋Teammates 模式一樣嗎？還是 PM agent、開發 agent、審查 agent 要有固定職責與審核關卡？
2. 排程任務（定時喚醒 agent）要不要列入 PactUI 範圍？
3. 你參考它，是想讓 PactUI 也能當「非開發」的 Cowork 工具（文件、簡報），還是專注在軟體開發？
