# Codex：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 OpenAI 的 Codex 文件（Plugins、Hooks，以及 llms-full 的權限、AGENTS.md、Subagents 段落；2026-12-13 至 16 存檔）與 Plan mode 的第三方整理（2026-11-09）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Codex

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | OpenAI 的 coding agent；有 CLI、ChatGPT 桌面 app 裡的 Codex、IDE 擴充 | [Plugins][plugins] |
| 費用 | 隨 ChatGPT 方案；Pro 方案另有 Ultrafast 模式（本次沒有整理完整價目） | [llms-full][full] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 規劃與提問

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CX1 | Plan mode | CLI 閒置時按 Shift+Tab 或輸入 `/plan` 進入；0.90.0（2026-01-25）beta，0.94.0（2026-02-02）預設開啟；0.122.0 起可在新上下文實作計畫 | 執行中不能切換 | 隨方案 | [Plan mode 整理][plan] | P6 | |
| CX2 | 提問 | 對從 repo 看不出來的事問多選題，每題 2–4 個選項、附推薦預設；略過的題目採用推薦，並在計畫裡列為假設 | 第三方整理，官方索引沒有 Plan mode 頁 | 隨方案 | [Plan mode 整理][plan] | P6 | |

### 2.2 權限與擴充

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CX3 | 沙盒與核准 | OS 層沙盒，預設限於工作區、不開網路；`Auto` 預設＝工作區可寫、需要時才問；可切唯讀 | 核准在 Codex 自己的介面 | 隨方案 | [llms-full][full] | P6 | |
| CX4 | Rules（實驗性） | `.rules` 檔以 `prefix_rule()` 指定指令 `allow`／`prompt`／`forbidden`，最嚴格的規則勝出 | 標示實驗性 | 免費 | [llms-full][full] | P6 | |
| CX5 | AGENTS.md | 讀 `~/.codex` 的全域檔，再從專案根目錄往下串接，越近越優先；預設上限 32 KiB | 靜態說明檔 | 免費 | [llms-full][full] | P1 | |
| CX6 | Subagents | 內建 `default`、`worker`、`explorer`；自訂 agent 是 TOML 檔；子 agent 繼承父層的沙盒與核准設定，不能覆寫 | — | 隨方案 | [llms-full][full] | P5 | |
| CX7 | Hooks | 十多個事件（PreToolUse、PermissionRequest、PostToolUse、Stop、SessionStart 等）；PreToolUse 可拒絕或改寫工具呼叫，PermissionRequest 可代為允許或拒絕 | 非受管 hook 要先審過並信任，信任綁 hash，改了要重新信任 | 免費 | [Hooks][hooks] | P6、T3 | |
| CX8 | Plugins | 打包 skills、MCP server、瀏覽器擴充、hooks；來源是 ChatGPT 與 Codex 共用的目錄（OpenAI、工作區、個人），或 repo 市集；管理者可從 GitHub 同步市集、可封鎖外掛 | IDE 擴充不支援；文件沒有依賴宣告；網頁安裝不會部署 hook 腳本 | 隨方案 | [Plugins][plugins] | T3、T5 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **決策的保存**：Plan mode 的答案與假設寫在計畫裡；文件沒有另存決策紀錄。
- **核准**：沙盒、rules、hooks 三層，都設定在 Codex 自己的檔案與介面。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 Codex 文件與 Plan mode 整理。

[plugins]: https://learn.chatgpt.com/docs/plugins.md
[hooks]: https://learn.chatgpt.com/docs/hooks.md
[full]: https://learn.chatgpt.com/docs/llms-full.txt
[plan]: https://contextbolt.com/blog/codex-plan-mode/
