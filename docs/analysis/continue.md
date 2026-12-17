# Continue：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）、Hub 文件（存檔，日期不明）與收購報導（2026-06-22）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Continue

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Continue Dev 的開源 coding agent，有 CLI、VS Code 擴充、JetBrains plugin | [README][readme] |
| 狀態 | 2026-06 被 Cursor 收購，產品停止；既有使用者須在 7 月 15 日前匯出資料；repo 已唯讀、不再維護，最後一版 2.0.0 移除了匿名遙測與登入 | [README][readme]、[The New Stack][tns] |
| 授權 | Apache-2.0，程式碼仍公開可 fork | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CT1 | Hub 元件 | models（依聊天、補全、編輯等角色設定）、MCP、rules、prompts 都是可重用元件 | 文件沒有收購後的狀態；報導只說產品停止、沒提 Hub | — | [Hub 文件][hub]、[The New Stack][tns] | T3 | |
| CT2 | 組成 config 或 agent | 從空白範本或 remix 別人的組合 | 元件只在 Continue 裡用 | — | [Hub 文件][hub] | T5 | |
| CT3 | 可見度 | 個人、公開、組織 | — | — | [Hub 文件][hub] | — | |
| CT4 | 開源版 | CLI、VS Code、JetBrains 的 2.0.0 仍可下載 | 不再更新；官方建議用 CLI 不用 JetBrains plugin | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.4 節的出入**：02 把 Continue Hub 列為現有的組合方式。2026-06 起 Continue 已停止，Hub 的現況沒有找到官方說明。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、Hub 文件與收購報導。

[readme]: https://github.com/continuedev/continue/blob/main/README.md
[hub]: https://docs.continue.dev/hub/introduction
[tns]: https://thenewstack.io/cursor-acquires-continue-coding/
