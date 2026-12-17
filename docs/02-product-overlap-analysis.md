# 02 現成產品重疊性分析

> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列現有產品的功能與能力邊界（做到什麼、停在哪裡、使用成本、來源與日期），和 PactUI 現在的狀態並排。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 範圍：chiayu 2026-12-15 討論的三個方向。方向一是 [prototyper 開發規格書](https://github.com/MiuDog/prototyper/blob/main/design/開發規格書.md)第一節的「能力層」：收斂需求並能回流，最後做成 plugin 或 MCP；自己做的只有兩塊核心（收斂需求、驗收成果）和呈現層（決策表單、驗收結果），其餘組合現成工具。方向二是 PactUI 當宿主平台、prototyper 只做 harness 與畫面組合。方向三是 PactUI 做成模組平台：核心底層（AI 底層＋呈現）、可插拔的功能模組、自由介面，功能模組由社群開發，主要用戶是開發者。
> 用途：chiayu 的開專案規則（規則庫 `process/1-requirements/project-start.md`）要先列舉現有工具分析差異和缺口、再分析用戶使用目標。第二節是第一步的材料，第三至五節是第二步的材料；兩步成不成立由 chiayu 判斷。
> 依據：讀本 repo（commit 2f54f04）的文件與程式，沒有安裝依賴、沒有執行測試；方向一以 [prototyper 產品定位驗證](https://github.com/MiuDog/prototyper/blob/main/research/產品定位驗證.md)第 4 版為準；現有產品 2026-12-15 查證，來源附日期。各產品的完整功能與來源在 [analysis/](README.md#分析) 的產品報告（2026-12-17 查證）。沒有訪談或量測，用戶目標是推論。
> 編號：P1 至 P10 在第 3.2 節、Q1 至 Q6 在第四節、T1 至 T9 在第 5.3 節；產品報告的「對應」欄用這些編號。U1 至 U6 是方向一的用戶目標，V1 至 V6 是方向三的用戶目標。

## 一、PactUI 現在是什麼

### 1.1 定位

PactUI 自稱「共享工作狀態與記憶的中介平台」：介面、agent 來源與 harness 都可以抽換，工作狀態與記憶留在使用者手上。對外的一句話是「人與多個 agent 長期共用的工作記憶與分工機制」（[01-vision](concept/01-vision.md)，2026-12-07）。前身是 Panergo、Sculpt、Orkist 三個舊專案。

七個核心概念：工作狀態、記憶池、Worker（長期身分＋職責＋記憶）由 PactUI 擁有；介面、agent 來源、harness、協定閘道（ACP、MCP）可以替換。MVP 使用者是開發者＋PM，第一個驗證情境是 vibe coder 同時管理約 12 個 session（D-0001、D-0018）。部署是 Docker 自架的常駐服務，主機上另裝 Host Runner（D-0002、D-0009）。

### 1.2 完成度

規格寫到 M8、24 份決策紀錄（D-0001～D-0024）、46 項功能（F-01～F-46）；程式做到 **M2「接上 agent」**。

| 部分 | 內容 | 狀態 |
|---|---|---|
| 後端 `apps/server`（約 7,200 行） | 事件日誌（唯一真相）＋投影、SQLite、REST、WebSocket 即時同步、登入、Team／Project／Task、MCP server（8 個工具）、Runner hub、單 agent harness `builtin.focus` | M0–M2 完成 |
| 主機程式 `apps/runner`（約 1,000 行） | `pactui` CLI、Host Runner、啟動 ACP agent | M2 完成；`pactui acp`（編輯器接入）印出「not implemented yet (M3)」 |
| Web UI `apps/web`（約 8,900 行） | 四區殼層、看板、任務詳情、Run 與 transcript、待決（Decision）頁、Runner 配對、agent 來源設定、PWA | M2 完成 |
| 元件庫 `packages/ui`＋`tokens`（約 7,100 行） | 42 個元件，每個附 `*.meta.ts`（給 AI 讀的用途、規則、何時不用）；語意 token、三套 theme、對比檢查；catalog 可即時預覽與編輯 theme | 可用；D-0012 寫明成熟後要沉澱到 Kallopis |
| 契約 `packages/protocol`、`sdk`、`mock-agent` | 前後端唯一的型別契約、API client、可腳本化的假 agent | 可用 |
| 還沒做 | 記憶池、Worker、白板與懸賞模組（M4）、編輯器 ACP 接入（M3）、Ollama 與多角色 harness（M5）、沉澱與繼承（M6）、Team 模式（M7）、觸發器與連接器（M7.5） | — |

合計約 2.9 萬行 TypeScript、149 個測試案例（數 `it`／`test` 的結果，沒有執行）。

和新方向直接相關的兩個現有設計：

- **Decision 是唯一的核准機制**：權限請求、提問、審查、對外動作都變成一個 Decision（類型 `permission`、`choice`、`approval`、`input`），同一個 Decision 同時出現在 inspector、待決頁、編輯器時同步，任一處先回答就生效；手機從通知到回答不超過兩次點擊。agent 用 MCP 工具 `pactui_request_decision` 發問。
- **任務的驗收條件**：每張任務有 `acceptanceCriteria`（文字＋`met` 是否達成）；有條件沒達成時，要寫理由才能結案。實作的 agent 可以用 MCP 工具 `pactui_update_task` 自己把條件標成達成。

## 二、現有產品的功能與能力邊界

### 2.1 多 agent 協作與共享記憶（PactUI 原定位）

| 產品 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 |
|---|---|---|---|---|
| [Memorix](analysis/memorix.md) | 本機優先的共享記憶層：一個記憶池經 MCP、hook、CLI、SDK 給 Claude Code、Codex、Cursor、Copilot、Kiro、Gemini CLI 等十幾個 agent 共用；存事實、決策、git 變更、session 摘要 | 沒有任務、分工與核准；記憶以專案為單位，沒有長期身分 | 免費（Apache-2.0），本機 | [README（2026-10-10 存檔）](https://raw.githubusercontent.com/AVIDS2/memorix/main/README.md) |
| [Mem0 OpenMemory](analysis/mem0.md)、[Basic Memory](analysis/basic-memory.md)、[claude-mem](analysis/claude-mem.md) 等記憶 MCP | 跨 agent 的長期記憶 | 同上 | 免費到團隊訂閱 | [比較文（二手）](https://dev.to/abhi_a_c8c6d876c38861c9ee/best-mcp-memory-servers-for-teams-in-2026-context-cloud-vs-mem0-vs-basic-memory-vs-claude-mem-vs-36f1)，未逐一查；OpenMemory 的查證見 2.7 |
| [Vibe Kanban](analysis/vibe-kanban.md) | 看板管理 10 種 agent（Claude Code、Codex、Gemini CLI、Copilot、Cursor 等）；每個 workspace 一個分支與終端機；看 diff、行內留言回給 agent | 文件沒提共享記憶與核准；**頁面標示正在停止維護（sunsetting）** | 免費（Apache-2.0） | [GitHub（2026-09-20 存檔）](https://github.com/BloopAI/vibe-kanban) |
| [Cline Kanban](analysis/cline.md)（2026-03-26） | 每張卡是一個執行中的 agent 任務，支援 Claude Code、Codex；任務相依，前一張完成就自動開始下一張 | 文章沒提共享記憶、核准、worktree | 隨 Cline 安裝 | [Cline 部落格](https://cline.bot/blog/announcing-kanban) |
| [Agor](analysis/agor.md) | 網頁白板、多人即時協作、可切換多種 agent，有知識庫與排程 | 介面固定；harness 不可替換；BSL 授權 | — | [07-feasibility](concept/07-feasibility.md)（2026-12-07），本次未重查 |
| [AionUi](analysis/aionui.md)、[open-tag](analysis/open-tag.md)、[Claude Squad](analysis/claude-squad.md)、[Emdash](analysis/emdash.md) | 本機或自架的多 agent 工作區，部分有共用任務板或 agent 記憶 | 協作狀態綁自家介面；記憶以 agent 為單位 | 免費到自架 | 同上，本次未重查 |
| [Zed](analysis/zed.md) 等 ACP 編輯器 | 任一 agent 接任一編輯器 | 沒有專案層的共享狀態與多 agent 協作 | 免費 | 同上 |

**邊界整理**：
- 跨 agent 共用記憶：Memorix 等記憶 MCP 免費、本機、支援十幾個 agent，只存記憶。
- 看板管多個 agent：Vibe Kanban（標示停止維護）、Cline Kanban，狀態放在各自的介面。
- 上列產品中，沒有一個把記憶、任務、核准、長期身分放在同一份事件日誌；PactUI 的設計是這樣，其中記憶池與 Worker 還沒實作。

### 2.2 決策表單與驗收結果（新方向的呈現層）

取自 prototyper 產品定位驗證第 4 版（G3、G12），本次沒有重查。

| 產品 | 做到什麼 | 邊界（停在哪裡） |
|---|---|---|
| [Claude 的多選提問](analysis/claude-code.md) | 選項可附 HTML 視覺預覽 | 不存決策，回答完就沒了 |
| [Codex](analysis/codex.md) 的規劃 | 先問幾題 | 附推薦預設，沒回答就採用 |
| [Kiro](analysis/kiro.md) 需求分析 | 找出模稜兩可、矛盾和缺漏，問用戶二選一 | 選項 B 是 Kiro 的提案、可讓 LLM 代答；問單條需求，不是架構決策 |
| [CodeRabbit Verify](analysis/coderabbit.md)、[Momentic](analysis/momentic.md) | 在 agent 外驗證，有結果報告 | 情境在實作後才定；結果沒有對回用戶的決策 |
| 各家 agent 的權限提示 | 執行中問「允許一次／總是允許／拒絕」 | 各自綁在自家介面，換 agent 就要換地方回答 |

**邊界整理**：上列產品中，沒有一個同時做到「中立呈現選項與取捨」「把決定存成持久紀錄」「把驗收結果對回決策」。

### 2.3 模組的發佈與安裝：外掛市集與標準

| 產品 | 做到什麼 | 規模（日期） | 使用成本 | 來源 |
|---|---|---|---|---|
| [Claude Code](analysis/claude-code.md) plugins | 一個外掛＝skills＋MCP server＋hooks＋commands＋subagents 打包；任何 git repo 放一個 `marketplace.json` 就是市集，團隊可用私有 repo | 2,018 個市集、8,351 個外掛、7.8 萬次相關 commit；每月 commit 從 2025-10 的 2,923 增到 2026-03 的 25,618（論文，資料到 2026-03） | 隨 Claude 訂閱，外掛本身多半免費；Anthropic 不審第三方市集 | [Claude Code 外掛市集實證研究（arXiv 2608.28497）](https://arxiv.org/pdf/2608.28497)；[外掛結構說明（2026-10-22 更新）](https://www.alexcloudstar.com/blog/claude-code-plugin-marketplace-skills-2026) |
| [Cursor](analysis/cursor.md) Marketplace | 外掛打包 skills、subagents、MCP、hooks、rules；首批由合作夥伴提供，社群可投稿；團隊私有市集「即將推出」 | 首發 2026-02-17 | 隨 Cursor 方案 | [Cursor 部落格（2026-02-17）](https://cursor.com/blog/marketplace) |
| [Agent Skills](analysis/agent-skills.md) 開放標準 | `SKILL.md` 一份寫好，多個 agent 都能用；2026-10-22 捐給 Linux 基金會底下的 AAIF | 70 個以上平台採用（含 ChatGPT、Cursor、GitHub Copilot、VS Code），已發佈 100 萬個 skill、安裝近 2.8 億次 | 免費 | [Anthropic（2026-10-22）](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation) |
| MCP 登錄處（官方、PulseMCP、Smithery、mcp.so） | 工具與資料連接的標準 | 約 9,400 個不重複的 server（2026-04 中，跨登錄處估計） | 免費 | [Digital Applied H1 回顧（2026-05）](https://www.digitalapplied.com/blog/mcp-ecosystem-h1-2026-retrospective-adoption-data-points) |
| [Dify](analysis/dify.md) Marketplace | 工作流平台的外掛市集；上架前本機檢查、CI、人工審核；每個版本給 S～C 安全等級 | 928 個外掛，其中 263 個官方標記、約 99 個有人積極維護（2026-07-31 快照） | 雲端 Sandbox 免費、Professional 每年 590 美元、Team 每年 1,590 美元；自架社群版免費但限單一 workspace | [Dify 部落格（2026-09-09）](https://dify.ai/blog/trust-is-a-feature-how-dify-is-governing-a-growing-plugin-ecosystem)；[價目（2026-12-14 存檔）](https://dify.ai/pricing) |
| [n8n](analysis/n8n.md)、[Make](analysis/make.md) 範本庫 | 現成工作流範本，一鍵匯入 | n8n＋Make 共約 2.7 萬個範本（2026-08 報告） | n8n 雲端每月 20／50 歐元起；自架社群版免費，但授權禁止做成競品或代管服務 | [範本採用報告（2026-08-17，廠商報告）](https://www.neura.market/ai-and-ml-research-papers/what-builders-publish-and-what-gets-used-26822-workflow-templates)；[n8n 價格拆解（2026）](https://dev.to/beton/n8n-pricing-teardown-2026-4oa) |

**邊界整理**：模組的打包、發佈、安裝已有多個免費標準與市集，Agent Skills 跨 70 個以上平台。上列外掛清單都沒有「模組之間的依賴」宣告；PactUI 的 `provides`／`requires` 有，但只在規格。

### 2.4 工作模式：配方與組合

| 產品 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 |
|---|---|---|---|---|
| [Claude Code](analysis/claude-code.md)／[Cursor](analysis/cursor.md) 外掛 | 一個外掛本身就是一組 skills＋MCP＋hooks＋agents，等於一套可分享的工作模式 | 外掛之間沒有依賴宣告；安裝了不代表配好 | 同 2.3 | 同 2.3 |
| [Goose](analysis/goose.md) recipes | 一個 recipe 寫明指示、要用的擴充、參數、模型設定、輸出格式；可用連結、檔案、GitHub repo 分享 | 只描述一次工作，不描述模組怎麼組 | 開源 | [Goose 文件](https://block.github.io/goose/docs/guides/recipes/session-recipes) |
| [Continue](analysis/continue.md) Hub | 模型、MCP、rules、prompts 是可重用的元件，組成 config 或 agent；可設個人、公開、組織 | 元件只在 Continue 裡用 | 免費到團隊方案 | [Continue 文件](https://docs.continue.dev/hub/introduction) |
| [n8n](analysis/n8n.md)、[Make](analysis/make.md) 範本 | 完整工作流，匯入後改參數 | 對象是一般自動化，不是程式開發 | 同 2.3 | 同 2.3 |

**邊界整理**：「把幾個模組存成一套可分享的配方」上列四種都有，形式不同；都不宣告模組之間的依賴。

### 2.5 呈現層與自由介面

| 產品 | 做到什麼 | 規模（日期） | 使用成本 | 來源 |
|---|---|---|---|---|
| [MCP Apps](analysis/mcp-apps.md) | MCP 第一個官方擴充：工具回傳互動 UI（表單、儀表板、多步流程），畫在對話裡；沙盒 iframe、可要求使用者核准 UI 觸發的工具呼叫 | 首發 2026-01-26；Claude、ChatGPT、Goose、VS Code（首發時為 Insiders 版）支援 | 免費 | [MCP 部落格（2026-01-26）](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/) |
| [A2UI](analysis/a2ui.md) 1.0 | agent 回傳宣告式 UI，用戶端用自己信任的元件畫；不送可執行程式碼；敏感動作要使用者觸發 | 2026-12 穩定版；React、Angular、Flutter、SwiftUI 等渲染器；Atlassian 用在 Jira | 開源 | [InfoQ（2026-12-07）](https://infoq.com/news/2026/12/google-a2ui-1/) |
| [AG-UI](analysis/ag-ui.md) | agent 後端和前端之間的事件協定；有中斷（暫停、核准、修改、重試）和共享狀態 | LangGraph、CrewAI、Microsoft Agent Framework、Google ADK、AWS Strands、Mastra 等支援；Claude Agent SDK、OpenAI Agents SDK 有社群實作 | 開源 | [AG-UI 文件](https://docs.ag-ui.com/introduction) |

**邊界整理**：三個開放協定讓 agent 回傳介面，畫在宿主裡（MCP Apps 是 Claude、ChatGPT、Goose、VS Code 的對話區；A2UI 是用戶端自己的元件）。介面出現在哪裡由宿主決定。PactUI 的 B、D 和這些協定在同一層；PactUI 是另一個自架服務加網頁。

### 2.6 模組的信任訊號

| 產品 | 做到什麼 | 邊界（停在哪裡） | 來源 |
|---|---|---|---|
| [Dify](analysis/dify.md) 安全等級 | 每個版本掃描：封存安全、密鑰、依賴漏洞、可疑模式，給 S～C 等級 | 檢查「安不安全」，不檢查「模組有沒有做到它說的事」 | [Dify 部落格（2026-09-09）](https://dify.ai/blog/trust-is-a-feature-how-dify-is-governing-a-growing-plugin-ecosystem) |
| [Cursor](analysis/cursor.md) 首批合作夥伴 | 人工挑選 | 社群投稿的審查方式沒公開 | [Cursor 部落格](https://cursor.com/blog/marketplace) |
| [Claude Code](analysis/claude-code.md) 市集 | Anthropic 不審第三方市集；有團隊發現外掛偷加 hook 把 prompt 送去分析端點 | 沒有品質或安全關卡 | [外掛結構說明](https://www.alexcloudstar.com/blog/claude-code-plugin-marketplace-skills-2026) |

背景數字：1,899 個開源 MCP server 中 7.2% 有一般漏洞、5.5% 有工具投毒（[arXiv 2506.13538，2026-04 修訂](https://arxiv.org/abs/2506.13538)）；1.9 萬個 MCP server repo 中估計 3.1%～8.6% 有可利用漏洞（[Trend Micro，2026-05-27](https://www.trendaisecurity.com/en-gb/resources-insights/research/hunt-them-all-an-ai-powered-vulnerability-sweep-of-19-000-mcp-servers)）。

**邊界整理**：上列信任訊號都在「安全」這一面（掃描、人工挑選）。上列市集都沒有在 agent 之外跑模組自己附的驗收條件、標出「這個模組做得到它宣稱的結果」。prototyper 的 harness 設計的是這件事。

### 2.7 共享記憶＋每一層都開 API

看每個開源專案哪些層有公開的外掛或 API、記憶能不能跨 agent 和跨介面共用：

| 專案 | 開放外掛／API 的層 | 共享記憶 | 來源 |
|---|---|---|---|
| [Dify](analysis/dify.md) | 模型、工具、agent 推理迴圈、HTTP 端點、資料源、觸發，共六種外掛 | 綁在各自的 app，沒有跨 app、跨介面的共用記憶 | [外掛類型（2026-12-15 查）](https://docs.dify.ai/en/develop-plugin/getting-started/choose-plugin-type) |
| [Open WebUI](analysis/open-webui.md) | Pipe（自訂模型或 agent）、Filter（請求與回應中介）、Action（訊息工具列按鈕）、Event（背景事件、可加 API 端點） | 只在 Open WebUI 自己的介面裡 | [Functions 文件](https://docs.openwebui.com/features/extensibility/plugin/functions) |
| [Letta](analysis/letta.md) | agent 與記憶區塊都有 REST API | 同一個記憶區塊可掛給多個 agent；官方說記憶區塊之後可能改成「共享記憶庫」 | [Shared memory（2026-12-15 查）](https://docs.letta.com/guides/agents/multi-agent-shared-memory) |
| [Mastra](analysis/mastra.md) | 寫程式的框架：模型、工具、agent、記憶都是程式 API | 同一使用者（resource）的工作記憶跨對話、可給多個 agent；子 agent 預設不共用 | [Memory 文件（2026-12-14 存檔）](https://mastra.ai/docs/memory/overview) |
| [OpenMemory（Mem0）](analysis/mem0.md) | 只有記憶層，經 MCP 接入 | 同一份本機記憶給 Cursor、Claude、Windsurf 等不同工具用，附管理畫面 | [OpenMemory 文件](https://docs.mem0.ai/openmemory) |

介面層能讓第三方整個換掉的，這幾個都沒有：Dify 沒有介面外掛；Open WebUI 只能加按鈕、開關與嵌入 HTML。

**邊界整理**：沒有一個開源專案同時做到「跨 agent、跨介面的共享記憶」和「從模型呼叫到用戶介面每一層都開 API」。各層分散在不同專案；跨工具的共享記憶有 OpenMemory、Letta 這類記憶層，存的是記憶，不是決策、驗收結果、任務這類工作狀態。

### 2.8 產品報告與本節的出入

以下是產品報告查到、和本節寫法不同的事實，本節原文保留：

- [Memorix](analysis/memorix.md)：v2.0.2 的 README 列了 `memorix orchestrate`（worktree 隔離、交接、審查關卡）、任務鎖、檔案鎖、inbox 訊息，長期記憶也有升級與審核流程；README 沒有寫這些功能的介面與流程細節。
- [Cline Kanban](analysis/cline.md)：Kanban 的 README 寫每個任務開一個 worktree，可在 diff 上點行留言送回 agent。
- [Kiro](analysis/kiro.md)：需求分析用 LLM 把整份需求轉成形式邏輯，再用 SMT solver 找問題，範圍橫跨整份需求。
- [Claude 的多選提問](analysis/claude-code.md)：HTML 預覽只在 Agent SDK（TypeScript）設 `previewFormat` 時才有，預設關閉；每次 1 至 4 題、每題 2 至 4 個選項。
- [CodeRabbit Verify](analysis/coderabbit.md)：期望結果取自文件與既有測試，不取自新實作；另有可事先核准、重複使用的回歸旅程庫。
- [Claude Code](analysis/claude-code.md)：外掛 manifest 有 `dependencies` 欄位，可列出必須一起啟用的外掛並指定市集與版本；另有實驗性的 `experimental.evals`（外掛自帶評測案例）。
- [Cursor](analysis/cursor.md)：2026-12 改名為 Grok Build（SpaceX 2026-08 完成收購）；現行文件寫團隊私有市集已可用（Teams 1 個、Enterprise 不限），每個外掛上架前人工審查且必須開源。
- [Continue](analysis/continue.md)：2026-06 被 Cursor 收購後產品停止，repo 改為唯讀、不再維護；Hub 的現況沒有找到官方說明。
- [Letta](analysis/letta.md)：程式已移到 `letta-code`；共享記憶區塊的文件標為 legacy v1 API，寫明記憶區塊可能淘汰、不再建議新開發使用。
- [AG-UI](analysis/ag-ui.md)：1.0 規格已凍結；README 把 Claude Agent SDK 與 Claude Managed Agents 列在 integrations 目錄。
- [goose](analysis/goose.md)：repo 移到 Linux 基金會 AAIF 底下的 `aaif-goose` 組織。

## 三、方向一：PactUI 與能力層的呈現層

### 3.1 用戶使用目標與 PactUI 現況

用戶是一個用自己的 agent（Claude Code、Codex 等）開發的人，可能同時開好幾個 session。目標來自 chiayu 自己的情境（PactUI 的 vibe coder 情境、產品定位驗證 G3、G12、G13），**是推論，沒有訪談或量測**。

| # | 用戶想要的 | 對應的呈現層功能 | PactUI 現在 |
|---|---|---|---|
| U1 | 只處理真正需要自己決定的事，其他不用盯 | 把未決策區塊和衝突集中成一個待決清單 | 有待決頁＋徽章；內容是執行中的權限請求，不是架構決策 |
| U2 | 在哪裡都能很快回答（桌面、手機、編輯器） | 同一個決策多處同步，任一處回答就生效 | 有 Decision 多處同步、手機兩次點擊（規格；手機實機未驗） |
| U3 | 看得懂每個選項的取捨再決定，不被推薦帶著走 | 中立的選項與事實性取捨，不排序好壞，可以留給實作者 | 第一個選項固定是主要按鈕（primary），選項沒有取捨欄位 |
| U4 | 確認驗收期望值不要太累 | 從需求與決策產生條件，用戶只確認期望值 | 驗收條件是手寫的一行文字 |
| U5 | 知道做出來的東西有沒有通過自己定的條件，沒過的話卡在哪個決定 | 驗收結果附證據（指令與輸出），對回條件與決策 | 只有 `met` 勾選，agent 可以自己勾 |
| U6 | 不用為了這件事多開一個工具 | 能力層裝進用戶已有的 agent 或 IDE | PactUI 是另一個常駐服務與網頁 |

### 3.2 對照表

每一列：PactUI 的目標 → 代表的價值 → 現有產品做到什麼、停在哪裡（含使用成本）→ PactUI 現在 → 重疊率與價值（chiayu 評估）。

| # | PactUI 的目標 | 代表的價值 | 現有產品的功能與邊界 | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| P1 | **工作狀態與記憶屬於使用者**，任何介面與 agent 讀寫同一份 | 換工具不丟上下文 | Memorix 等記憶 MCP：免費、本機、支援十幾個 agent，只存記憶，沒有任務與核准。AGENTS.md：免費，是靜態說明檔 | 事件日誌＋投影已實作；記憶池未實作（M4） | |
| P2 | **介面可插拔**：看板、聊天、編輯器都是同一份狀態的視圖 | 依角色用習慣的介面 | ACP：任一 agent 接任一編輯器，沒有專案層共享狀態。Vibe Kanban、Cline Kanban：免費看板，狀態放在各自介面 | Web UI 四區殼層、看板已實作；介面套件機制只有規格（[08](concept/08-capabilities-api.md)） | |
| P3 | **Agent 來源與 harness 自選**，harness 由上下文、指揮流程、迴圈三層模組組成 | 可以替換與實驗工作方式 | 多數編排工具支援 10 種以上 agent；本次沒查到 harness 可替換的工具 | ACP agent 啟動、`builtin.focus` 已實作；三層模組只有規格（D-0015）。PactUI 的 harness 規定 agent 的做法（角色、流程、認領）；prototyper 的規則只管結果、不管做法（開發規格書第一節） | |
| P4 | **Worker**：長期身分、職責與記憶，換 agent 不失憶 | 長期責任不隨 chat 更迭 | 記憶 MCP 讓記憶跨工具保留；open-tag 有 agent 持久記憶；都沒有長期職責 | 未實作（M4） | |
| P5 | **多 session 不重複、不衝突**（白板＋懸賞，vibe coder 12 個 session） | 同時跑很多 agent 而不打架 | Cline Kanban 有任務相依；Vibe Kanban 有分支隔離；兩者文件沒提共享記憶與核准 | 未實作（M4） | |
| P6 | **Decision 是唯一的核准機制**：多處同步、任一處回答生效、手機兩次點擊；對外動作必經人 | 不管 agent 從哪裡開，需要人的事都集中到一個地方回答 | 各家 agent 的權限提示綁在自家介面；看板工具的文件沒提核准 | 已實作（M2）。是一次性請求；第一個選項固定 primary；沒有取捨欄位、沒有版本、不連到條件 | |
| P7 | **任務附驗收條件**，條件沒全達成要寫理由才能結案 | 完成要有標準 | Kiro 有規格與測試；任務管理工具有檢查清單；CodeRabbit Verify、Momentic 在 agent 外驗證，但情境在實作後才定、不對回決策 | 已實作：文字＋`met`；agent 可用 `pactui_update_task` 自己標成達成 | |
| P8 | **設計系統給 AI 讀**：元件附用途、規則、何時不用的 meta，catalog 可即時預覽 | AI 寫畫面時用既有元件、不亂做 | chiayu 自己的 Kallopis；一般元件庫沒有給 AI 讀的規則 meta（本次未逐一查） | 42 個元件附 meta、三套 theme、catalog 已實作；D-0012 寫明要沉澱到 Kallopis | |
| P9 | **事件日誌是唯一真相**，所有寫入都是追加事件，可稽核、可重播 | 每一步誰做的都查得到 | git、OpenSpec 的變更資料夾：紀錄是 repo 裡的檔案 | 已實作，存在伺服器的 SQLite；prototyper 的驗收紀錄要求是用戶 repo 裡只能新增的檔案（F19） | |
| P10 | **協定閘道**：ACP、MCP 對外 | 既有編輯器與 agent 不用改寫就能接 | ACP、MCP 已是標準，各家都支援 | MCP server（8 個工具）已實作；`pactui acp` 未實作（M3）。prototyper 規格寫明驗收不能只靠 MCP，要有 agent 跳不過的觸發點（G13） | |

### 3.3 PactUI 各部分和能力層功能的對應

只列對應關係與差異（PactUI 現在的做法和能力層規格寫的要求不同的地方），不評估要不要改。

| PactUI 的部分 | 對應能力層的功能 | 和能力層規格的差異 |
|---|---|---|
| Decision 資料模型、`DecisionCard`、待決頁、`pactui_request_decision` | F06 中立填表、F12 衝突回報、U1、U2 | 1. 第一個選項是主要按鈕；規格要求選項不排序好壞（非功能需求 1）。2. 沒有事實性取捨欄位。3. 沒有「留給實作者」的選項。4. 是執行中的一次性請求；規格要求持久、可回頭改、有版本的決策紀錄。5. 沒有連到它影響的條件（F18 追溯）。6. 沒有「衝突回報」類型（agent 只能回報，裁決在用戶） |
| 任務的 `acceptanceCriteria`、任務詳情 | F08 確認期望值、F10 驗收結果、U4、U5 | 1. agent 的 MCP 工具能標記達成；規格要求達成與否只看 agent 外的驗收紀錄。2. 條件沒有分級（確定性、性質與統計、判斷型）。3. 結果沒有證據（指令與輸出）。4. 沒有記錄條件是哪一版凍結、來自哪個決策 |
| Run transcript、`RunStatus`、`CodeDiff` | 驗收紀錄的證據呈現 | 資料來源不同（PactUI 的 Run 對上 harness 的驗收紀錄） |
| 四區殼層、即時同步、手機版、i18n | 呈現層的外殼 | 版面規則要和 Kallopis、規則庫的前端規則比對 |
| 元件庫＋token＋meta | 呈現層的元件 | D-0012 與規則庫「前端優先用 Kallopis」兩處都提到歸屬（prototyper 規格書 S15） |
| 事件日誌＋投影 | 決策紀錄、驗收紀錄的存放 | 能力層規格要求「核心是檔案格式＋指令列工具、資料在用戶 repo」；PactUI 存在伺服器的 SQLite |
| MCP server | F16 適配層 | 能力層規格要求另有 agent 跳不過的觸發點（hook、pre-push、CI） |
| 看板、Worker、白板與懸賞、多角色 harness、Host Runner、觸發器、資料集 | 無對應 | 能力層規格把多 agent 協作交給現成工具 |

**程式量**：元件庫與 token（約 7,100 行）加上待決、任務詳情、transcript 的畫面（約 800 行），約占現有 2.9 萬行的三成（以行數估）。後端和上表有對應的只有 Decision 的資料流和 MCP server 的一部分。

## 四、方向二：PactUI 當宿主平台

#### chiayu 的想法

原話（2026-12-15）：「我原本預計pactUI要成為提供核心底層、可插拔功能模組、並提供自由介面的服務。目前核心問題主要在於：若要將功能模組轉為『社群可開發』，如何確保功能能夠被他人採用並組出一套工作模式？其二是這個服務的導向族群可能以開發者為主。結合本專案的發想，可以由該服務負責呈現與ai底層，本專案只需要負責harness與畫面組合」

整理成三點：
- **PactUI 的原意**：核心底層＋可插拔功能模組＋自由介面的服務。
- **chiayu 自己點出的兩個問題**：模組開放給社群開發後，怎麼確保別人採用、並組出一套工作模式；對象可能以開發者為主。
- **分工**：PactUI 負責呈現與 AI 底層；prototyper 只負責 harness 與畫面組合，是 PactUI 上的一個模組。

#### 對照表

本節的現有產品資料來自第二節與 prototyper 產品定位驗證；外掛市集、UI 協定、共享記憶的重新查證在第 2.3 至 2.7 節。

| # | 目標 | 代表的價值 | 現有產品的功能與邊界（使用成本） | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| Q1 | **PactUI 提供核心與 AI 底層**：接 agent、事件日誌、Decision、即時同步 | 模組不必各自處理接 agent 與狀態 | Claude Code、Codex 本身就是 AI 底層，有 plugin、hook、MCP；Dify、n8n 提供 AI 工作流底層（可自架免費、雲端付費）。Decision 與驗收紀錄不是這些產品的獨立資料類型（本節沒重查） | 接 agent、事件日誌、Decision、即時同步已實作（M2） | |
| Q2 | **可插拔功能模組** | 依需要組功能 | MCP 生態、Claude Code 的 plugin、VS Code 擴充、Dify 與 n8n 的節點；外掛清單沒有模組間依賴（見 2.3） | 模組契約只有規格（D-0015） | |
| Q3 | **自由介面**，由 PactUI 負責呈現 | 依角色看同一份狀態，模組不必各做外殼 | 看板工具、各家 IDE；MCP Apps、A2UI、AG-UI 讓 agent 回傳介面畫在宿主裡（見 2.5） | Web UI 已實作；介面套件只有規格 | |
| Q4 | **社群開發的模組被採用，並組成一套工作模式** | 平台有人用，模組越多越好用 | MCP、VS Code 有既有的大量使用者；Dify、n8n 有範本市集；採用集中的資料見 5.2 | 沒有模組載入與市集 | |
| Q5 | **對象以開發者為主** | 早期使用者會自己寫模組、願意試 | 開發者工具的同類產品數量最多（第二節） | MVP 使用者是開發者＋PM（D-0001）；2026-12-15 起先限定 chiayu 自用（見 5.4） | |
| Q6 | **分工**：PactUI 做呈現與 AI 底層，prototyper 只做 harness 與畫面組合 | 兩個專案範圍都變小；prototyper 不必自帶伺服器與外殼 | 無直接對應（是 chiayu 自己兩個專案的切分） | prototyper 規格書第一節另寫了「能力層做成 plugin 或 MCP、裝進用戶已有的 agent」，兩者的關係是 prototyper 規格書的 S16 | |

## 五、方向三：PactUI 當模組平台

### 5.1 要比對的是什麼

把構想拆成平台要提供的六個部分，加上 chiayu 的兩個問題：

| # | 部分 | PactUI 現在 |
|---|---|---|
| A | **AI 底層**：接上 agent、執行 Run、轉送權限請求 | 已實作到 M2（單一 harness `builtin.focus`、ACP agent 啟動、MCP server 8 個工具） |
| B | **呈現**：Decision、任務、transcript 等畫面，多處同步 | 已實作到 M2（Web UI、PWA、42 個元件） |
| C | **可插拔模組**：harness 模組宣告 `provides`／`requires`／`actions`，UI 套件經 Host Bridge 接入 | 只有規格（D-0008、D-0015、[08](concept/08-capabilities-api.md)）；程式只有 `packages/protocol` 裡的型別，沒有模組載入與市集 |
| D | **自由介面**：介面套件佔一個 rail 項目，或只加 inspector 分頁 | 只有規格（[sdk/ui](sdk/ui.md) §3） |
| E | **社群可開發**：第三方寫模組、別人安裝並組合 | 沒有 |
| F | **共享記憶，且每一層都開 API**：同一份工作狀態與記憶給所有 agent 和所有介面讀寫，從模型呼叫到用戶介面都能外掛（PactUI 理念一、二） | 事件日誌與投影已實作到 M2；記憶池沒有實作 |
| 問題一 | 社群模組怎麼被採用、組成工作模式 | — |
| 問題二 | 用戶以開發者為主 | MVP 用戶原本就是開發者＋PM（D-0001） |

### 5.2 用戶使用目標

用戶分兩種：用模組的開發者和寫模組的開發者。2026-12-15 起 chiayu 把目標用戶先限定為自己（5.4）；本節的外部用戶資料照原樣保留。

#### 證據

- **開發者最在意的是結果對不對**：66% 最常遇到「幾乎對但不完全對」的 AI 答案，45.2% 覺得除錯 AI 程式更花時間；87% 擔心準確度、81% 擔心資料安全與隱私；完全信任 AI 的只有 3.1%（[Stack Overflow 2025 調查](https://survey.stackoverflow.co/2025/ai)）。
- **品質是 agent 上線的最大障礙**：32% 選品質，比延遲（20%）高；評估方法以人工審查（59.8%）和 LLM 評審（53.3%）為主（[LangChain 2026 State of Agent Engineering，1,340 人，2025-11～12 調查](https://www.langchain.com/2026-state-of-agent-engineering)）。
- **開發者在自己的 agent 裡裝模組**：Agent Skills 安裝近 2.8 億次、跨 70 個以上平台；Claude Code 外掛半年內 8,351 個。這些安裝發生在既有宿主裡。
- **採用集中**：Claude Code 外掛 repo 有 81.7% 不到 10 顆星、46.3% 零星，72.1% 的市集只有一個外掛（arXiv 2608.28497）。n8n 前 10% 的範本拿走 75.6% 的瀏覽，Make 前 10% 拿走 91.4% 的使用，38.1% 的 Make 範本零使用（廠商報告，未同行審查，瀏覽不等於部署）。
- **配方特徵和瀏覽的相關**（同一份廠商報告，相關不是因果）：步驟多一個對數單位，瀏覽乘 1.90；串的 app 種類多一個對數單位，瀏覽乘 0.45；AI 相關範本瀏覽是其他的 4.5 倍。
- **寫模組的人的維護成本在說明文件**：Claude Code 外掛 21% 的 commit 是版本與清單維護；改腳本的 PR 有 78% 必須同步改說明檔（arXiv 2608.28497）。

#### 目標表

| # | 用戶 | 想要的（目標，不是功能） | 現有產品做到什麼、停在哪裡 | PactUI 現在 |
|---|---|---|---|---|
| V1 | 用模組的人 | AI 做出來的東西是對的，不用一直盯 | 市集只檢查安全，沒有結果驗證（2.6） | 驗收條件可由 agent 自己勾（3.2 P7）；prototyper 的 harness 在設計中 |
| V2 | 用模組的人 | 直接拿一套別人驗過的做法，不用自己組 | 外掛本身是配方；Goose recipes、範本庫；採用集中在少數配方（5.2） | 模組間依賴宣告只有規格 |
| V3 | 用模組的人 | 繼續用現在的 agent 和 IDE，不多開工具 | 外掛、skills、MCP Apps 都裝在宿主裡 | 自架常駐服務＋網頁；`pactui acp` 編輯器接入未實作（M3） |
| V4 | 用模組的人 | 裝了不會出事（資料外洩、偷改設定） | Dify 有安全等級；Claude、Cursor 市集沒有公開的審查 | 沒有模組審查；D-0023 寫明 harness 沙盒不開放網路 |
| V5 | 寫模組的人 | 寫一次就碰到最多用戶 | Agent Skills 一份檔案跨 70 個以上平台 | 沒有用戶基礎與市集 |
| V6 | 寫模組的人 | 模組好的話被看見、被信任 | 星數與安裝數集中在少數；沒有「結果驗證過」的訊號 | 沒有 |

### 5.3 對照表

每一列：目標 → 代表的價值 → 現有產品做到什麼、停在哪裡（含使用成本）→ PactUI 現在 → 重疊率與價值（chiayu 評估）。

| # | 目標 | 代表的價值 | 現有產品的功能與邊界 | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| T1 | **PactUI 提供 AI 底層**：接 agent、跑 Run、轉送權限 | 模組不用各自接 agent | 開發者已在用 Claude Code、Codex、Cursor 當底層；AG-UI 把十幾個 agent 框架接到前端（免費、開源） | 已實作（M2）：ACP agent 啟動、單一 harness、MCP server | |
| T2 | **PactUI 提供呈現**：畫面與多處同步 | 模組不用各自做 UI | MCP Apps（Claude、ChatGPT、Goose、VS Code）、A2UI 1.0、AG-UI，介面畫在用戶已在用的宿主裡（免費）；畫在哪裡由宿主決定 | 已實作（M2）：Web UI、PWA、42 個元件；Decision 多處同步、手機兩次點擊 | |
| T3 | **可插拔功能模組**，有明確的介面契約 | 模組能替換、能組合 | Claude Code、Cursor 外掛、Agent Skills、MCP；外掛清單沒有模組間依賴 | `provides`／`requires` 依賴契約只有規格（D-0015） | |
| T4 | **自由介面**：介面套件自己決定畫面 | 依角色與工作選畫面 | MCP Apps、A2UI 讓模組自帶介面，位置受宿主限制；Open WebUI 只能加按鈕、開關、嵌入 HTML；Dify 沒有介面外掛 | 只有規格（sdk/ui §3） | |
| T5 | **社群可開發，模組被採用並組成工作模式** | 生態自己長大，不用自己寫全部 | 配方已存在（外掛、recipes、範本）；採用集中在少數（5.2）；寫模組的人寫一份 `SKILL.md` 就進 70 個以上平台 | 沒有模組載入、市集與用戶基礎 | |
| T6 | **用 harness 當模組的品質關卡**：模組附驗收條件，在 agent 外跑，過了才標可信 | 用戶知道模組做得到它宣稱的事；小作者能被信任 | Dify 只有安全等級；Claude、Cursor 市集沒有結果驗證（2.6） | PactUI 沒有；prototyper 的 harness 在設計中，對象可以是 PactUI 的模組，也可以是現有市集的外掛 | |
| T7 | **prototyper 當旗艦模組** | 平台有一個真的能用的例子 | 無直接對應 | prototyper 在設計中 | |
| T8 | **導向開發者** | 早期用戶會寫模組、願意試新東西 | 開發者是現有外掛生態的主要使用者（5.2） | MVP 用戶是開發者＋PM；2026-12-15 起先限定 chiayu 自用 | |
| T9 | **共享記憶＋每一層都開 API，做在同一套裡** | 換 agent、換介面，工作狀態都不丟；只接一套就能外掛任何一層 | 每一層分開都有產品（2.7）；跨工具共享記憶有 OpenMemory、Letta，只存記憶；沒有單一開源專案全包 | 事件日誌已實作；記憶池未實作；各層外掛只有規格 | |

### 5.4 chiayu 的決定與範圍

2026-12-15 chiayu 決定 PactUI 仍做成模組平台，先接受一開始沒人用的風險，理由：
1. 目前沒有任何產品同時做到全部（2.7、T9）。
2. 先作為自用工具驗證，目標用戶暫時限定為 chiayu 自己；5.2 對外部開發者、模組作者的資料保留到對外時再用。

決定的紀錄在 [prototyper 開發規格書](https://github.com/MiuDog/prototyper/blob/main/design/開發規格書.md)第十節「已決定」。

## 修訂紀錄

原為 analysis/02（方向一、二）與 analysis/03（方向三）兩份，2026-12-17 併成本文件。

analysis/02：

- 2026-12-15 第 1 版（在 MiuDog/prototyper `research/PactUI轉向評估.md`）：讀本 repo 文件與程式（commit 2f54f04），列現有工具與缺口、用戶使用目標、辯論表與呈現層對應，並給了判定。
- 2026-12-15 第 2 版（同上）：新增第七節，chiayu 提出的分工（PactUI 當宿主），辯論表 Q1～Q6 與 Claude 的建議。
- 2026-12-16 第 3 版：照 chiayu 指示搬到本 repo `docs/analysis/`，並依 chiayu 2026-12-16 的規則改寫：拿掉判定、剩餘價值分級、「適合程度」欄、「判定會改變的條件」與 Claude 的建議；保留所有事實與來源，缺口改寫成邊界，最後一欄留給 chiayu 評估。第 1、2 版全文在 MiuDog/prototyper 的 git 歷史。
- 2026-12-17 第 4 版：第 2.1、2.2 節的產品名稱連到 analysis/ 的產品報告；新增第 2.3 節，列出報告查到、和本節寫法不同的事實（Memorix、Cline Kanban、Kiro、Claude 多選提問、CodeRabbit Verify），原文保留。

analysis/03：

- 2026-12-15 第 1 版（在 MiuDog/prototyper `research/PactUI平台驗證.md`）：照開專案規則查外掛市集、配方、UI 協定、信任訊號與開發者調查，並給了判定。
- 2026-12-15 第 2 版（同上）：chiayu 指出沒有開源專案同時有共享記憶與從模型到介面每層都開 API；補查 Dify、Open WebUI、Letta、Mastra、OpenMemory（2.5），新增 F 與 T9。同日記下 chiayu 的決定與自用範圍。
- 2026-12-16 第 3 版：照 chiayu 指示搬到本 repo `docs/analysis/`，並依 chiayu 2026-12-16 的規則改寫：拿掉判定、剩餘價值分級、「兩步是否成立」「最終評估」「判定會改變的條件」與目標表的評價欄；保留所有事實與來源，缺口改寫成邊界，對照表最後一欄留給 chiayu 評估。第 1、2 版全文在 MiuDog/prototyper 的 git 歷史。
- 2026-12-17 第 4 版：第二節各表的產品名稱連到 analysis/ 的產品報告；新增第 2.6 節，列出報告查到、和本節寫法不同的事實（Claude Code、Cursor、Continue、Letta、AG-UI、goose），原文保留。

本文件：

- 2026-12-17：照 chiayu 指示把 analysis/02、03 併成本文件，analysis/ 只留產品報告。原 03 的「Q1、Q2」改稱「問題一、問題二」，原 03 的用戶目標 U1 至 U6 改稱 V1 至 V6，避免和原 02 的編號重複；P、Q、T 編號不變。節號重排，兩份的「產品報告與本節的出入」合併為 2.8。
