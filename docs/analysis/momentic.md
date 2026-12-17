# Momentic：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Momentic 官網給 LLM 的摘要檔 `llms.txt`（2026-12-17 存檔）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Momentic

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | AI QA 平台：用白話寫測試，在代管的瀏覽器、模擬器上跑 web、iOS、Android 測試 | [llms.txt][llms] |
| 費用 | 依用量以美元計費、不按席次；Free、Scale、Enterprise 三種方案（摘要沒列價格） | [llms.txt][llms] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MM1 | 白話測試 | 用英文寫測試步驟；web 測試在 Chromium 或 Chrome 跑 | — | 依用量 | [llms.txt][llms] | P7 | |
| MM2 | 自我修復 | UI 變動時重新定位元素、修不穩定的定位器；AI 分流可修測試 | — | 依用量 | [llms.txt][llms] | — | |
| MM3 | QA agent「Mo」 | 對一個網址或 app build 做 bug bash，回報附重現步驟與證據的問題；有 repo 寫入權時可寫回歸測試並開 draft PR | — | 依用量 | [llms.txt][llms] | P3 | |
| MM4 | CI | 每個 PR 跑；冒煙與回歸套件；依改動挑測試 | — | 依用量 | [llms.txt][llms] | P7 | |
| MM5 | 行動裝置 | iOS、Android 正式推出，不用寫 XCUITest、Espresso、Appium | — | 依用量 | [llms.txt][llms] | — | |
| MM6 | 失敗分類與其他 | AI 根因分析、無障礙稽核、探索式測試 | — | 依用量 | [llms.txt][llms] | — | |
| MM7 | 給 coding agent 用 | MCP server（本機 stdio 或代管端點）；`momentic-spec` skill 從 diff 寫測試；skills.sh 上有 Agent Skills；CLI `qa`、`momentic`、`momentic-mobile` | — | 依用量 | [llms.txt][llms] | P10、T3 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **時機**：測試可由人事先寫（MM1），也可由 agent 從 diff 產生（MM7）。
- **對回什麼**：結果對回測試與 PR；摘要沒有提對回使用者的決策。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 `llms.txt`。

[llms]: https://momentic.ai/llms.txt
