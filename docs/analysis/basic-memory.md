# Basic Memory：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（v0.20 前後，2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Basic Memory

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Basic Machines 的本機優先知識庫：知識存成 Markdown 檔，人和 AI 讀寫同一批檔案，經 MCP 接各家 client | [README][readme] |
| 授權與費用 | AGPL-3.0，本機版免費；雲端 Cloud 每月 19 美元（2 人）、Pro 每月 99 美元（10 人）、Business 每月 249 美元（25 人），7 天試用 | [README][readme] |
| 執行環境 | Python，經 `uv tool install basic-memory`；本機索引用 SQLite，也可用 Postgres（向量可放 Milvus） | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 知識庫

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| BM1 | Markdown 檔案 | 每則筆記是有 frontmatter 的 Markdown；`## Observations` 用 `[分類] 內容` 記事實，`## Relations` 用 `relates_to [[筆記]]` 連結 | 格式固定為這套語意寫法 | 免費 | [README][readme] | P1、P9 | |
| BM2 | 知識圖 | 從 observations 與 wikilinks 建圖；`bm_context` 沿關聯取上下文 | — | 免費 | [README][readme] | P1 | |
| BM3 | 搜尋 | 全文＋向量混合排序（FastEmbed）；可選 cross-encoder 重排；結果附命中段落 | — | 免費，重排可接 LiteLLM | [README][readme] | — | |
| BM4 | Schema | 推斷、驗證、比對知識庫結構（`bm_schema_infer`／`validate`／`diff`） | — | 免費 | [README][readme] | P7 | |
| BM5 | 雙向同步 | 人在 Obsidian 改、AI 經 MCP 改，同步保持一致 | 本機跨裝置同步要自己用 Git、Syncthing 等 | 免費 | [README][readme] | P2 | |

### 2.2 接入方式

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| BM6 | MCP 工具 | 內容（write、read、edit、move、delete）、搜尋（search、list、find）、知識圖（context）、專案、schema、手冊；每個工具標 read-only、destructive、idempotent 等提示 | 刪除專案的工具要伺服器端開啟才有 | 免費 | [README][readme] | P10 | |
| BM7 | 唯讀模式 | `BASIC_MEMORY_READ_ONLY=true` 只留唯讀工具；多個 client 共用一個知識庫時可只讓一個寫入 | 唯讀只限工具；索引器仍會寫 frontmatter，要再關 `INDEX_CHANGES` | 免費 | [README][readme] | P6 | |
| BM8 | 支援的 client | Claude Desktop、Claude Code、Codex、Antigravity、Cursor、VS Code、ChatGPT（Custom GPT）、Obsidian，及其他 MCP client | ChatGPT 只有雲端的 search／fetch | 免費 | [README][readme] | P2 | |
| BM9 | 官方套件 | Claude Code plugin（session 開始簡報、壓縮前存檔、`/remember`、`/share`）；通用 `SKILL.md`；Hermes、OpenClaw plugin；Pydantic AI 整合 | plugin 要先接好 MCP 才能用 | 免費 | [README][readme] | T3 | |

### 2.3 雲端與團隊

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| BM10 | 雲端 | 網頁、手機、桌面同一份知識；快照與還原；可匯出 Markdown；個別專案可設走雲端 | 不能離線隔離 | 每月 19 美元起 | [README][readme] | P1 | |
| BM11 | Teams | 共用雲端工作區；即時共同編輯；人和 agent 之間交接工作；Pro 有邀請制專案與範圍 API key，Business 有稽核紀錄 | 雲端方案 | 每月 99／249 美元 | [README][readme] | P5、P9 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **範圍**：知識與筆記；文件沒有任務、分工或核准流程（Teams 提到「交接」，沒寫機制）。
- **資料位置**：本機是純 Markdown＋SQLite 索引；雲端放在 Tigris S3 與 Neon Postgres。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README。

[readme]: https://github.com/basicmachines-co/basic-memory/blob/main/README.md
