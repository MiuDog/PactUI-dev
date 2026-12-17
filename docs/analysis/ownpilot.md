# OwnPilot：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17，標示 v0.8.3）；沒有安裝、沒有執行。README 的功能清單很長，本文件依 README 原文整理，沒有逐項驗證。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 OwnPilot

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | 「隱私優先、自架」的個人 AI 助理平台：多模型、250 多個工具、個人資料、Soul agent 與 crew、Claw 自主 agent、外部 coding CLI 編排、瀏覽器自動化、語音、IoT | [README][readme] |
| 授權與費用 | MIT，免費；模型費用另計 | [GitHub][gh] |
| 規模 | 約 429 stars、2,160 commits（GitHub 頁面 2026-11-06 存檔） | [GitHub][gh] |
| 執行環境 | Docker Compose（OwnPilot＋PostgreSQL，8080 埠）；或原始碼（Node ≥ 22、pnpm ≥ 10、PostgreSQL 16+） | [README][readme] |
| 技術 | TypeScript monorepo（core、gateway、ui、cli）；React 19＋Vite 8＋Tailwind 4；PostgreSQL；EventBus＋WebSocket；62 個 REST 路由模組 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 模型與工具

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OP1 | 多模型與路由 | 4 個原生供應商＋8 個聚合供應商；本地 Ollama、LM Studio、LocalAI、vLLM 自動探索；路由策略（最便宜、最快、最聰明、平衡、fallback）；依程序選模型 | — | 依模型計費 | [README][readme] | P3 | |
| OP2 | 上下文管理 | 即時上下文用量、分區 token 明細、AI 摘要壓縮；Anthropic prompt caching | — | 免費 | [README][readme] | — | |
| OP3 | 工具與 meta-tool proxy | 250 多個工具、33 類；只送 4 個 meta 工具給 LLM（`search_tools`、`get_tool_help`、`use_tool`、`batch_use_tool`），其餘動態探索；命名空間 `core.`、`custom.`、`plugin.`、`skill.`、`mcp.` 標示來源 | — | 免費 | [README][readme] | Q2 | |
| OP4 | MCP 與整合 | MCP client 與 MCP server；Composio 提供 1,000 多個 OAuth app 整合 | Composio 是第三方服務 | 免費到 Composio 計費 | [README][readme] | P10、Q2 | |
| OP5 | 擴充與技能 | 可安裝的擴充套件（工具、觸發、服務、設定）；6 個預設擴充；Skills 用 SKILL.md 格式；安裝前以 LLM 做安全稽核；技能有網路、檔案、資料庫、shell、email、排程權限，啟用前審閱 | 安全稽核由 LLM 做 | 免費 | [README][readme] | T3、T6 | |
| OP6 | 自訂工具 | LLM 在執行期建立沙盒化的 JavaScript 工具 | — | 免費 | [README][readme] | — | |

### 2.2 個人資料與記憶

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OP7 | 個人資料 | 筆記、任務、書籤、聯絡人、行事曆、支出、番茄鐘、習慣、目標拆解；AI 決定 schema 的自訂資料表 | — | 免費 | [README][readme] | — | |
| OP8 | 長期記憶 | 事實、偏好、事件；重要度評分、向量搜尋、自動注入 | 以使用者為單位 | 免費 | [README][readme] | P1 | |

### 2.3 Agent

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OP9 | Soul Agents | 個性、角色、使命、語氣、界線的身分框架；cron heartbeat 與檢查清單；可版本化的「演化」紀錄（核心／可變特質、學習、回饋）；`onStart`、`onHeartbeat`、`onMessage` 動作序列；16 個以上範本 | — | 免費（耗 token） | [README][readme] | P4 | |
| OP10 | Crew 與互傳訊息 | 多 agent crew 角色分派與委派協定；agent 之間傳訊息（主旨、內容、類型） | — | 免費 | [README][readme] | P5 | |
| OP11 | 自主控制 | 每個 agent 的自主等級、允許與禁止動作、核准要求、每週期／日／月預算 | — | 免費 | [README][readme] | P6 | |
| OP12 | Claw Agents | 統一的自主 runtime：隔離工作區＋工具＋CLI＋瀏覽器＋coding agent；單次、持續、間隔、事件驅動四種模式；`.claw/` 放 `INSTRUCTIONS.md`、`TASKS.md`、`MEMORY.md`、`LOG.md`；子 claw 最深 3 層；跨 cycle 的 key-value 工作記憶 | 預設上限：50 個並行 claw、50 回合、500 次工具呼叫、10 分鐘逾時、預算不限 | 免費（耗 token） | [README][readme] | P4、P5 | |
| OP13 | Claw 升級核准與稽核 | 向人請求環境升級（approve／deny，附拒絕理由）；每次工具呼叫分 10 類稽核 | — | 免費 | [README][readme] | P6、P9 | |
| OP14 | Coding Agents | 從網頁或工具呼叫編排 Claude Code、Codex、Gemini CLI；headless 或 PTY 互動；輸出、exit code、時間存資料庫；可註冊任意 CLI | — | 自備 agent | [README][readme] | P3 | |
| OP15 | Autonomous Hub | 集中所有自主 agent、crew、訊息與活動；成本、成功率、即時狀態；對話式建立 agent | — | 免費 | [README][readme] | P2 | |

### 2.4 自動化與通道

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OP16 | 自主等級與 Pulse | 5 級（Manual、Assisted、Supervised、Autonomous、Full）；Pulse 每 5 到 15 分鐘主動蒐集上下文、評估訊號並行動 | — | 免費（耗 token） | [README][readme] | P6 | |
| OP17 | Triggers 與 Plans | cron、事件、條件、webhook 觸發；自然語言轉 cron；多步驟 Plans 有檢查點、重試、逾時 | — | 免費 | [README][readme] | — | |
| OP18 | Workflows | 拖放式編輯器，步驟類型 prompt、tool、條件、迴圈；Workflow Copilot；Claw 可當工作流節點 | — | 免費 | [README][readme] | — | |
| OP19 | 通道 | Web UI、Telegram、WhatsApp（Baileys，QR 登入）；通道使用者需核准、每通道配對金鑰 | — | 免費 | [README][readme] | P2 | |
| OP20 | Artifacts | 可版本化的 markdown、程式碼、JSON、HTML、CSV、SVG、Mermaid；`{{source.field}}` 資料綁定；diff 歷史 | — | 免費 | [README][readme] | Q3 | |
| OP21 | 其他 | Whisper 語音轉文字、TTS；Playwright 瀏覽器 agent；MQTT 的 IoT 邊緣裝置控制 | — | 免費（語音依 API） | [README][readme] | — | |

### 2.5 安全

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OP22 | 防護層 | 四層（危險樣式 → 權限矩陣 → 核准回呼 → 沙盒隔離）；Docker 沙盒執行程式碼；程式碼執行核准對話框（120 秒逾時） | — | 免費 | [README][readme] | P6 | |
| OP23 | 稽核與資料保護 | hash chain 防竄改稽核日誌；PII 偵測與遮蔽（15 類以上）；SSRF 防護；CLI 工具逐一設 `allowed`／`prompt`／`blocked` 與風險分級 | — | 免費 | [README][readme] | P9 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **對象**：個人助理，記憶以使用者與單一 agent 為中心；README 沒有描述 Team 或多使用者共享工作狀態。
- **長期 agent**：Soul（身分、heartbeat、演化）與 Claw（`.claw/` 目錄、工作記憶）兩種。
- **人的介入**：自主等級、預算、核准回呼、Claw 升級核准。
- **範圍**：功能面很廣，涵蓋個人資料、語音、IoT。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README（v0.8.3）與 GitHub 頁面存檔（2026-11-06）。

[readme]: https://github.com/ownpilot/OwnPilot/blob/main/README.md
[gh]: https://github.com/ownpilot/OwnPilot
