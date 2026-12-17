# A2UI：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）與 InfoQ 報導（2026-12-07）；沒有實作測試。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 A2UI

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Google 主導的開源生成式 UI 框架（Agent-to-User Interface）：一套串流 UI 的協定、各框架的原生渲染器、多語言的 agent SDK | [README][readme]、[InfoQ][infoq] |
| 版本 | 1.0 於 2026-12 發佈 | [InfoQ][infoq] |
| 授權與費用 | Apache-2.0，免費 | [LICENSE][license] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| A21 | 以資料描述 UI | agent 送資料不送程式碼；schema 限定 agent 能做的事；由應用自己的元件目錄（catalog）渲染 | 能用的元件由應用開發者決定 | 免費 | [README][readme] | T2、T4 | |
| A22 | 渲染器 | React、Angular、Lit、Flutter、SwiftUI；Jetpack Compose 在 0.9.1，1.0 支援「即將推出」；另有 markdown-it 渲染 | — | 免費 | [InfoQ][infoq]、[README][readme] | T2 | |
| A23 | Agent SDK | Python、TypeScript、Dart；SDK 協商目錄、產生 prompt 與 skills、把模型輸出編譯成 A2UI | — | 免費 | [README][readme]、[InfoQ][infoq] | T3 | |
| A24 | 雙向函式呼叫（1.0） | `callRendererFunction`、`callAgentFunction`；每個函式設 `allowedCallers`（只限渲染端、只限 agent、兩者），未授權的呼叫被拒 | — | 免費 | [InfoQ][infoq] | P6 | |
| A25 | 使用者觸發 | `openUrl` 等敏感動作必須設 `requiresUserActivation`，沒有真的使用者操作就不能執行 | — | 免費 | [InfoQ][infoq] | P6 | |
| A26 | 伺服器端資料綁定 | 敏感值不經過模型（Google 的說法） | — | 免費 | [InfoQ][infoq] | — | |
| A27 | 多目錄與無障礙（1.0） | 一個畫面混用多個目錄的元件；無障礙寫進協定 | — | 免費 | [InfoQ][infoq] | P8 | |
| A28 | 採用 | Atlassian 用在 Jira 工作項目；Alation 在 Claude 裡顯示指標卡與圖表；ByteDance 做了 Lynx 渲染器 | 依 Google 說法 | — | [InfoQ][infoq] | T5 | |
| A29 | 工具 | A2UI Composer（瀏覽器試做）、Theater（逐步看串流情境） | — | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **介面的位置**：畫在應用自己的元件裡，agent 只能組合應用允許的元件與函式。
- **批評**：報導引述 Hacker News 對 0.9 的意見，擔心 UI 偽裝攻擊等安全問題。
- **與其他協定**：AG-UI 把 A2UI 當成一種生成式介面規格來承載（見 [AG-UI](ag-ui.md)）。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 InfoQ 報導。

[readme]: https://github.com/google/A2UI/blob/main/README.md
[license]: https://github.com/google/A2UI/blob/main/LICENSE
[infoq]: https://infoq.com/news/2026/12/google-a2ui-1/
