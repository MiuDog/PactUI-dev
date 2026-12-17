# goose：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（aaif-goose/goose，2026-12-17）與 Recipes 文件；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 goose

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | 通用 agent（寫程式、研究、寫作、自動化、資料分析），有桌面 app（macOS、Linux、Windows）與 CLI；同一個 repo 另有 oi-kit，是組 agent 用的 Rust 元件（alpha） | [README][readme] |
| 治理 | 原由 Block 開發，現屬 Linux 基金會底下的 AAIF；repo 在 `aaif-goose` 組織 | [README][readme] |
| 授權與費用 | Apache-2.0，免費；模型可本機載入，或接 85 家以上供應商 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Recipes

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| GS1 | 內容 | 必填 `version`、`title`、`description`、`instructions`（有 `prompt` 時可省）；選用 `extensions`、`activities`（可點的範例 prompt）、`settings`（供應商、模型、溫度） | 文件沒有提子 recipe 或 recipe 之間的組合 | 免費 | [Recipes][recipes] | T3 | |
| GS2 | 參數 | 每個參數有 key、型別、必填／選填／執行時詢問、預設、說明 | 參數只能在 CLI 建的 recipe 定義，桌面版不行 | 免費 | [Recipes][recipes] | — | |
| GS3 | 結構化輸出 | `response.json_schema` 強制 JSON 輸出 | 要手寫在 recipe 檔 | 免費 | [Recipes][recipes] | P7 | |
| GS4 | 重試與檢查 | `retry`：最多重試次數、用 shell 指令驗證結果的 `checks`、失敗時的清理指令 | — | 免費 | [Recipes][recipes] | P7 | |
| GS5 | 分享 | 桌面版複製 recipe 連結；CLI 傳檔或產生 deeplink；可從設定好的 GitHub repo 依名稱取用 | 每個使用者各自一個私有 session | 免費 | [Recipes][recipes] | T5 | |
| GS6 | 執行與排程 | `goose run --recipe`；`explain` 預覽；桌面 Scheduler 或 `goose schedule add`（cron，可換成 Temporal） | — | 免費 | [Recipes][recipes] | — | |
| GS7 | 驗證 | `goose recipe validate` 檢查必填欄位、參數格式、擴充引用、語法 | 只在 CLI | 免費 | [Recipes][recipes] | T6 | |

### 2.2 接入與擴充

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| GS8 | MCP 擴充 | 經 MCP 接工具與資料 | — | 免費 | [README][readme] | P10 | |
| GS9 | ACP agent | `goose acp` 當子行程，讓別的應用把 goose 當 agent：送 prompt，收串流回應、工具活動、權限請求 | 介面與流程由宿主應用做 | 免費 | [README][readme] | P10、P3 | |
| GS10 | oi-kit | 用狀態機、operations、工具、模型供應商、上下文管理組 agent；可從存下的狀態接續；可跑在原生、伺服器、WebAssembly | alpha；Python、Kotlin 綁定只涵蓋部分 | 免費 | [README][readme] | P3 | |
| GS11 | 自訂發行版 | 預設好供應商、擴充、品牌的自家 goose 發行版 | — | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **recipe 的範圍**：一個 recipe 描述一次工作的指示、工具、參數、輸出與檢查；文件沒有描述 recipe 之間怎麼組合。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 Recipes 文件。

[readme]: https://github.com/aaif-goose/goose/blob/main/README.md
[recipes]: https://block.github.io/goose/docs/guides/recipes/session-recipes
