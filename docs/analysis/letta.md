# Letta：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 letta 與 letta-code 兩個 repo 的 README、Shared memory 文件（2026-12-16 存檔）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Letta

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Letta（前身 MemGPT）：有狀態、有記憶的 agent。現在的程式在 `letta-code`（agent harness、終端機介面、App Server、訊息頻道）；原 `letta` repo 的 V1 API server 已退役，放在 archive 分支 | [letta README][readme-old]、[letta-code README][readme] |
| 授權與費用 | Apache-2.0；可本機執行或用 Letta Cloud（預設）；模型可自帶 key | [letta-code README][readme]、[LICENSE][license] |
| 介面 | 本機 CLI、chat.letta.com（含手機）、Slack、Telegram、Discord、自訂頻道、TypeScript Agent SDK | [letta-code README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 記憶與學習

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| LT1 | 自我改寫上下文 | agent 以程式改寫自己的上下文，包括 system prompt（經記憶區塊）；背景「dreaming」整理，也可手動 `/dream`、`/reflect` | Windows 原生版預設不自動 dreaming | 自備模型 | [letta-code README][readme] | P4 | |
| LT2 | MemFS | 所有上下文（含記憶區塊）用 git 追蹤，可同步到自訂 GitHub repo | — | 免費 | [letta-code README][readme] | P1、P9 | |
| LT3 | 訊息搜尋 | `/search` 跨所有訊息與 agent；agent 能搜自己或其他 agent 的對話 | — | 免費 | [letta-code README][readme] | P1 | |
| LT4 | 共享記憶區塊（V1 API） | 一個記憶區塊掛給多個 agent，一方更新其他立即看到；可設唯讀；`memory_insert` 只追加、`memory_rethink` 後寫贏 | 文件標為 legacy v1 API，說記憶區塊可能淘汰、不再建議新開發使用，改推「共享記憶庫」與 MemFS | 免費 | [Shared memory][shared] | P1、T9 | |

### 2.2 執行與協作

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| LT5 | Subagents | 內建 general-purpose、forked、recall 子 agent 在背景跑；任一 agent 可把其他 agent 當子 agent 呼叫 | — | 自備模型 | [letta-code README][readme] | P5 | |
| LT6 | Skills | 全域、專案（`.agents/skills`）、agent 層級（存在 MemFS）三種 skills；可從 GitHub、ClawHub、Hermes Skills Hub 安裝 | — | 免費 | [letta-code README][readme] | T3、T5 | |
| LT7 | Hooks 與權限 | 在執行關鍵點跑自訂腳本；權限模式可設定自動核准或自動拒絕的動作 | — | 免費 | [letta-code README][readme] | P6 | |
| LT8 | 排程 | heartbeat 與 cron，agent 能自己管理排程 | — | 免費 | [letta-code README][readme] | — | |
| LT9 | 遠端電腦 | 同一個 agent 在多台機器上工作；`letta server --computer-name` 接機器，可指定訊息走哪台 | 要登入 Letta | Letta Cloud | [letta-code README][readme] | P2 | |
| LT10 | Secrets | 秘密以環境變數提供、跨機器可用，值在上下文中遮蔽 | 要登入 Letta | Letta Cloud | [letta-code README][readme] | — | |
| LT11 | 多頻道 | 同一個 agent 可從 Slack、Telegram、瀏覽器、手機對話 | — | 免費 | [letta-code README][readme] | P2 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **主體**：以單一 agent 的長期身分與記憶為中心；多 agent 經子 agent 呼叫與訊息搜尋互通。
- **變動**：V1 API 與 AgentFile（`.af`）匯入匯出已移除；共享記憶區塊文件標為可能淘汰。02 第 2.7 節引用的是 V1 文件。
- **資料位置**：預設 Letta Cloud；可選本機後端。

## 修訂紀錄

- 2026-12-17 第 1 版：讀兩個 README 與 Shared memory 文件。

[readme]: https://github.com/letta-ai/letta-code/blob/main/README.md
[readme-old]: https://github.com/letta-ai/letta/blob/main/README.md
[license]: https://github.com/letta-ai/letta-code/blob/main/LICENSE
[shared]: https://docs.letta.com/guides/agents/multi-agent-shared-memory
