# PactUI 當模組平台：現有產品的功能與能力邊界

> 狀態：第 3 版，2026-12-16。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列現有產品的功能與能力邊界（做到什麼、停在哪裡、使用成本、來源與日期），和 PactUI 現在的狀態並排。重疊率與價值由 chiayu 評估，對照表最後一欄留給 chiayu 填。
> 用途：chiayu 的開專案規則（規則庫 `process/1-requirements/project-start.md`）要先列舉現有工具分析差異和缺口、再分析用戶使用目標。本文件第二節、第三節是這兩步的材料；兩步成不成立由 chiayu 判斷。
> 範圍：chiayu 2026-12-15 的構想：PactUI 提供核心底層（AI 底層＋呈現）、可插拔的功能模組、自由介面，功能模組由社群開發，主要用戶是開發者；prototyper 只負責 harness 與畫面組合，是跑在 PactUI 上的第一個模組。chiayu 自己提的兩個問題：社群模組怎麼被別人採用並組成一套工作模式；用戶以開發者為主是否可行。
> 依據：本 repo（commit 2f54f04）的文件與程式（沒有改動）、[02 PactUI 與能力層的呈現層](02-capability-layer-boundaries.md)；現有產品 2026-12-15 查證，來源附日期。沒有訪談或量測，用戶目標是依公開調查與市集資料的推論。

## 一、要比對的是什麼

把構想拆成平台要提供的六個部分，加上 chiayu 的兩個問題：

| # | 部分 | PactUI 現在 |
|---|---|---|
| A | **AI 底層**：接上 agent、執行 Run、轉送權限請求 | 已實作到 M2（單一 harness `builtin.focus`、ACP agent 啟動、MCP server 8 個工具） |
| B | **呈現**：Decision、任務、transcript 等畫面，多處同步 | 已實作到 M2（Web UI、PWA、42 個元件） |
| C | **可插拔模組**：harness 模組宣告 `provides`／`requires`／`actions`，UI 套件經 Host Bridge 接入 | 只有規格（D-0008、D-0015、[08](../08-capabilities-api.md)）；程式只有 `packages/protocol` 裡的型別，沒有模組載入與市集 |
| D | **自由介面**：介面套件佔一個 rail 項目，或只加 inspector 分頁 | 只有規格（[sdk/ui](../sdk/ui.md) §3） |
| E | **社群可開發**：第三方寫模組、別人安裝並組合 | 沒有 |
| F | **共享記憶，且每一層都開 API**：同一份工作狀態與記憶給所有 agent 和所有介面讀寫，從模型呼叫到用戶介面都能外掛（PactUI 理念一、二） | 事件日誌與投影已實作到 M2；記憶池沒有實作 |
| Q1 | 社群模組怎麼被採用、組成工作模式 | — |
| Q2 | 用戶以開發者為主 | MVP 用戶原本就是開發者＋PM（D-0001） |

## 二、現有產品的功能與能力邊界

### 2.1 模組的發佈與安裝：外掛市集與標準

| 產品 | 做到什麼 | 規模（日期） | 使用成本 | 來源 |
|---|---|---|---|---|
| Claude Code plugins | 一個外掛＝skills＋MCP server＋hooks＋commands＋subagents 打包；任何 git repo 放一個 `marketplace.json` 就是市集，團隊可用私有 repo | 2,018 個市集、8,351 個外掛、7.8 萬次相關 commit；每月 commit 從 2025-10 的 2,923 增到 2026-03 的 25,618（論文，資料到 2026-03） | 隨 Claude 訂閱，外掛本身多半免費；Anthropic 不審第三方市集 | [Claude Code 外掛市集實證研究（arXiv 2608.28497）](https://arxiv.org/pdf/2608.28497)；[外掛結構說明（2026-10-22 更新）](https://www.alexcloudstar.com/blog/claude-code-plugin-marketplace-skills-2026) |
| Cursor Marketplace | 外掛打包 skills、subagents、MCP、hooks、rules；首批由合作夥伴提供，社群可投稿；團隊私有市集「即將推出」 | 首發 2026-02-17 | 隨 Cursor 方案 | [Cursor 部落格（2026-02-17）](https://cursor.com/blog/marketplace) |
| Agent Skills 開放標準 | `SKILL.md` 一份寫好，多個 agent 都能用；2026-10-22 捐給 Linux 基金會底下的 AAIF | 70 個以上平台採用（含 ChatGPT、Cursor、GitHub Copilot、VS Code），已發佈 100 萬個 skill、安裝近 2.8 億次 | 免費 | [Anthropic（2026-10-22）](https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation) |
| MCP 登錄處（官方、PulseMCP、Smithery、mcp.so） | 工具與資料連接的標準 | 約 9,400 個不重複的 server（2026-04 中，跨登錄處估計） | 免費 | [Digital Applied H1 回顧（2026-05）](https://www.digitalapplied.com/blog/mcp-ecosystem-h1-2026-retrospective-adoption-data-points) |
| Dify Marketplace | 工作流平台的外掛市集；上架前本機檢查、CI、人工審核；每個版本給 S～C 安全等級 | 928 個外掛，其中 263 個官方標記、約 99 個有人積極維護（2026-07-31 快照） | 雲端 Sandbox 免費、Professional 每年 590 美元、Team 每年 1,590 美元；自架社群版免費但限單一 workspace | [Dify 部落格（2026-09-09）](https://dify.ai/blog/trust-is-a-feature-how-dify-is-governing-a-growing-plugin-ecosystem)；[價目（2026-12-14 存檔）](https://dify.ai/pricing) |
| n8n、Make 範本庫 | 現成工作流範本，一鍵匯入 | n8n＋Make 共約 2.7 萬個範本（2026-08 報告） | n8n 雲端每月 20／50 歐元起；自架社群版免費，但授權禁止做成競品或代管服務 | [範本採用報告（2026-08-17，廠商報告）](https://www.neura.market/ai-and-ml-research-papers/what-builders-publish-and-what-gets-used-26822-workflow-templates)；[n8n 價格拆解（2026）](https://dev.to/beton/n8n-pricing-teardown-2026-4oa) |

**邊界整理**：模組的打包、發佈、安裝已有多個免費標準與市集，Agent Skills 跨 70 個以上平台。上列外掛清單都沒有「模組之間的依賴」宣告；PactUI 的 `provides`／`requires` 有，但只在規格。

### 2.2 工作模式：配方與組合

| 產品 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 |
|---|---|---|---|---|
| Claude Code／Cursor 外掛 | 一個外掛本身就是一組 skills＋MCP＋hooks＋agents，等於一套可分享的工作模式 | 外掛之間沒有依賴宣告；安裝了不代表配好 | 同 2.1 | 同 2.1 |
| Goose recipes | 一個 recipe 寫明指示、要用的擴充、參數、模型設定、輸出格式；可用連結、檔案、GitHub repo 分享 | 只描述一次工作，不描述模組怎麼組 | 開源 | [Goose 文件](https://block.github.io/goose/docs/guides/recipes/session-recipes) |
| Continue Hub | 模型、MCP、rules、prompts 是可重用的元件，組成 config 或 agent；可設個人、公開、組織 | 元件只在 Continue 裡用 | 免費到團隊方案 | [Continue 文件](https://docs.continue.dev/hub/introduction) |
| n8n、Make 範本 | 完整工作流，匯入後改參數 | 對象是一般自動化，不是程式開發 | 同 2.1 | 同 2.1 |

**邊界整理**：「把幾個模組存成一套可分享的配方」上列四種都有，形式不同；都不宣告模組之間的依賴。

### 2.3 呈現層與自由介面

| 產品 | 做到什麼 | 規模（日期） | 使用成本 | 來源 |
|---|---|---|---|---|
| MCP Apps | MCP 第一個官方擴充：工具回傳互動 UI（表單、儀表板、多步流程），畫在對話裡；沙盒 iframe、可要求使用者核准 UI 觸發的工具呼叫 | 首發 2026-01-26；Claude、ChatGPT、Goose、VS Code（首發時為 Insiders 版）支援 | 免費 | [MCP 部落格（2026-01-26）](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/) |
| A2UI 1.0 | agent 回傳宣告式 UI，用戶端用自己信任的元件畫；不送可執行程式碼；敏感動作要使用者觸發 | 2026-12 穩定版；React、Angular、Flutter、SwiftUI 等渲染器；Atlassian 用在 Jira | 開源 | [InfoQ（2026-12-07）](https://infoq.com/news/2026/12/google-a2ui-1/) |
| AG-UI | agent 後端和前端之間的事件協定；有中斷（暫停、核准、修改、重試）和共享狀態 | LangGraph、CrewAI、Microsoft Agent Framework、Google ADK、AWS Strands、Mastra 等支援；Claude Agent SDK、OpenAI Agents SDK 有社群實作 | 開源 | [AG-UI 文件](https://docs.ag-ui.com/introduction) |

**邊界整理**：三個開放協定讓 agent 回傳介面，畫在宿主裡（MCP Apps 是 Claude、ChatGPT、Goose、VS Code 的對話區；A2UI 是用戶端自己的元件）。介面出現在哪裡由宿主決定。PactUI 的 B、D 和這些協定在同一層；PactUI 是另一個自架服務加網頁。

### 2.4 模組的信任訊號

| 產品 | 做到什麼 | 邊界（停在哪裡） | 來源 |
|---|---|---|---|
| Dify 安全等級 | 每個版本掃描：封存安全、密鑰、依賴漏洞、可疑模式，給 S～C 等級 | 檢查「安不安全」，不檢查「模組有沒有做到它說的事」 | [Dify 部落格（2026-09-09）](https://dify.ai/blog/trust-is-a-feature-how-dify-is-governing-a-growing-plugin-ecosystem) |
| Cursor 首批合作夥伴 | 人工挑選 | 社群投稿的審查方式沒公開 | [Cursor 部落格](https://cursor.com/blog/marketplace) |
| Claude Code 市集 | Anthropic 不審第三方市集；有團隊發現外掛偷加 hook 把 prompt 送去分析端點 | 沒有品質或安全關卡 | [外掛結構說明](https://www.alexcloudstar.com/blog/claude-code-plugin-marketplace-skills-2026) |

背景數字：1,899 個開源 MCP server 中 7.2% 有一般漏洞、5.5% 有工具投毒（[arXiv 2506.13538，2026-04 修訂](https://arxiv.org/abs/2506.13538)）；1.9 萬個 MCP server repo 中估計 3.1%～8.6% 有可利用漏洞（[Trend Micro，2026-05-27](https://www.trendaisecurity.com/en-gb/resources-insights/research/hunt-them-all-an-ai-powered-vulnerability-sweep-of-19-000-mcp-servers)）。

**邊界整理**：上列信任訊號都在「安全」這一面（掃描、人工挑選）。上列市集都沒有在 agent 之外跑模組自己附的驗收條件、標出「這個模組做得到它宣稱的結果」。prototyper 的 harness 設計的是這件事。

### 2.5 共享記憶＋每一層都開 API

看每個開源專案哪些層有公開的外掛或 API、記憶能不能跨 agent 和跨介面共用：

| 專案 | 開放外掛／API 的層 | 共享記憶 | 來源 |
|---|---|---|---|
| Dify | 模型、工具、agent 推理迴圈、HTTP 端點、資料源、觸發，共六種外掛 | 綁在各自的 app，沒有跨 app、跨介面的共用記憶 | [外掛類型（2026-12-15 查）](https://docs.dify.ai/en/develop-plugin/getting-started/choose-plugin-type) |
| Open WebUI | Pipe（自訂模型或 agent）、Filter（請求與回應中介）、Action（訊息工具列按鈕）、Event（背景事件、可加 API 端點） | 只在 Open WebUI 自己的介面裡 | [Functions 文件](https://docs.openwebui.com/features/extensibility/plugin/functions) |
| Letta | agent 與記憶區塊都有 REST API | 同一個記憶區塊可掛給多個 agent；官方說記憶區塊之後可能改成「共享記憶庫」 | [Shared memory（2026-12-15 查）](https://docs.letta.com/guides/agents/multi-agent-shared-memory) |
| Mastra | 寫程式的框架：模型、工具、agent、記憶都是程式 API | 同一使用者（resource）的工作記憶跨對話、可給多個 agent；子 agent 預設不共用 | [Memory 文件（2026-12-14 存檔）](https://mastra.ai/docs/memory/overview) |
| OpenMemory（Mem0） | 只有記憶層，經 MCP 接入 | 同一份本機記憶給 Cursor、Claude、Windsurf 等不同工具用，附管理畫面 | [OpenMemory 文件](https://docs.mem0.ai/openmemory) |

介面層能讓第三方整個換掉的，這幾個都沒有：Dify 沒有介面外掛；Open WebUI 只能加按鈕、開關與嵌入 HTML。

**邊界整理**：沒有一個開源專案同時做到「跨 agent、跨介面的共享記憶」和「從模型呼叫到用戶介面每一層都開 API」。各層分散在不同專案；跨工具的共享記憶有 OpenMemory、Letta 這類記憶層，存的是記憶，不是決策、驗收結果、任務這類工作狀態。

## 三、用戶使用目標

用戶分兩種：用模組的開發者和寫模組的開發者。2026-12-15 起 chiayu 把目標用戶先限定為自己（第五節）；本節的外部用戶資料照原樣保留。

### 3.1 證據

- **開發者最在意的是結果對不對**：66% 最常遇到「幾乎對但不完全對」的 AI 答案，45.2% 覺得除錯 AI 程式更花時間；87% 擔心準確度、81% 擔心資料安全與隱私；完全信任 AI 的只有 3.1%（[Stack Overflow 2025 調查](https://survey.stackoverflow.co/2025/ai)）。
- **品質是 agent 上線的最大障礙**：32% 選品質，比延遲（20%）高；評估方法以人工審查（59.8%）和 LLM 評審（53.3%）為主（[LangChain 2026 State of Agent Engineering，1,340 人，2025-11～12 調查](https://www.langchain.com/2026-state-of-agent-engineering)）。
- **開發者在自己的 agent 裡裝模組**：Agent Skills 安裝近 2.8 億次、跨 70 個以上平台；Claude Code 外掛半年內 8,351 個。這些安裝發生在既有宿主裡。
- **採用集中**：Claude Code 外掛 repo 有 81.7% 不到 10 顆星、46.3% 零星，72.1% 的市集只有一個外掛（arXiv 2608.28497）。n8n 前 10% 的範本拿走 75.6% 的瀏覽，Make 前 10% 拿走 91.4% 的使用，38.1% 的 Make 範本零使用（廠商報告，未同行審查，瀏覽不等於部署）。
- **配方特徵和瀏覽的相關**（同一份廠商報告，相關不是因果）：步驟多一個對數單位，瀏覽乘 1.90；串的 app 種類多一個對數單位，瀏覽乘 0.45；AI 相關範本瀏覽是其他的 4.5 倍。
- **寫模組的人的維護成本在說明文件**：Claude Code 外掛 21% 的 commit 是版本與清單維護；改腳本的 PR 有 78% 必須同步改說明檔（arXiv 2608.28497）。

### 3.2 目標表

| # | 用戶 | 想要的（目標，不是功能） | 現有產品做到什麼、停在哪裡 | PactUI 現在 |
|---|---|---|---|---|
| U1 | 用模組的人 | AI 做出來的東西是對的，不用一直盯 | 市集只檢查安全，沒有結果驗證（2.4） | 驗收條件可由 agent 自己勾（[02](02-capability-layer-boundaries.md) P7）；prototyper 的 harness 在設計中 |
| U2 | 用模組的人 | 直接拿一套別人驗過的做法，不用自己組 | 外掛本身是配方；Goose recipes、範本庫；採用集中在少數配方（3.1） | 模組間依賴宣告只有規格 |
| U3 | 用模組的人 | 繼續用現在的 agent 和 IDE，不多開工具 | 外掛、skills、MCP Apps 都裝在宿主裡 | 自架常駐服務＋網頁；`pactui acp` 編輯器接入未實作（M3） |
| U4 | 用模組的人 | 裝了不會出事（資料外洩、偷改設定） | Dify 有安全等級；Claude、Cursor 市集沒有公開的審查 | 沒有模組審查；D-0023 寫明 harness 沙盒不開放網路 |
| U5 | 寫模組的人 | 寫一次就碰到最多用戶 | Agent Skills 一份檔案跨 70 個以上平台 | 沒有用戶基礎與市集 |
| U6 | 寫模組的人 | 模組好的話被看見、被信任 | 星數與安裝數集中在少數；沒有「結果驗證過」的訊號 | 沒有 |

## 四、對照表

每一列：目標 → 代表的價值 → 現有產品做到什麼、停在哪裡（含使用成本）→ PactUI 現在 → 重疊率與價值（chiayu 評估）。

| # | 目標 | 代表的價值 | 現有產品的功能與邊界 | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| T1 | **PactUI 提供 AI 底層**：接 agent、跑 Run、轉送權限 | 模組不用各自接 agent | 開發者已在用 Claude Code、Codex、Cursor 當底層；AG-UI 把十幾個 agent 框架接到前端（免費、開源） | 已實作（M2）：ACP agent 啟動、單一 harness、MCP server | |
| T2 | **PactUI 提供呈現**：畫面與多處同步 | 模組不用各自做 UI | MCP Apps（Claude、ChatGPT、Goose、VS Code）、A2UI 1.0、AG-UI，介面畫在用戶已在用的宿主裡（免費）；畫在哪裡由宿主決定 | 已實作（M2）：Web UI、PWA、42 個元件；Decision 多處同步、手機兩次點擊 | |
| T3 | **可插拔功能模組**，有明確的介面契約 | 模組能替換、能組合 | Claude Code、Cursor 外掛、Agent Skills、MCP；外掛清單沒有模組間依賴 | `provides`／`requires` 依賴契約只有規格（D-0015） | |
| T4 | **自由介面**：介面套件自己決定畫面 | 依角色與工作選畫面 | MCP Apps、A2UI 讓模組自帶介面，位置受宿主限制；Open WebUI 只能加按鈕、開關、嵌入 HTML；Dify 沒有介面外掛 | 只有規格（sdk/ui §3） | |
| T5 | **社群可開發，模組被採用並組成工作模式** | 生態自己長大，不用自己寫全部 | 配方已存在（外掛、recipes、範本）；採用集中在少數（3.1）；寫模組的人寫一份 `SKILL.md` 就進 70 個以上平台 | 沒有模組載入、市集與用戶基礎 | |
| T6 | **用 harness 當模組的品質關卡**：模組附驗收條件，在 agent 外跑，過了才標可信 | 用戶知道模組做得到它宣稱的事；小作者能被信任 | Dify 只有安全等級；Claude、Cursor 市集沒有結果驗證（2.4） | PactUI 沒有；prototyper 的 harness 在設計中，對象可以是 PactUI 的模組，也可以是現有市集的外掛 | |
| T7 | **prototyper 當旗艦模組** | 平台有一個真的能用的例子 | 無直接對應 | prototyper 在設計中 | |
| T8 | **導向開發者** | 早期用戶會寫模組、願意試新東西 | 開發者是現有外掛生態的主要使用者（3.1） | MVP 用戶是開發者＋PM；2026-12-15 起先限定 chiayu 自用 | |
| T9 | **共享記憶＋每一層都開 API，做在同一套裡** | 換 agent、換介面，工作狀態都不丟；只接一套就能外掛任何一層 | 每一層分開都有產品（2.5）；跨工具共享記憶有 OpenMemory、Letta，只存記憶；沒有單一開源專案全包 | 事件日誌已實作；記憶池未實作；各層外掛只有規格 | |

## 五、chiayu 的決定與範圍

2026-12-15 chiayu 決定 PactUI 仍做成模組平台，先接受一開始沒人用的風險，理由：
1. 目前沒有任何產品同時做到全部（2.5、T9）。
2. 先作為自用工具驗證，目標用戶暫時限定為 chiayu 自己；第三節對外部開發者、模組作者的資料保留到對外時再用。

決定的紀錄在 [prototyper 開發規格書](https://github.com/MiuDog/prototyper/blob/main/design/開發規格書.md)第十節「已決定」。

## 修訂紀錄

- 2026-12-15 第 1 版（在 MiuDog/prototyper `research/PactUI平台驗證.md`）：照開專案規則查外掛市集、配方、UI 協定、信任訊號與開發者調查，並給了判定。
- 2026-12-15 第 2 版（同上）：chiayu 指出沒有開源專案同時有共享記憶與從模型到介面每層都開 API；補查 Dify、Open WebUI、Letta、Mastra、OpenMemory（2.5），新增 F 與 T9。同日記下 chiayu 的決定與自用範圍。
- 2026-12-16 第 3 版：照 chiayu 指示搬到本 repo `docs/analysis/`，並依 chiayu 2026-12-16 的規則改寫：拿掉判定、剩餘價值分級、「兩步是否成立」「最終評估」「判定會改變的條件」與目標表的評價欄；保留所有事實與來源，缺口改寫成邊界，對照表最後一欄留給 chiayu 評估。第 1、2 版全文在 MiuDog/prototyper 的 git 歷史。
