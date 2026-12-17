# n8n：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 LICENSE（2026-12-17）、官方文件（Advanced AI、Build and manage agents、MCP Server Trigger、Connect to n8n MCP server、2.x 與 3.x release notes）與部落格（n8n Agents、n8n v3）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 n8n

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | n8n GmbH 的工作流自動化平台：視覺畫布＋程式碼、1,500 多個整合、9,000 多個範本，自架或雲端；2026 年加入工具核准、MCP、獨立的 n8n Agents | [README][readme]、[Agents 部落格][agents-blog] |
| 授權 | Sustainable Use License（fair-code）：只能用於自己的內部業務、非商業或個人用途；只能免費且非商業地散佈；檔名或目錄含 `.ee` 的程式碼需要 Enterprise License | [LICENSE][license] |
| 費用 | 自架社群版免費；雲端與企業版付費（價目見 [02](../02-product-overlap-analysis.md) 2.3） | [README][readme] |
| 規模 | 約 208k stars、26,085 commits（GitHub 頁面 2026-10-21 存檔） | [GitHub][gh] |
| 版本 | 3.0 beta 2026-10-27，12 月初轉為穩定；3.4.1 於 2026-12-01 成為預設；最新 3.7（2026-12-15）；2.x 進入維護期 | [v3][v3]、[v3 新聞][v3news]、[Release notes][notes] |
| 執行環境 | Docker（v3 起自架只支援 Docker，不再支援 npm、`npx n8n`）；編輯器在 5678 埠 | [README][readme]、[v3][v3] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 工作流

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| N1 | 視覺工作流 | 節點畫布，可混用 JavaScript、Python、npm；分支、人類核准、可觀測性；1,500 多個整合 | — | 自架免費 | [README][readme] | Q2 | |
| N2 | 範本 | 9,000 多個工作流範本 | 範本採用集中的資料見 [02](../02-product-overlap-analysis.md) 5.2 | 免費 | [README][readme] | Q4、T5 | |
| N3 | 安全預設 | 2.0 起預設 task runner、Code 節點不能讀環境變數、ExecuteCommand 與 LocalFileTrigger 預設停用；v3 手動執行也在 worker 上、Code 節點預設逾時 1 分鐘、未驗證社群套件預設關閉 | v3 升級不能回滾，要先完整備份 | 免費 | [2.x notes][notes2]、[v3][v3] | — | |
| N4 | 觀測與版本 | 執行的 OpenTelemetry trace（2.15）；版本歷史視覺 diff（2.13，雲端 Pro 以上） | 視覺 diff 限雲端方案 | 部分付費 | [2.x notes][notes2] | P9 | |

### 2.2 AI 工作流

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| N5 | AI 元件 | agent、工具、記憶、向量資料庫，基於 LangChain 概念；OpenAI、Anthropic、Google 與開源模型，同一工作流可混用；有 Evaluations | — | 依模型計費 | [Advanced AI][ai] | P3 | |
| N6 | 工具呼叫核准 | 2.6.0（2026-01-26）起，被管控的工具在人核准前不會執行；核准可經其他整合處理 | — | 免費 | [2.x notes][notes2] | P6 | |
| N7 | Chat 等待回覆 | Chat 節點可「送訊息並等待回覆」，當工作流步驟或 agent 工具（2.5.0） | — | 免費 | [2.x notes][notes2] | P6 | |

### 2.3 n8n Agents（2026-09 推出，Preview）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| N8 | 目標導向 agent | 描述目標、選模型、給工具，agent 自己決定步驟；Assistant 可從描述起草 agent | Preview；自架從 2.32.3 起可用，queue mode 尚不支援 agent | 一個 agent 回合算一次 execution，工具與子 agent 呼叫不另計 | [Agents 部落格][agents-blog]、[Agents 文件][agents-docs] | P4 | |
| N9 | 工具與憑證 | 內建整合、同專案工作流、JSON schema 自訂工具、MCP servers；每個工具用自己綁定的憑證，agent 不持有 instance 金鑰 | 當工具用的工作流必須先發布 | 免費 | [Agents 部落格][agents-blog]、[Agents 文件][agents-docs] | P6、Q2 | |
| N10 | Skills 與知識庫 | Skills：可重用指令與參考檔，跨 agent 共用，依描述自動選用；知識庫：csv、pdf、markdown、txt，Collections 讓同專案多個 agent 共用檔案 | 自架知識庫要設定沙盒且在 Preview | 免費 | [Agents 文件][agents-docs] | P1、T3 | |
| N11 | 記憶 | 預設 session 記憶；可開跨 session 的 episodic 記憶 | episodic 記憶需要 OpenAI 憑證 | 依模型 | [Agents 文件][agents-docs] | P1、P4 | |
| N12 | Sub-agents | 委派給其他已發布 agent，可設平行上限；「Message an Agent Tool」讓 agent 交接工作 | — | 不另計 execution | [Agents 文件][agents-docs] | P5 | |
| N13 | Channels 與排程 | Slack、Telegram、Linear、Microsoft Teams、WhatsApp、API；一個 agent 服務所有已連接通道；排程從每小時到自訂 cron，只跑已發布版本 | 通道需要公開的 `WEBHOOK_URL`；關閉期間錯過的排程不補跑 | 免費 | [Agents 文件][agents-docs] | P2 | |
| N14 | Guardrails 與核准 | 敏感工具暫停等 Approve／Reject；全 agent 規則、花費預算、通道或工作流核准 | — | 免費 | [Agents 文件][agents-docs] | P6 | |
| N15 | 草稿與發布 | 草稿自動儲存；發布為快照，可還原與回退；設定錯誤未解決不能發布 | — | 免費 | [Agents 文件][agents-docs] | P9 | |
| N16 | Sessions | 每段對話存成 session，可看訊息、工具使用、待核准項目，可接續 | 部落格描述 Slack 對話是每人各自一個 | 免費 | [Agents 文件][agents-docs]、[Agents 部落格][agents-blog] | P6、P9 | |
| N17 | 從工作流呼叫 | 「Message an Agent」節點送資料給已發布 agent，支援串流、session 重用、JSON schema 約束回覆 | — | 免費 | [Agents 文件][agents-docs] | — | |
| N18 | 權限與搬移 | 依專案角色（Viewer、Chat user、editor）；可匯出匯入 | 憑證密鑰不會帶走 | 免費 | [Agents 文件][agents-docs] | — | |

### 2.4 MCP

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| N19 | MCP Server Trigger | 把工作流的工具節點暴露成 MCP server；SSE 與 streamable HTTP；認證可選無、n8n 使用者 OAuth2、Bearer、Header；可附連線時送給 client 的指示 | 不支援 stdio | 免費 | [MCP Trigger][mcptrigger] | P10 | |
| N20 | MCP Client Tool | agent 使用外部 MCP server；2.22.0 起 Apify、Linear、monday.com、Notion、PostHog 可直接登入連接；3.3 起支援通用 OAuth2 | 其他 server 仍要手動設定 | 免費 | [2.x notes][notes2]、[Release notes][notes] | Q2 | |
| N21 | Instance-level MCP | MCP client 可搜尋、執行、測試已開放的工作流，建立與編輯工作流和 data tables；2.34 起可管理 agents；OAuth 或個人 API token | 預設不開放任何工作流，要逐一或依專案／資料夾開啟；權限以使用者為單位，不分 client | 免費 | [MCP Server][mcpserver] | P10 | |

### 2.5 企業與治理

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| N22 | 企業功能 | SSO 群組對應角色、外部密鑰（含 1Password）、執行資料遮蔽、個人空間分享與發布政策、嵌入用 OAuth token exchange | 多為 Enterprise 授權 | 付費 | [2.x notes][notes2] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **授權**：fair-code，不能拿來做成對外商業服務。
- **agent**：n8n Agents 仍是 Preview；記憶預設在 session 內，跨 session 要另開。
- **人的介入**：工具核准、Guardrails、Chat 等待回覆。
- **MCP**：可當 server（Trigger 與 instance-level）也可當 client；instance-level 預設不開放任何工作流。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、LICENSE、文件五頁、部落格兩篇、GitHub 頁面存檔（2026-10-21）。[02](../02-product-overlap-analysis.md) 2.3、2.4 的 n8n 範本與價格資料仍在 02。

[readme]: https://github.com/n8n-io/n8n/blob/master/README.md
[license]: https://github.com/n8n-io/n8n/blob/master/LICENSE.md
[gh]: https://github.com/n8n-io/n8n
[notes]: https://docs.n8n.io/changelog/release-notes
[notes2]: https://docs.n8n.io/changelog/release-notes-2.x
[v3]: https://blog.n8n.io/introducing-n8n-v3
[v3news]: https://alternativeto.net/news/2026/12/n8n-v3-has-been-released-as-the-workflow-automation-platform-s-new-stable-release/
[ai]: https://docs.n8n.io/advanced-ai/
[agents-blog]: https://blog.n8n.io/introducing-n8n-agents
[agents-docs]: https://docs.n8n.io/build/build-and-manage-agents
[mcptrigger]: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-langchain.mcpTrigger/
[mcpserver]: https://docs.n8n.io/connect/connect-to-n8n-mcp-server
