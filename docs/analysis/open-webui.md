# Open WebUI：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）與 Functions 文件；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Open WebUI

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | 自架的 AI 平台，可完全離線；經 Ollama 接本機模型、經 OpenAI 相容 API 接本機或雲端模型、經 ACP 加入 agent | [README][readme] |
| 授權與費用 | Open WebUI License（須保留 Open WebUI 品牌）＋早期貢獻沿用原授權；自架免費，另有 Enterprise | [README][readme] |
| 執行環境 | Python 3.12（`open-webui serve`）、Docker（`:main` 含本機 AI 依賴、`:slim` 用外部服務）、桌面 app | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Functions（改變平台行為）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OW1 | Pipe | 加一個自訂模型或 agent，出現在模型選單；可以不接 LLM | — | 免費 | [Functions][fn] | P3、T4 | |
| OW2 | Filter | 使用者與模型之間的中介，攔截輸入、串流輸出與完整回應；可全域或掛在特定模型 | 啟用後一直生效，除非設 `toggle` 讓使用者逐聊天開關 | 免費 | [Functions][fn] | T3 | |
| OW3 | Action | 在訊息工具列加按鈕 | 介面擴充只到按鈕 | 免費 | [Functions][fn] | T4 | |
| OW4 | Event | 背景回應系統事件 | 沒有介面、不能有使用者設定 | 免費 | [Functions][fn] | — | |
| OW5 | 安裝與安全 | 只有管理者能建立；可從社群庫、網址或手動匯入；Function 在伺服器跑任意 Python，文件警告可能讀檔、外洩資料 | 沒有審查機制，文件要求自己看程式碼 | 免費 | [Functions][fn] | T6 | |
| OW6 | Tools | 和 Functions 分開：Tools 是 LLM 推理時呼叫外部 API | — | 免費 | [Functions][fn] | T3 | |

### 2.2 周邊專案

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OW7 | Open Terminal | 讓 Open WebUI 成為 agent harness 的執行層；企業版 Terminals 有編排 | — | 免費／企業 | [README][readme] | P3 | |
| OW8 | 知識庫同步（oikb） | 把資料夾、repo、bucket、wiki 增量同步進知識庫 | — | 免費 | [README][readme] | P1 | |
| OW9 | Open WebUI Computer | 在瀏覽器裡用自己的電腦：檔案、編輯器、終端機、git、選用的 agent | — | 免費 | [README][readme] | P2 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **擴充範圍**：模型層（Pipe）、請求中介（Filter）、訊息按鈕（Action）、背景事件（Event）；文件沒有整頁或側欄的介面擴充。
- **狀態**：存在 Open WebUI 自己的伺服器與介面（02 第 2.7 節）。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 Functions 文件。

[readme]: https://github.com/open-webui/open-webui/blob/main/README.md
[fn]: https://docs.openwebui.com/features/extensibility/plugin/functions
