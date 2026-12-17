# Cursor（現名 Grok Build）：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Cursor 市集發表文（2026-02-17）、現行外掛文件（2026-12-14 更新，2026-12-16 存檔）與改名報導（2026-12-01）；沒有安裝、沒有執行。本文件只整理 02 提到的外掛與市集。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Cursor

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Anysphere 的 AI 程式編輯器。SpaceX 2026-08 以 600 億美元完成收購，2026-12 改名為 Grok Build 桌面 app；`cursor.com/docs` 現在轉到 `docs.grok.com`，文件仍用 `~/.cursor/`、`cursor://` 等名稱 | [The New Stack][tns]、[外掛文件][docs] |
| 費用 | 2026-10 起的 X Subscription 把 Cursor、Grok、X Premium 綁在一起；方案偏重 Grok 模型，其他家模型另計費；Anthropic、Google、開放權重模型有支援，OpenAI 的狀態報導寫「不明」 | [The New Stack][tns] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CU1 | 外掛內容 | rules（`.mdc`）、skills、agents、commands、MCP server、hooks；manifest 是 `.cursor-plugin/plugin.json` | skills 與 MCP 另有通用的 Agent Plugins 格式（根目錄 `plugin.json`），其他元件只在 Grok Build 格式裡 | 隨方案 | [外掛文件][docs] | T3 | |
| CU2 | 公開市集 | cursor.com/marketplace；外掛以 git repo 發佈，經團隊投稿；首發合作夥伴含 Amplitude、AWS、Figma、Linear、Stripe | — | 隨方案 | [發表文][blog]、[外掛文件][docs] | T5 | |
| CU3 | 審查 | 每個外掛上架前人工審查；必須開源；每次更新也審 | 審查內容與標準文件沒寫 | — | [外掛文件][docs] | T6 | |
| CU4 | 團隊市集 | Teams 方案 1 個、Enterprise 不限；可限組織群組存取；內建一個不能刪的預設團隊市集 | 2026-02 發表時寫「即將推出」，現行文件已列為可用 | Teams／Enterprise | [發表文][blog]、[外掛文件][docs] | T5 | |
| CU5 | 安裝與團隊模式 | 側欄 Customize 安裝，選專案或使用者範圍；團隊安裝可設 Default Off、Default On、Required | — | 隨方案 | [外掛文件][docs] | T3 | |
| CU6 | 依賴 | — | 文件沒有提外掛之間的依賴 | — | [外掛文件][docs] | T3 | |
| CU7 | 改名後的新功能 | Agents Window 重寫；終端機版加入持久記憶、子 agent 互相溝通、手機控制本機 session、匯入 Claude Code 設定、接續 Claude Code 或 Codex 的 session | 報導內容，沒有看文件 | 隨方案 | [The New Stack][tns] | P1、P5 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.3、2.6 節的出入**：02 依 2026-02 發表文寫團隊私有市集「即將推出」、社群投稿審查方式沒公開。現行文件寫團隊市集已可用（CU4），每個外掛人工審查且須開源（CU3）。
- **名稱**：產品已改名 Grok Build；本報告檔名沿用 02 使用的 Cursor。

## 修訂紀錄

- 2026-12-17 第 1 版：讀發表文、外掛文件與改名報導。

[blog]: https://cursor.com/blog/marketplace
[docs]: https://docs.grok.com/build/agents-window/plugins
[tns]: https://thenewstack.io/spacex-cursor-grok-build/
