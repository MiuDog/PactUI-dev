# Mem0 與 OpenMemory：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Mem0 README 與 OpenMemory 文件（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Mem0

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Mem0（mem-zero）：給 AI 助理與 agent 的記憶層，分使用者、session、agent 三層。OpenMemory：以 Mem0 為底的 MCP 記憶服務，讓不同工具共用一份記憶 | [README][readme]、[OpenMemory][om] |
| 授權與費用 | 開源部分 Apache-2.0；另有代管的 Mem0 Platform（價格本次未查） | [README][readme] |
| 三種用法 | 函式庫（`pip install mem0ai`／npm）、自架伺服器（`docker compose up`，有 Dashboard 與 API key）、雲端平台（app.mem0.ai，「進階功能全包含」） | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Mem0 記憶引擎

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| M01 | 多層記憶 | 使用者、session、agent 三層狀態 | — | 函式庫免費 | [README][readme] | P1、P4 | |
| M02 | 新演算法（2026-04） | 單次 LLM 呼叫萃取、只新增不覆寫；agent 產生的事實與使用者事實同權重；實體連結；語意＋BM25＋實體三路檢索融合；時間感知檢索 | README 註明公布的分數是代管平台的成績，含專有部分 | 函式庫免費，模型費自付 | [README][readme] | P9 | |
| M03 | 基準分數 | LoCoMo 92.5、LongMemEval 94.4、BEAM（1M）64.1；評測框架開源 | 同上 | — | [README][readme] | — | |
| M04 | agent 自行註冊 | `mem0 init --agent` 讓 agent 自己取得 API key，不需要 email；人之後可以認領帳號 | 雲端平台 | 平台方案 | [README][readme] | — | |
| M05 | 框架整合 | LangGraph、CrewAI 等整合範例；`npx skills add` 裝整合用的 skills | — | 免費 | [README][readme] | T3 | |

### 2.2 OpenMemory

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| M06 | 本機 MCP 服務 | 在本機跑、不同步雲端；需要 Docker 與 OpenAI API key | 刪除容器就刪掉記憶庫 | 免費＋OpenAI 費用 | [OpenMemory][om] | P1、T9 | |
| M07 | 代管版 | 到 app.openmemory.dev 取得 key，一行指令安裝到 client，不需要 Docker | 文件沒寫資料存放位置與價格 | 本次未查 | [OpenMemory][om] | P1 | |
| M08 | 支援的 client | Cursor、Claude Desktop、Windsurf、Cline，以及其他支援 MCP 的 client | — | — | [OpenMemory][om] | P2、P10 | |
| M09 | MCP 工具 | `add_memories`、`search_memory`、`list_memories`、`delete_all_memories` | 只有記憶的增查刪；沒有任務或核准 | — | [OpenMemory][om] | P10 | |
| M10 | Dashboard | 新增、瀏覽、刪除記憶，控制各 client 能否存取記憶 | 文件沒有描述更細的權限模型 | — | [OpenMemory][om] | P6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **範圍**：只做記憶層；文件沒有任務、分工或核准。
- **共享**：OpenMemory 讓多個 MCP client 共用一份記憶；Mem0 本身以 user／session／agent 區分。
- **資料位置**：本機版在自己機器；代管版文件沒寫。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 OpenMemory 文件。

[readme]: https://github.com/mem0ai/mem0/blob/main/README.md
[om]: https://docs.mem0.ai/openmemory
