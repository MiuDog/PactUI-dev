# Gobii：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 gobii-platform README（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Gobii

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Gobii 的「AI 員工」平台：給團隊在正式環境跑常駐自主 agent；agent 有自己的 email 與簡訊號碼，被排程或事件喚醒，用真實瀏覽器與外部系統工作 | [README][readme] |
| 產品形態 | 開源自架平台（本 repo）＋託管的 Gobii Cloud | [README][readme] |
| 授權與費用 | 自架平台 MIT、免費；Cloud 價格 README 沒寫 | [GitHub][gh]、[README][readme] |
| 規模 | 約 496 stars、7,496 commits（GitHub 頁面 2026-10-19 存檔） | [GitHub][gh] |
| 執行環境 | Docker（至少 12 GB 記憶體）；`docker compose up --build`，`localhost:8000`；模型供應商 OpenAI、OpenRouter、Anthropic、Fireworks 或自訂端點 | [README][readme] |
| 技術 | Python／Django（ASGI）、Celery worker、Redis、Postgres；以 browser-use 為基礎 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| GB1 | 常駐 runtime | 每個 agent 一條持久事件佇列；cron 與外部事件（email、SMS、webhook、API）都排進佇列，依序喚醒 agent；排隊、重試、延後動作 | — | 免費（耗 token） | [README][readme] | P4 | |
| GB2 | 身分與通道 | agent 可有 email、SMS、網頁端點；託管版提供 `first.last@my.gobii.ai` 身分；人直接寄信或傳簡訊給 agent | 核心通道數量少；README 稱通道少但整合深 | 簡訊與信箱依部署 | [README][readme] | P2、P4 | |
| GB3 | agent 互傳訊息 | 被連結的 agent 可直接協調 | — | 免費 | [README][readme] | P5 | |
| GB4 | Webhook | inbound webhook 喚醒 agent；outbound webhook 是 agent 的一級動作 | — | 免費 | [README][readme] | — | |
| GB5 | 操作記憶 | SQLite 原生的結構化狀態，保存長期工作流 | 以 agent 為單位 | 免費 | [README][readme] | P1 | |
| GB6 | 瀏覽器 | headed 執行、持久瀏覽器設定檔、依代理伺服器路由；相容 `/api/v1/tasks/browser-use/`，可帶 JSON schema 取結構化輸出 | — | 免費 | [README][readme] | — | |
| GB7 | MCP client | agent 可接外部 MCP servers | — | 免費 | [README][readme] | Q2 | |
| GB8 | Remote MCP server | streamable HTTP（雲端 `gobii.ai/api/v1/mcp/`，自架 `localhost:8000/api/v1/mcp/`）；Bearer 或 `X-Api-Key`；16 個工具加檔案資源；讀（列出、檢視 agent、時間軸、除錯 trace、檔案、等待事件）、寫（建立更新 agent、送訊息、連結 agent、上傳檔案）、破壞性（封存 agent，軟刪除） | 個人 key 只看到該使用者能存取的 agent，組織 key 看到組織的 agent；README 建議保持 MCP 工具核准 | 免費 | [README][readme] | P10 | |
| GB9 | 安全 | 靜態加密密鑰；代理伺服器管控對外連線；沙盒運算（Kubernetes＋gVisor） | — | 免費 | [README][readme] | — | |
| GB10 | 營運設定檔 | Core（app、預設與互動 worker、Redis、Postgres）；`beat`（排程）；`email`（IMAP 收信）；`obs`（Flower、OTEL） | 互動 worker 至少要一個，網頁聊天才有低延遲回覆 | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **對象**：團隊與企業的常駐自動化，主力是瀏覽器與商務流程。
- **長期 agent**：每個 agent 有事件佇列、可聯絡的身分、SQLite 狀態。
- **人的介面**：email、SMS、網頁、MCP；README 沒有描述看板或核准佇列。
- **自架門檻**：Docker 至少 12 GB 記憶體、多個 worker。
- **自我定位**：README 以 OpenClaw 對照，稱 OpenClaw 偏本機個人助理、Gobii 偏雲端團隊。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 GitHub 頁面存檔（2026-10-19）。

[readme]: https://github.com/gobii-ai/gobii-platform/blob/main/README.md
[gh]: https://github.com/gobii-ai/gobii-platform
