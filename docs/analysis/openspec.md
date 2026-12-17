# OpenSpec：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 LICENSE（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 OpenSpec

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Fission AI 的輕量規格框架：每個變更一個資料夾，人和 AI 在寫程式前先對齊規格；以 skills 接 30 個以上 AI 工具 | [README][readme] |
| 授權與費用 | MIT，免費 | [LICENSE][license] |
| 執行環境 | 安裝腳本、npm（Node.js 22.20.0 以上）或 Homebrew；`openspec init` 初始化 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OS1 | 變更資料夾 | `/openspec-propose` 建立 `openspec/changes/<名稱>/`：`proposal.md`（為什麼、改什麼）、`specs/`（需求與情境）、`design.md`、`tasks.md` | 隨時可改任一份，沒有固定的階段關卡 | 免費 | [README][readme] | P7、P9 | |
| OS2 | 規格寫法 | 純 Markdown：`## ADDED Requirements`、`SHALL` 句、`WHEN`／`THEN` 情境 | — | 免費 | [README][readme] | P7 | |
| OS3 | 探索 | `/openspec-explore` 讀程式、比較選項、在寫程式前整理計畫 | 選項與取捨在對話裡 | 免費 | [README][readme] | P6 | |
| OS4 | 實作與封存 | `/openspec-apply-change` 依 tasks 實作；`/openspec-archive-change` 移到 `changes/archive/<日期>-<名稱>/` 並更新主規格 | — | 免費 | [README][readme] | P9 | |
| OS5 | 擴充流程 | 另可選 new、continue、ff、verify、bulk-archive、onboard 等指令 | README 只列名稱 | 免費 | [README][readme] | P7 | |
| OS6 | Stores（beta） | 規劃放在獨立 repo，以 git push 分享；一個變更可跨多個程式 repo；平台團隊擁有規格，產品團隊唯讀引用 | beta | 免費 | [README][readme] | P1、P5 | |
| OS7 | 自訂 | profiles、專案設定、schema | — | 免費 | [README][readme] | T3 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **紀錄形式**：每個變更是 repo 裡的檔案，封存後保留；README 沒有描述事件日誌或多人核准。
- **人的介入**：寫程式前審計畫；沒有固定關卡。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 LICENSE。

[readme]: https://github.com/Fission-AI/OpenSpec/blob/main/README.md
[license]: https://github.com/Fission-AI/OpenSpec/blob/main/LICENSE
