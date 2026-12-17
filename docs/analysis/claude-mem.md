# claude-mem：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 claude-mem

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | thedotmack 的 coding agent 記憶外掛：旁邊跑第二個 agent 記筆記，下一個 session 開始時注入精簡索引 | [README][readme] |
| 授權與費用 | Apache-2.0，本機免費；Cloud Sync 有 30 天試用；代管記憶 CMEM Pro | [README][readme] |
| 執行環境 | Node.js 20.19+ 或 22.12+；`npx claude-mem install`；本機 worker 由 Bun 管理；資料在 `~/.claude-mem` | [README][readme] |
| 支援的 agent | Claude Code（plugin 市集）、Codex、Cursor、OpenCode、T3 Code、Antigravity CLI、Oh My Pi、Pi、DeepSeek Harness、Grok Bot、OpenClaw gateway | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 記憶

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CM1 | 自動擷取 | hook 把每個工具呼叫交給本機 worker；observer agent 轉成簡短 observation，session 結束寫摘要 | 從第二個 session 開始注入；observer 用模型，要設定提供者 | 免費＋observer 模型費 | [README][readme] | P1 | |
| CM2 | 分層注入 | 新 session 拿到精簡索引，需要時才取全文；可設定注入內容 | — | 免費 | [README][readme] | — | |
| CM3 | 三步搜尋 | MCP 工具 `search`（索引，每筆約 50–100 token）→ `timeline` → `get_observations`（每筆約 500–1,000 token）；另有程式導覽與 `save_memory` | — | 免費 | [README][readme] | P10 | |
| CM4 | 隱私 | 標記的私密區塊在儲存、搜尋、同步前移除 | 匿名使用統計預設開啟，可關 | 免費 | [README][readme] | — | |
| CM5 | 引用 | 每個 observation 有 ID，可經 worker API 引用或在網頁開啟 | — | 免費 | [README][readme] | P9 | |
| CM6 | 儲存 | SQLite（`~/.claude-mem/claude-mem.db`）存 session、observation、摘要與語意、關鍵字索引 | — | 免費 | [README][readme] | P9 | |

### 2.2 My Work 介面

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CM7 | My Work 頁 | 本機網頁顯示等你處理的請求數；Focus areas 依目標分組；Requests 分 Needs you／Working／Idle／Shipped，可依 agent 看 | 綁本機 worker | 免費 | [README][readme] | P2、P6 | |
| CM8 | Review Stack | 一張張看 agent 存的卡片，標已看、存、留後續或略過 | — | 免費 | [README][readme] | P6 | |
| CM9 | My Rules | 從使用方式建議規則，逐條核准或拒絕；核准的寫進 `MY-RULES.md`，可載入 Claude Code | — | 免費 | [README][readme] | P6、P4 | |
| CM10 | TeamBrain | 選用的團隊工作區：共用工作清單、成員歸屬、連結發現；每人自選分享哪些資料夾 | 需要雲端 | 本次未查價格 | [README][readme] | P5 | |
| CM11 | Grok Bot 推送 | 決策、bugfix、安全警示等 observation 寫成日期行加到 bot 的 `memory/log/` | 選用 | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **範圍**：記憶擷取與注入，加上一個看請求狀態與核准規則的本機頁面。
- **資料位置**：本機 SQLite；雲端同步選用。
- **人的介入**：Requests 的 Needs you、Review Stack、規則核准。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README。

[readme]: https://github.com/thedotmack/claude-mem/blob/main/README.md
