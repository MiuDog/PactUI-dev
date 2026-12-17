# Memorix：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（v2.0.2，2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Memorix

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | AVIDS2 的本機優先、有時間軸的專案記憶層；一個記憶池經 MCP、常駐 hook、CLI、SDK 給多個 coding agent 共用 | [README][readme] |
| 授權與費用 | Apache-2.0，免費；多裝置同步是選用功能，存到自己的 GitHub、檔案系統、S3 或 Postgres | [README][readme] |
| 執行環境 | Node.js；`memorix setup --agent <名稱>` 一個指令接一個 agent；可選常駐 HTTP 服務（`:3211/mcp`）與 Docker | [README][readme] |
| 支援的 agent | Claude Code、Codex、CodeBuddy Code、Cursor、Windsurf、Copilot、Gemini CLI、OpenCode、Grok Build、OpenClaw、Hermes Agent、Oh-my-Pi、Pi、Kiro、Antigravity、Trae 等 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 記憶

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MX1 | 共用記憶池 | 同一份專案記憶給所有已接的 agent 讀寫；記憶放在 git 專案底下 | 以專案為單位；只有明確標成 `user + portable` 的長期記憶會跨專案 | 免費 | [README][readme] | P1、T9 | |
| MX2 | 時間有效性 | 每筆記憶有 `validFrom`／`validUntil`／`supersededBy`，舊決策被取代後不再當成現況 | — | 免費 | [README][readme] | P9 | |
| MX3 | 長期記憶審核 | episodic、semantic、procedural 三類長期記憶附來源證據；hook 與 git 抓到的內容先是待審候選，經 `promote`／`approve`／`archive`／`supersede` 才成為長期記憶 | 審核在 CLI 進行 | 免費 | [README][readme] | P6 | |
| MX4 | 程式與 git 記憶 | 本機程式快照、TypeScript／JS 符號圖、檔案和記憶的新舊檢查；從 commit 萃取工程事實 | 符號圖只列 TypeScript／JS | 免費 | [README][readme] | P9 | |
| MX5 | 推理與知識頁 | 設計理由、取捨、經審核的主張、Markdown 頁與專案工作流程 | — | 免費 | [README][readme] | P4 | |
| MX6 | Markdown 投影 | 把 SQLite 記憶輸出成可稽核的 Markdown＋`[[wikilinks]]` 樹（`memory project-md`） | 投影是唯讀檢視，正本在 SQLite | 免費 | [README][readme] | P9 | |
| MX7 | 儲存 | SQLite 是唯一正本（ACID outbox）；Orama、FTS5、LanceDB 等索引可重建 | — | 免費 | [README][readme] | P9 | |
| MX8 | Sleep-time 反思 | 常駐服務在背景整理記憶 | 需要開常駐服務 | 模型費用依設定 | [README][readme] | — | |
| MX9 | 多媒體（選用） | 匯入的檔案雜湊後存在 worktree 外，預設上限 100 MiB；圖像分析上限 20 MiB | 選用 | 免費 | [README][readme] | — | |

### 2.2 接入方式

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MX10 | MCP 工具組 | `micro` 模式 8 個工具（`serve` 預設）；`lite` 模式 21 個工具（`setup` 預設）；另有 `team` 等模式 | — | 免費 | [README][readme] | P10 | |
| MX11 | 各 agent 的安裝 | Codex 裝成使用者層級的 plugin（MCP＋skills＋hooks）；Cursor、Windsurf、Kiro、Trae 寫入各自的 MCP、rules、hooks 設定；OpenClaw、Oh-my-Pi 裝成各自的擴充包 | 解除安裝時只回報 MCP 設定項，不自動改第三方設定檔 | 免費 | [README][readme] | P2、T3 | |
| MX12 | 常駐服務 | `memorix background start`：共用 HTTP MCP 端點、網頁 Dashboard、本機 Named Pipe／UDS 的 hook IPC | 綁 localhost | 免費 | [README][readme] | P10 | |
| MX13 | Workbench 與 Dashboard | 終端機 TUI 與本機網頁 Dashboard 檢視、維護記憶，維護動作先預覽 | — | 免費 | [README][readme] | P2 | |
| MX14 | SDK | 有型別的 `createMemoryClient()` | — | 免費 | [README][readme] | T9 | |
| MX15 | 多裝置同步 | 經 GitHub JSONL、檔案系統、S3 或 Postgres 轉送過濾後的事件；不上傳原始 SQLite | 選用；預設以專案為範圍 | 自備儲存 | [README][readme] | P1 | |

### 2.3 多 agent 協作

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MX16 | 編排 | `memorix orchestrate --goal "..."`：多 worker 任務規劃、每個 worker 一個隔離 worktree、交接、審查關卡 | README 只列指令，沒有寫流程細節 | 免費 | [README][readme] | P5、P7 | |
| MX17 | 團隊鎖 | `memorix team`、`memorix lock`：任務鎖、檔案鎖、inbox 訊息、驗證關卡 | 同上 | 免費 | [README][readme] | P5 | |
| MX18 | 內建 agent `memcode` | 從 Pi 衍生的終端機 coding agent，用同一個記憶池 | — | 自備模型 | [README][readme] | P3 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.1 節的出入**：02（2026-12-16）寫 Memorix「沒有任務、分工與核准」。v2.0.2 的 README 列了編排、任務鎖、檔案鎖、inbox 與審查關卡（MX16、MX17），長期記憶也有審核流程（MX3）。README 沒有寫這些功能的介面與流程細節。
- **資料位置**：正本是本機 SQLite；同步只轉送事件。
- **人的介入**：長期記憶的升級與審核、編排的審查關卡；都在 CLI 或 TUI。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README（v2.0.2）。

[readme]: https://github.com/AVIDS2/memorix/blob/main/README.md
