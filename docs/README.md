# PactUI - 代理型自由生產力介面

## 專案原型計畫發想

因感受到 AI Agent 服務用於各種任務類型的介面侷限性，各層級開發者不具有統一介面，且市面產品量稍微冗於。
  
本產品受到大量 Agentic Services 與 Obsidian 啟發，核心目標為提供以下能力：  
1. 生產力導向的用戶介面
2. 層級分明的 api，提供開發者良好可插拔基底

### 專案定位

本專案是實驗性專案，不以市場為導向，而是開發來適應自己的開發模式；通過驗證後才考慮公開。

### 什麼是「生產力」

本產品要解決的是「生產力」的問題，但這個定義很抽象，因此先拆成兩種：

1. **實質生產力**：例如開發出實體專案。
2. **潛在生產力**：例如降低個人解決某些問題的難度，或是更容易接觸到對自己有利的資源。

需要證明本產品的能力能夠覆蓋這兩點，才能證明本產品是「生產力」導向。

### 核心價值：工作空間

本產品的核心價值在於「工作空間」。工作空間是一個沒有任何實際功能的基地層，使用者可以接上 AI 能力、互動介面與整套工作模式，搭建出一套成熟的工作介面，也可以把整個工作空間打包成範本。

它的應用價值在於：由使用者的工作習慣決定如何把 AI agent 用在自己的任務中，無論是流程化開發、專案管理自動化，或是養一個 AI 團隊。


### 產品定位：輕量框架

本產品不取代任何現成產品，而是沒有模式限制的輕量框架：底層用 API 把其他產品的能力模組化接進來，頂層用圖像介面處理使用者的操作。開發者自己決定要管理多少內容，從只有對話框開始，需要時再裝需求、程式碼可視化等模組。細節與待釐清的問題見 [產品定位：輕量框架與模組](concept/product-positioning.md)。

## 現有問題分析與需求定義
> 當前生產力出現什麼問題?

| # | 問題 | 解法 | 文件 |
| :--- | :--- | :--- | :--- |
| 1 | 純對話式介面互動性低，難以控制細節 | 自由介面 API，第一階段由開發者設計，第二階段由 agent 即時設計（多模態介面） | [問題一](concept/problem-1-interaction.md) |
| 2 | 僅提供輕量工具對接，難以將工作模式建立穩定體系並維護 | 拆成「工具量級」與「工作模式抽出」兩個子問題 | [問題二](concept/problem-2-work-patterns.md) |
| 3 | 單次僅能與單一 Agent 互動，並由 Agent 自行委派任務，分工受限於框架 | 自由建立與管理 agent，並控制上下文 | [問題三](concept/problem-3-multi-agent.md) |
| 4 | 實驗 harness 缺少共通協定，只能依賴現成工具 | 使用者透過 API 與本產品溝通，只改想改的部分，設計自己的能力層 | [問題四](concept/problem-4-harness-protocol.md) |

每份文件包含問題、解法、現有產品的覆蓋表與結論。

## 文件架構

| # | 文件 | 檔案路徑 |
| :--- | :--- | :--- |
| **01** | [現有問題分析與需求定義](#現有問題分析與需求定義) | `concept/problem-1-interaction.md` 至 `concept/problem-4-harness-protocol.md` |
| **02** | [現成產品重疊性分析](02-product-overlap-analysis.md) | `02-product-overlap-analysis.md` |
| **03** | [成本效益與可行性評估](concept/cost-benefit-and-feasibility.md) | `concept/cost-benefit-and-feasibility.md` |
| **04** | [使用情境應用範例](#應用範例) | `examples/00-overview.md` 與 `examples/01` 至 `examples/46` |
| **05** | [統一使用 SOP](#使用-sop) | `sop/00-overview.md` 至 `sop/03-workspace-structure.md` |

## 延伸實作規格

實作層面的規格見 [規劃書](#規劃書) 與 [SDK reference](#sdk-reference)。

## 從哪裡開始讀

| 你想知道 | 建議順序 |
|----------|----------|
| PactUI 是什麼、為什麼要做 | [構想](#構想) 01、02、04 |
| 範圍與技術邊界 | [構想](#構想) 03、05、06、07、08 |
| 實際用起來是什麼樣子 | [應用範例](#應用範例)，先讀 [總覽](examples/00-overview.md) |
| 照什麼步驟用 | [使用 SOP](#使用-sop)，先讀 [總覽](sop/00-overview.md) |
| 怎麼實作 | [規劃書](#規劃書) → [SDK reference](#sdk-reference) → [介面](#介面) |
| 為什麼這樣決定 | [決策紀錄](#決策紀錄) → [分析](#分析) → [前作](#前作) |
| 還有哪些事沒定 | [待決問題](decisions/open-questions.md) |

## 構想

PactUI 為什麼要做、做什麼、範圍與技術邊界在哪裡。建議照編號順序讀，讀完再看 [待決問題](decisions/open-questions.md)。

| # | 文件 | 內容 |
|---|------|------|
| 01 | [問題陳述與核心理念](concept/01-vision.md) | 現況的三個綁定、PactUI 的四個理念 |
| 02 | [核心概念與名詞](concept/02-concepts.md) | 六個核心概念、組合單位、名詞表 |
| 03 | [Team 與 Project 兩層 Scope](concept/03-scope-model.md) | 兩層定義、隔離機制、沉澱流程 |
| 04 | [使用者情境](concept/04-personas.md) | 各類使用者與情境示例 |
| 05 | [產品範圍](concept/05-product-scope.md) | MVP、後續版本、範圍外 |
| 06 | [技術邊界與架構分層](concept/06-architecture.md) | 五層架構、邊界與接口契約、設計原則 |
| 07 | [可行性評估](concept/07-feasibility.md) | 協定現況、競品比較、主要風險 |
| 08 | [能力邊界與 API](concept/08-capabilities-api.md) | 擴充點、能力清單 |
| 問題一 | [純對話式介面互動性低](concept/problem-1-interaction.md) | 問題、解法、現有產品的覆蓋 |
| 問題二 | [僅提供輕量工具對接](concept/problem-2-work-patterns.md) | 問題、兩個子問題、現有產品的覆蓋 |
| 問題三 | [單次僅能與單一 Agent 互動](concept/problem-3-multi-agent.md) | 問題、解法、現有產品的覆蓋 |
| 問題四 | [實驗 harness 缺少共通協定](concept/problem-4-harness-protocol.md) | 問題、解法、現有產品的覆蓋 |
| — | [產品定位：輕量框架與模組](concept/product-positioning.md) | 出發點、定位、核心能力、模組、主要問題、待釐清的問題 |
| — | [成本效益與可行性評估](concept/cost-benefit-and-feasibility.md) | 工作空間與範本的現有覆蓋、各層還要做什麼、看法 |
| — | [參考來源](concept/references.md) | 外部資料連結 |

## 應用範例

模擬真實使用情境，看「工作空間」在各種專案開發、接案與先前提過的場景中怎麼搭、怎麼用、碰到哪些層，以及哪些部分現在程式已有、哪些要等 M3 之後。先讀 [總覽](examples/00-overview.md)：讀法、七個層的定義、現況欄的字樣，以及 46 個範例的對照表。

### 自己的專案開發

| # | 範例 |
|---|------|
| 01 | [個人全端 Web 應用](examples/01-personal-web-app.md) |
| 02 | [行動 App（跨平台或 PWA）](examples/02-mobile-app.md) |
| 03 | [設計系統與 UI 元件庫（以 Kallopis 為例）](examples/03-design-system.md) |
| 04 | [開源函式庫與 SDK 維護](examples/04-open-source-library.md) |
| 05 | [CLI 與開發者工具](examples/05-cli-dev-tool.md) |
| 06 | [後端 API 服務](examples/06-backend-api.md) |
| 07 | [資料管線與爬蟲](examples/07-data-pipeline.md) |
| 08 | [AI／LLM 應用（RAG、agent 功能）](examples/08-llm-application.md) |
| 09 | [研究型專案與演算法實驗（大學專題、研究計畫）](examples/09-research-project.md) |
| 10 | [遊戲開發](examples/10-game-development.md) |
| 11 | [軟硬體結合的產品原型](examples/11-hardware-prototype.md) |
| 12 | [瀏覽器擴充與編輯器外掛](examples/12-extension-plugin.md) |
| 13 | [文件站、部落格與內容網站](examples/13-docs-content-site.md) |
| 14 | [接手舊專案：重構與遷移](examples/14-legacy-refactor.md) |
| 15 | [以協作者身分參與他人 repo](examples/15-contribute-others-repo.md) |
| 16 | [黑客松與快速原型](examples/16-hackathon-prototype.md) |
| 17 | [課程作業與學習型專案](examples/17-coursework-learning.md) |

### 接案

| # | 範例 |
|---|------|
| 18 | [形象網站與一頁式網站接案](examples/18-freelance-landing-site.md) |
| 19 | [電商網站接案](examples/19-freelance-ecommerce.md) |
| 20 | [客製內部系統接案（需求訪談到驗收）](examples/20-freelance-internal-system.md) |
| 21 | [App 接案](examples/21-freelance-app.md) |
| 22 | [長期維運合約（修錯與小改版）](examples/22-maintenance-contract.md) |
| 23 | [技術顧問與評估報告](examples/23-tech-consulting.md) |
| 24 | [資料分析與報表接案](examples/24-freelance-data-report.md) |
| 25 | [AI 導入接案（客服機器人、內部自動化）](examples/25-freelance-ai-adoption.md) |
| 26 | [同時接多個案子（多客戶隔離）](examples/26-multiple-clients.md) |
| 27 | [和其他接案者組小團隊](examples/27-freelance-small-team.md) |
| 28 | [簽約前的需求釐清與範圍界定](examples/28-presales-scoping.md) |

### 先前提過的場景

| # | 範例 |
|---|------|
| 29 | [流程化開發：AI 穩定開發流程八道關卡](examples/29-stable-dev-process.md) |
| 30 | [專案管理自動化](examples/30-pm-automation.md) |
| 31 | [養 AI 團隊（長期 Worker）](examples/31-ai-team.md) |
| 32 | [PM 與開發者共用同一張卡](examples/32-pm-and-developer.md) |
| 33 | [vibe coder：12 個 session 以白板與懸賞協作](examples/33-vibe-coder.md) |
| 34 | [AI 研究者比較 harness 策略](examples/34-harness-research.md) |
| 35 | [自動化：信件分診與早安摘要](examples/35-email-triage-digest.md) |
| 36 | [領域研究者：資料採集與可追溯報告](examples/36-domain-research.md) |
| 37 | [Worker 換 agent 來源不失憶（含本地模型）](examples/37-worker-swap-agent.md) |
| 38 | [本機改程式、遠端跑訓練](examples/38-remote-compute.md) |
| 39 | [兩週驗證：Claude Code 與 Codex 共用任務、Decision、驗收，再複製到第二個專案](examples/39-two-week-validation.md) |
| 40 | [需求收斂與驗收條件產生器當模組（prototyper）](examples/40-requirement-convergence.md) |
| 41 | [把工作模式抽出成範本並沉澱到 Team](examples/41-extract-work-pattern.md) |
| 42 | [agent 即時設計介面（多模態介面）](examples/42-agent-generated-ui.md) |
| 43 | [用 API 實驗自己的能力層（含本地模型長期工作）](examples/43-own-capability-layer.md) |
| 44 | [情報收集與議題探討（筆記庫工作流）](examples/44-research-notes-workflow.md) |
| 45 | [學習新領域（例如資訊背景學行銷）](examples/45-learning-new-domain.md) |
| 46 | [用手機處理決定佇列](examples/46-mobile-decision-queue.md) |

## 使用 SOP

從 46 份應用範例整理出七種任務類型，再定一套使用方式：八個主要步驟對所有任務通用，子步驟依任務類型拆開，每個子步驟標出目前程式做得到，還是排在哪個里程碑。介面原型在 `apps/web`：最上層是工作空間，「流程」頁是其中一個工作介面。

| # | 文件 | 內容 |
|---|------|------|
| 00 | [總覽](sop/00-overview.md) | SOP 一覽、介面原型的畫面對應 |
| 01 | [任務類型分類](sop/01-task-types.md) | 分類規則、七種任務類型、46 份範例對照 |
| 02 | [統一使用 SOP](sop/02-unified-sop.md) | 八個主要步驟的通用子步驟、各類型子步驟與現況 |
| 03 | [工作空間結構](sop/03-workspace-structure.md) | 原型以工作空間為最上層：左上角切換、rail 加入工作介面、工作空間設定放核心能力 |

## 規劃書

把構想轉成可實作、可驗收的 MVP 規格。「做什麼、怎麼驗收」看這裡，確切簽章看 [SDK reference](#sdk-reference)。

| # | 文件 | 內容 |
|---|------|------|
| 00 | [規劃書總覽](spec/00-overview.md) | 假設、規格用語、參照的外部協定版本 |
| 01 | [系統總覽與部署](spec/01-system-overview.md) | 元件、部署拓撲、執行流程 |
| 02 | [資料模型與事件](spec/02-data-model.md) | 實體、欄位、事件型別、投影、ID 與版本規則 |
| 03 | [PactUI API](spec/03-api.md) | REST 資源、WebSocket 訂閱、錯誤、驗證、版本 |
| 04 | [協定契約](spec/04-protocols.md) | ACP agent 端、ACP client 端、MCP server、Host Runner 協定 |
| 05 | [Harness 規格](spec/05-harness-spec.md) | Manifest、生命週期、Hook、兩種形式、Ollama 迴圈、內建 harness |
| 06 | [功能規格與驗收條件](spec/06-features.md) | 全部 MVP 功能（F-xx），每項附驗收條件 |
| 07 | [非功能需求、安全與權限](spec/07-nfr-security.md) | 效能、可靠性、權限矩陣、憑證、稽核 |
| 08 | [里程碑與端到端驗收](spec/08-milestones.md) | 里程碑切分、E2E 驗收情境、測試策略 |
| 09 | [下版本計畫（M2.5）](spec/09-next-version-plan.md) | 工作空間、模組導入、核心 Worker、真實資料模型、API、遷移與驗收；W1 至 W13 已決定（D-0027 至 D-0029） |

## SDK reference

依系統劃分，列出 PactUI 對外暴露的每一個邊界：簽章、事件、錯誤、實作要點。先讀 [總覽](sdk/00-overview.md)，裡面有邊界總覽圖、套件、通則與伺服器模組對照。

| 文件 | 內容 |
|------|------|
| [總覽](sdk/00-overview.md) | 6 種暴露邊界、10 組系統 API、套件、通則 |
| [共用型別](sdk/types.md) | ID、Scope 與 Actor、ContentBlock、事件信封與分頁、錯誤 |
| [1. 身分與驗證](sdk/auth.md) | 登入、token、Org 成員、驗證提供者 |
| [2. Scope](sdk/scope.md) | Team、Project、工作區、繼承 |
| [3. 工作狀態](sdk/work.md) | Task、訊息、待決、產出物 |
| [4. Worker 與執行](sdk/execution.md) | Worker、Run、Session、transcript |
| [5. 記憶與沉澱](sdk/memory.md) | 記憶池、沉澱、Team 資產 |
| [6. 執行資源](sdk/resources.md) | Agent 來源、Harness 套件、Runner、執行環境 |
| [7. 事件與即時](sdk/events.md) | 事件查詢、即時訂閱、匯出 |
| [9. 多人協作](sdk/collaboration.md) | 在線狀態、共同編輯、租約、共享集合與動作 |
| [10. 自動化與資料（預留）](sdk/automation.md) | 觸發器、連接器、通知、預算、資料集 |
| [② ACP Gateway](sdk/acp.md) | 編輯器經 ACP 接入 |
| [③ MCP Server](sdk/mcp.md) | agent 經 MCP 讀寫工作狀態 |
| [④ Harness API](sdk/harness.md) | 撰寫 harness |
| [⑤ Runner Protocol](sdk/runner.md) | Host Runner、遠端 Runner、執行環境外掛 |
| [⑥ UI Extension API](sdk/ui.md) | 版面、Theme、UI 外掛（含系統 8：外觀） |
| [介面套件與 Theme 上架檢查](sdk/ui-design-guidelines.md) | 上架前的技術檢查 |
| [Server SPI](sdk/server-spi.md) | 驗證提供者、儲存後端的介面 |

## 介面

| 文件 | 內容 |
|------|------|
| [介面草圖說明](ui/wireframes.md) | 四區殼層、畫面清單、Theme 擴充、尚未畫的畫面 |
| [介面草圖](ui/wireframes.html) | 可直接用瀏覽器開啟的低保真草圖 |
| [介面套件設計規範](ui/design-guidelines.md) | 套件與 theme 的設計規範 |

## 決策紀錄

已拍板的決策，一題一份檔案，編號遞增，不刪除；被推翻時新增一份紀錄，舊紀錄標「已取代」。還沒拍板的問題在 [待決問題](decisions/open-questions.md)。

| 編號 | 標題 |
|------|------|
| [D-0001](decisions/0001-mvp-users.md) | MVP 首要使用者為開發者＋PM |
| [D-0002](decisions/0002-deployment.md) | 部署形態：本機自架（Docker） |
| [D-0003](decisions/0003-open-source.md) | 先保持開源 |
| [D-0004](decisions/0004-orchestration-in-harness.md) | 自進化編排策略歸在可插拔的 harness |
| [D-0005](decisions/0005-harness-spans-scopes.md) | Harness 可涵蓋 Team 與 Project，工作流形態由設計者決定 |
| [D-0006](decisions/0006-worker.md) | 長期 agent 稱為 Worker |
| [D-0007](decisions/0007-local-models.md) | MVP 支援本地模型（Ollama） |
| [D-0008](decisions/0008-capability-api.md) | 定義所有暴露能力的邊界並設計 API |
| [D-0009](decisions/0009-host-runner.md) | 主機放一個 Host Runner |
| [D-0010](decisions/0010-execution-environments.md) | 連接 SSH 遠端與各種可用運算資源（執行環境） |
| [D-0011](decisions/0011-deployment-profiles.md) | 三種部署模式，同一個伺服器映像 |
| [D-0012](decisions/0012-frontend.md) | 前端用 React＋TypeScript，行動端先做 PWA |
| [D-0013](decisions/0013-product-modes.md) | Personal 與 Team 兩大產品模式 |
| [D-0014](decisions/0014-whiteboard-and-bounty-are-harness.md) | 白板與懸賞都屬於 harness，核心只提供共享狀態原語 |
| [D-0015](decisions/0015-harness-modules-and-contracts.md) | harness 分層組合、以契約綁定介面；Project 預設不裝任何模組 |
| [D-0016](decisions/0016-triggers-m7-5.md) | 系統發起的工作：M7.5 自動化基礎，MVP 預留接口 |
| [D-0017](decisions/0017-dataset.md) | 資料集列為核心實體，MVP 後實作 |
| [D-0018](decisions/0018-vibe-coder-first.md) | vibe coder 為第一個驗證情境，F-36 提前到 M4 |
| [D-0019](decisions/0019-external-effects.md) | 對外動作必經人，是 harness 不能覆寫的不變式 |
| [D-0020](decisions/0020-external-sessions.md) | 外部 session 以 session 範圍 MCP token 接入 |
| [D-0021](decisions/0021-workspace-isolation.md) | 工作區隔離：isolation project｜run |
| [D-0022](decisions/0022-bounty-reward.md) | 懸賞獎勵語意屬於 builtin.bounty 模組，信譽延後 |
| [D-0023](decisions/0023-harness-no-network.md) | harness 沙盒不開放網路 |
| [D-0024](decisions/0024-high-risk-out-of-scope.md) | 高風險自動化列入範圍外 |
| [D-0025](decisions/0025-module-hot-plug.md) | 模組規範：工作空間有資料來源，模組由開發者或 agent 打包並熱插拔 |
| [D-0026](decisions/0026-worker-core.md) | 多 agent（Worker）是核心能力，不是模組 |
| [D-0027](decisions/0027-workspace-top-scope.md) | 工作空間是最上層範圍，取代 Team（像 vault、server） |
| [D-0028](decisions/0028-workspace-source-of-truth.md) | 工作空間的資料來源是所有資料與上下文的真相來源 |
| [D-0029](decisions/0029-m2-5-design-choices.md) | 下版本計畫（M2.5）其餘設計選項照建議 |

## 分析

兩種文件：**問題分析**（編號 01、02、03）是待決問題或構想需要長篇幅的分析；**產品報告**（以產品名稱命名）記錄一個現有產品做到什麼、停在哪裡、使用成本與來源。02、03 裡每個產品的細節放在對應的產品報告。

### 問題分析

| 文件 | 對應問題 |
|------|---------|
| [01 harness 與工作介面的綁定](analysis/01-harness-interface-binding.md) | Q30 → [D-0015](decisions/0015-harness-modules-and-contracts.md) |
| [02 PactUI 與能力層的呈現層：現有產品的功能與能力邊界](analysis/02-capability-layer-boundaries.md) | MiuDog/prototyper 的討論，2026-12-15 移入；P1 至 P10、Q1 至 Q6 對照表 |
| [03 PactUI 當模組平台：現有產品的功能與能力邊界](analysis/03-module-platform-boundaries.md) | MiuDog/prototyper 的討論，2026-12-15 移入；T1 至 T9 對照表；決定見 prototyper 開發規格書第十節 |

02、03 裡每個產品的細節放在對應的產品報告，02、03 只留一列摘要並連過去。

### 產品報告

#### 多 agent 工作區與編排

| 報告 | 產品 |
|------|------|
| [Agor](analysis/agor.md) | 以 git branch 為工作單位、放在即時共享 2D 白板上的多人 AI 工作區 |
| [Vibe Kanban](analysis/vibe-kanban.md) | 看板規劃 issue、為 issue 開 workspace 讓 coding agent 執行 |
| [Cline 與 Cline Kanban](analysis/cline.md) | 開源 coding agent（CLI、桌面、IDE、SDK）與每張卡一個 worktree 的多 agent 看板 |
| [Claude Squad](analysis/claude-squad.md) | 用 tmux 與 git worktree 管理多個 agent 的終端機 TUI |
| [Emdash](analysis/emdash.md) | 每個任務一個 worktree、平行跑多家 agent CLI 的桌面開發環境 |
| [AionUi](analysis/aionui.md) | 內建 agent 引擎、也接外部 CLI agent 的 Cowork 桌面與網頁 app |
| [open-tag](analysis/open-tag.md) | 自架、Slack 式的人與 agent 協作工作區 |
| [Hermes Agent](analysis/hermes-agent.md) | Nous Research 的自我改進 agent，跨 session 累積技能與使用者記憶 |

#### ACP 與編輯器

| 報告 | 產品 |
|------|------|
| [Zed](analysis/zed.md) | 多人程式編輯器，ACP 的發起者 |
| [AcpAgentClient](analysis/acp-agent-client.md) | 所有 agent 都只經 ACP 接入的桌面客戶端（已封存） |

#### 共享記憶

| 報告 | 產品 |
|------|------|
| [Memorix](analysis/memorix.md) | 本機優先、有時間軸的專案記憶層，經 MCP、hook、CLI、SDK 給多個 coding agent 共用 |
| [Mem0 與 OpenMemory](analysis/mem0.md) | 給 agent 的記憶層；OpenMemory 讓不同 MCP client 共用一份記憶 |
| [Basic Memory](analysis/basic-memory.md) | 人和 AI 讀寫同一批 Markdown 的本機知識庫 |
| [claude-mem](analysis/claude-mem.md) | 旁邊跑一個 agent 記筆記、下個 session 注入索引的記憶外掛 |
| [Letta](analysis/letta.md) | 有長期記憶與身分的有狀態 agent（前身 MemGPT） |
| [Mastra](analysis/mastra.md) | TypeScript 的 AI 應用與 agent 框架，含 thread 與 resource 範圍的記憶 |

#### Coding agent 與擴充

| 報告 | 產品 |
|------|------|
| [Claude Code](analysis/claude-code.md) | Anthropic 的 coding agent；本報告整理外掛與市集、多選提問 |
| [Codex](analysis/codex.md) | OpenAI 的 coding agent；本報告整理 Plan mode、權限、hooks、plugins |
| [Cursor（現名 Grok Build）](analysis/cursor.md) | AI 程式編輯器；本報告整理外掛與市集 |
| [Agent Skills](analysis/agent-skills.md) | 以 `SKILL.md` 給 agent 加能力的開放格式，現屬 AAIF |
| [goose](analysis/goose.md) | 通用 agent 與 recipes，現屬 AAIF |
| [Continue](analysis/continue.md) | 開源 coding agent 與 Hub，2026-06 起停止 |

#### 規格、決策與驗證

| 報告 | 產品 |
|------|------|
| [Kiro](analysis/kiro.md) | AWS 的規格驅動開發工具，含需求分析 |
| [OpenSpec](analysis/openspec.md) | 每個變更一個資料夾的輕量規格框架 |
| [CodeRabbit Verify](analysis/coderabbit.md) | 在沙盒跑起應用、測試 PR 改動行為的驗證服務 |
| [Momentic](analysis/momentic.md) | 白話寫測試、代管執行的 AI QA 平台 |

#### 工作流與自架 agent 平台

| 報告 | 產品 |
|------|------|
| [n8n](analysis/n8n.md) | 視覺畫布＋程式碼的工作流自動化平台，含 n8n Agents |
| [Make](analysis/make.md) | 雲端視覺化自動化平台，含 MCP server 與 client |
| [Dify](analysis/dify.md) | 視覺化建構 AI agent 與工作流的開源平台與外掛市集 |
| [Open WebUI](analysis/open-webui.md) | 可離線的自架 AI 平台，以 Functions 擴充 |
| [OwnPilot](analysis/ownpilot.md) | 隱私優先、自架的個人 AI 助理平台 |
| [Gobii](analysis/gobii.md) | 在正式環境跑常駐自主 agent 的「AI 員工」平台 |

#### 介面協定

| 報告 | 產品 |
|------|------|
| [MCP Apps](analysis/mcp-apps.md) | MCP 擴充：工具回傳互動介面，畫在宿主對話裡 |
| [A2UI](analysis/a2ui.md) | agent 以資料描述介面、由應用自己的元件渲染 |
| [AG-UI](analysis/ag-ui.md) | agent 與使用者端應用之間的事件協定 |

#### 提到但沒有單獨寫報告

| 名稱 | 出處 | 原因 |
|------|------|------|
| MCP 登錄處（官方、PulseMCP、Smithery、mcp.so） | [03](analysis/03-module-platform-boundaries.md) 第 2.1 節 | 是一類目錄網站，03 只引用跨登錄處的規模估計 |
| OpenClaw | [Hermes Agent](analysis/hermes-agent.md) H27 | 只在匯入來源清單出現 |
| Spec Kit | [OpenSpec](analysis/openspec.md) 的 README 比較段 | 02、03 沒有提到 |
| Kallopis | [02](analysis/02-capability-layer-boundaries.md) P8 | chiayu 自己的專案 |

## 前作

chiayu 自己的舊版專案。三者合起來的觀察與線上參考專案的比較見 [綜合觀察](prior-art/summary.md)。

| 專案 | 文件 | 一句話 |
|------|------|------|
| Orkist | [legacy/orkist.md](prior-art/legacy/orkist.md) | 工作流自編排能力層（類 n8n＋評估節點＋督察 agent） |
| Sculpt | [legacy/sculpt.md](prior-art/legacy/sculpt.md) | 程式開發用 harness，讓 Ollama 本地模型能長期工作 |
| Panergo | [legacy/panergo.md](prior-art/legacy/panergo.md) | PactUI 前身：核心＋擴充套件、共享 context、agent 長期責任 |

## 審查紀錄

| 文件 | 內容 |
|------|------|
| [需求模擬審查](review/validation-review.md) | 需求模擬建議的審查紀錄 |

## 閱讀標記

- **（建議）**：撰寫者的提案，尚未拍板。
- **（已決定）**：已確認，並在 [決策紀錄](#決策紀錄) 有對應紀錄。
- **Q 編號**（如 Q4）：對應 [待決問題](decisions/open-questions.md)。
- **D 編號**（如 D-0001）：對應 [決策紀錄](#決策紀錄)。
- **F 編號**（如 F-01）：對應規劃書的 [功能與驗收條件](spec/06-features.md)。
