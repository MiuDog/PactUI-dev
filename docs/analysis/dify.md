# Dify：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 LICENSE（2026-12-17）、外掛類型文件、部落格（2026-09-09）與 03 引用的價目（2026-12-14 存檔）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Dify

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | LangGenius 的開源視覺化編輯器，接模型、工具、資料，做 AI agent 與工作流，發佈成網頁 app 或 API | [README][readme] |
| 授權 | 修改版 Apache-2.0：未經書面授權不得用原始碼經營多租戶服務（一個 workspace 算一個租戶）；不得移除前端的 logo 與版權資訊 | [LICENSE][license] |
| 費用 | 雲端 Sandbox 免費、Professional 每年 590 美元、Team 每年 1,590 美元；自架社群版免費，限單一 workspace；Enterprise 另議（SSO、角色權限） | [價目][pricing]、[README][readme] |
| 自架需求 | 2 核 4 GiB 以上，Docker Compose v2.35.0 以上 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 建構

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| DF1 | 工作流 | 依主題分流、暫停等同事審稿；排程或 webhook 觸發 | — | 依方案 | [README][readme] | P6 | |
| DF2 | Agent | 給 agent skills、接 MCP server 或自家 API；可在沙盒執行指令、處理檔案；當聊天 app 或工作流的一步 | — | 依方案 | [README][readme] | Q1 | |
| DF3 | 知識庫（RAG） | 匯入檔案或網頁，選切分與索引方式，測試搜尋會回哪些段落 | — | 依方案 | [README][readme] | — | |
| DF4 | Chatflow | 跨訊息記住細節 | 記憶綁在各自的 app | 依方案 | [README][readme]、[02][a03] | T9 | |
| DF5 | 模型與 prompt 比較 | 同一個 prompt 用不同模型（代管或自架）比較 | — | 依方案 | [README][readme] | — | |
| DF6 | 發佈與監看 | 網頁 app、嵌入聊天、API；執行紀錄看慢的步驟與 token；可接 Opik、Langfuse 追蹤 | — | 依方案 | [README][readme] | P9 | |

### 2.2 外掛

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| DF7 | 六種外掛 | Tool（可呼叫的動作）、Model（LLM、embedding、rerank、TTS、STT、審核模型）、Agent Strategy（自訂推理迴圈）、Extension（外部呼叫的 HTTP 端點）、Datasource（匯入知識庫）、Trigger（上游事件觸發工作流） | 沒有介面類型的外掛 | 免費 | [外掛類型][types] | T3、T9 | |
| DF8 | 市集規模 | 928 個外掛；263 個官方標記；審查者回報約 99 個有人積極維護（2026-07-31 快照） | 呼叫次數可能少報 2–5 倍，只看相對趨勢 | — | [部落格][trust] | T5 | |
| DF9 | 上架流程 | 本機 Marketplace Toolkit 檢查（封存安全、內容、密鑰、二進位檔、manifest、README、依賴漏洞、Python 安全模式、存取網域）→ PR 範本記錄作者、版本、風險等級、隱私揭露 → CI 風險標籤與沙盒預檢 → 人工審查 | 阻擋性錯誤才停止發佈，警告交給審查者 | 免費 | [部落格][trust] | T6 | |
| DF10 | 安全等級 | 每個版本給 S、A、B、C 或 Unscanned；升級後要重新掃描；確認惡意直接下架 | 文中說等級不是保證；只檢查安全，不檢查功能是否做到宣稱的事 | 免費 | [部落格][trust] | T6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **記憶與狀態**：綁在各自的 app，沒有跨 app 或跨介面的共用記憶（02 第 2.7 節）。
- **外掛信任**：有安全掃描與等級，沒有功能驗證。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、LICENSE、外掛類型文件與部落格。

[readme]: https://github.com/langgenius/dify/blob/main/README.md
[license]: https://github.com/langgenius/dify/blob/main/LICENSE
[types]: https://docs.dify.ai/en/develop-plugin/getting-started/choose-plugin-type
[trust]: https://dify.ai/blog/trust-is-a-feature-how-dify-is-governing-a-growing-plugin-ecosystem
[pricing]: https://dify.ai/pricing
[a03]: ../02-product-overlap-analysis.md
