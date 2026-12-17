# PactUI - 代理型自由生產力介面

## 專案原型計畫發想

因感受到 AI Agent 服務用於各種任務類型的介面侷限性，各層級開發者不具有統一介面，且市面產品量稍微冗於。
  
本產品受到大量 Agentic Services 與 Obsidian 啟發，核心目標為提供以下能力：  
1. 生產力導向的用戶介面
2. 層級分明的 api，提供開發者良好可插拔基底

### 什麼是「生產力」

本產品要解決的是「生產力」的問題，但這個定義很抽象，因此先拆成兩種：

1. **實質生產力**：例如開發出實體專案。
2. **潛在生產力**：例如降低個人解決某些問題的難度，或是更容易接觸到對自己有利的資源。

需要證明本產品的能力能夠覆蓋這兩點，才能證明本產品是「生產力」導向。

### 核心價值：工作空間

本產品的核心價值在於「工作空間」。工作空間是一個沒有任何實際功能的基地層，使用者可以接上 AI 能力、互動介面與整套工作模式，搭建出一套成熟的工作介面，也可以把整個工作空間打包成範本。

它的應用價值在於：由使用者的工作習慣決定如何把 AI agent 用在自己的任務中，無論是流程化開發、專案管理自動化，或是養一個 AI 團隊。


## 現有問題分析與需求定義
> 當前生產力出現什麼問題?

### 1. 純對話式介面互動性低，難以控制細節

**問題**

純對話介面的互動性低。使用者用語言難以控制設計型任務的細節，也很難在不附加檔案、只靠對話的情況下，提供足夠完整的資訊。

**解法**

本產品需要提供自由介面 API，分兩個階段：

1. **第一階段**：由開發者設計介面，並由本產品定義好的方法負責溝通，讓 agent 能夠理解，且上下文利用率最高。
2. **第二階段**：由 agent 即時設計介面，讓使用者在第一時間即時互動回應。這種功能可以視為「多模態介面」。

**現有產品的覆蓋**

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [MCP Apps](analysis/mcp-apps.md) | 開發者預先把 HTML／JS 介面打包成工具的 `ui://` 資源，agent 呼叫工具後，宿主在對話中以沙盒 iframe 顯示，使用者直接在介面上操作；附開發用 skills | MP1–MP2、MP4 |
| [A2UI](analysis/a2ui.md) | 開發者提供元件目錄，agent 即時送資料描述畫面（不送程式碼），由應用自己的元件渲染；SDK 協商目錄並產生給 agent 的 prompt 與 skills；渲染端與 agent 可互相呼叫函式 | A21–A24 |
| [AG-UI](analysis/ag-ui.md) | 應用與 agent 之間的事件協定：共享狀態以快照與 JSON Patch 同步、agent 呼叫應用端工具；生成式 UI 讓 agent 執行中渲染型別化元件，或經 A2UI、MCP Apps 的宣告式介面；輸入可含圖片、音訊、影片、文件 | AU1、AU3、AU5–AU6、AU8 |
| [Open WebUI](analysis/open-webui.md) | 開發者可在訊息工具列加按鈕、在使用者與模型之間加過濾層、加自訂模型；介面仍以對話為主 | OW1–OW3 |
| [Agor](analysis/agor.md) | 2D 畫布上的卡片與區域；agent 經 MCP 即時產生小型互動 app（儀表板、mockup、計算機），不需部署就畫在畫布上；agent 用和 UI 相同的 API | AG2、AG13、AG15 |
| [Prototyper](analysis/prototyper.md) | 人與 agent 共用一張畫布；外部 agent 經 MCP 操作畫布與檔案；agent 建出 React 或單檔 HTML app 並預覽；給 agent 的設計規則（色盤、畫面範式） | PT1–PT3、PT7–PT8 |
| [Claude Code](analysis/claude-code.md) | 對話中出結構化選擇題，agent 可在選項附自己產生的 HTML 視覺預覽，也可自由回答 | CC10–CC12 |
| [Kiro](analysis/kiro.md) | 需求、設計、任務三份規格檔，開工前可讀可改、可對段落留言 | KR1、KR3 |
| [Agent Skills](analysis/agent-skills.md) | 啟動時只載入名稱與描述，任務符合時才讀全文或執行腳本 | AS1–AS2 |

#### 結論

<!-- 由 chiayu 填寫 -->

### 2. 僅提供輕量工具對接，難以將工作模式建立穩定體系並維護

**問題**

大部分工具只提供 MCP、skills 這類輕量工具對接。但如果使用者需要的是從一次任務中，建立可以抽出來重複使用的工作模式呢？這可以拆成兩個問題：

1. 本產品如何處理「工具量級」。
2. 本產品如何把「工作模式」抽出來。

**解法**

<!-- 由 chiayu 填寫 -->

**現有產品的覆蓋**

| 產品 | 對應的子問題 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- | :--- |
| [Agent Skills](analysis/agent-skills.md) | 工具量級 | 輕量對接的格式：`SKILL.md` 加選用的腳本與參考檔，啟動時只載入名稱與描述 | AS1–AS2 |
| [Claude Code](analysis/claude-code.md) | 工具量級 | 外掛把 skills、subagent、hooks、MCP server、LSP server、workflows 打包成一個單位；可宣告依賴、附評測；安裝前顯示上下文成本 | CC1–CC6 |
| [Codex](analysis/codex.md) | 工具量級 | 外掛打包 skills、MCP server、瀏覽器擴充、hooks；hooks 可拒絕或改寫工具呼叫 | CX7–CX8 |
| [goose](analysis/goose.md) | 工具量級 | recipe 把指示、擴充、參數、結構化輸出、重試與 shell 檢查寫在同一份，可分享、排程、驗證 | GS1–GS7 |
| [Dify](analysis/dify.md) | 工具量級 | 六種外掛，除了工具與模型，也能換掉 agent 的推理迴圈 | DF7 |
| [n8n](analysis/n8n.md) | 工具量級 | 視覺工作流與範本；跨 agent 共用的 skills 與知識庫 | N1–N2、N10 |
| [Make](analysis/make.md) | 工具量級 | 把整個 scenario 變成一個 MCP 工具，可指定哪些參數由 AI 填 | MK3 |
| [Hermes Agent](analysis/hermes-agent.md) | 工作模式抽出 | agent 在摸出多步驟流程、踩坑後找到解法、被使用者糾正時，自己寫成技能；寫入可先暫存審核；背景整理久未使用或重疊的技能；`/learn` 可從對話中剛做過的流程產生技能 | H6–H9 |
| [Memorix](analysis/memorix.md) | 工作模式抽出 | procedural 等長期記憶附來源證據，抓到的內容先當候選，審核後才升級；從 commit 萃取工程事實 | MX3–MX4 |
| [Kiro](analysis/kiro.md) | 工作模式抽出 | 從既有程式產生 steering 文件（結構、技術、產品），並保持更新 | KR6 |
| [OpenSpec](analysis/openspec.md) | 工作模式抽出 | 每次變更封存時，把該次的規格併回主規格 | OS4 |

#### 結論

<!-- 由 chiayu 填寫 -->

### 3. 單次僅能與單一 Agent 互動，並由 Agent 自行委派任務，分工受限於框架

**問題**

現有服務的主流是只與單一 agent 溝通，再交由內部 orchestrator 控制任務。但這種架構不一定能適應所有工作任務類型，尤其是需要追蹤階段與工作職責的模式。

**解法**

自由建立與管理 agent，並控制上下文，可能可以提供更適合使用者的工作型態。

**現有產品的覆蓋**

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [Hermes Agent](analysis/hermes-agent.md) | 每個 agent 是獨立的 profile，有自己的設定、記憶、技能與人格檔；`delegate_task` 開隔離上下文的子 agent，可平行；持久的 Kanban 看板把每張卡派給一個具名 agent，有任務相依與審查交接 | H5、H15–H17 |
| [Agor](analysis/agor.md) | 每件工作一個 worktree；session 可 fork（複製上下文）或 spawn（新上下文的子 session）；每個 session 選不同 runtime；Teammate 以身分檔定義、有自己的記憶；工作區共享知識庫 | AG1、AG3、AG6–AG8、AG10 |
| [AionUi](analysis/aionui.md) | Leader 拆解任務並委派給 Teammate 平行執行；信箱與任務板共享結果；執行中可增減成員，每個 agent 有自己的權限確認 | AI5–AI7 |
| [open-tag](analysis/open-tag.md) | 任務板有 todo、in_progress、in_review、done、closed 等階段，認領是原子操作；agent 之間交接留稽核紀錄；一般頻道工作只有一個負責人；每個 agent 依序排隊 | OT2–OT3、OT10–OT11 |
| [Cline](analysis/cline.md) | 協調者 agent 拆任務交給專家 agent，團隊狀態跨 session 保留；看板上的卡可連結相依，完成後自動開始下一張 | CL4、CL10–CL11 |
| [Vibe Kanban](analysis/vibe-kanban.md) | 看板管理 issue 與優先度；每個 workspace 給 agent 一個 branch、終端機與 dev server | VK1、VK3 |
| [Claude Squad](analysis/claude-squad.md) | 每個 agent 一個 tmux session 與 worktree，可跑任意 CLI 程式 | CS1、CS5 |
| [Emdash](analysis/emdash.md) | 每個任務一個 worktree；自動偵測 35 家 CLI agent | EM1–EM2 |
| [Zed](analysis/zed.md) | 同一視窗多個 thread，各選不同 agent；可控制每個 agent 能存取的資料夾與 repo | ZD8–ZD9 |
| [Codex](analysis/codex.md) | 自訂子 agent 寫成 TOML 檔；子 agent 繼承父層的沙盒與核准設定 | CX6 |
| [Letta](analysis/letta.md) | 一個記憶區塊可掛給多個 agent，可設唯讀；任一 agent 可把其他 agent 當子 agent 呼叫 | LT4–LT5 |
| [Mastra](analysis/mastra.md) | working memory 依 resource 讓 agent 跨 thread 共用；委派時子 agent 的記憶自動隔離 | MA10、MA12 |
| [OwnPilot](analysis/ownpilot.md) | 多 agent crew 的角色分派與委派協定；agent 之間互傳訊息 | OP10 |

#### 結論

<!-- 由 chiayu 填寫 -->

### 4. 實驗 harness 缺少共通協定，只能依賴現成工具

**問題**

對開發者而言，想實驗一個 harness 卻缺少 ACP 時，往往只能依賴現成工具；但 ACP 在生態系中難以取得共識。

**解法**

使用者可以設計一個環境，透過 API 與本產品溝通，自己只關注想改變的部分，就能設計出自己的一套能力層並實際使用。

**現有產品的覆蓋**

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [ACP Agent Client](analysis/acp-agent-client.md) | 從官方 ACP registry 安裝 agent；client 在初始化時宣告能力，agent 才會送對應內容；協定沒有的 8 項要由 client 自己做；各家另有私有擴充；線上協定是 v1，v2 仍是草案 | AC5、AC9–AC13 |
| [Zed](analysis/zed.md) | 已接 ACP 的 client 與約 60 個 agent；ACP Registry 讓 agent 註冊一次就出現在所有支援的 client；可自訂 agent 的啟動指令；MCP 與權限可能經 ACP 轉送 | ZD1–ZD4、ZD6 |
| [Hermes Agent](analysis/hermes-agent.md) | 同一個 agent 可當 ACP server、OpenAI 相容 API、MCP client 或 MCP server；外掛可加工具、hook、記憶 provider、context engine | H24–H26、H28 |
| [goose](analysis/goose.md) | 以 `goose acp` 當子行程，讓別的應用把 goose 當 agent；可做預設好供應商與擴充的自家發行版 | GS9、GS11 |
| [AG-UI](analysis/ag-ui.md) | 應用與 agent 之間的事件協定，已整合多個 agent 框架 | AU1、AU9 |
| [Dify](analysis/dify.md) | 應用可發佈成 API；Agent Strategy 外掛可換掉推理迴圈 | DF6–DF7 |
| [Open WebUI](analysis/open-webui.md) | Pipe 把自訂 agent 加進模型選單，可以不接 LLM；Open Terminal 讓它成為 agent harness 的執行層 | OW1、OW7 |
| [Codex](analysis/codex.md) | hooks 涵蓋十多個事件，可拒絕或改寫工具呼叫 | CX7 |

#### 結論

<!-- 由 chiayu 填寫 -->


## 文件架構

| # | 文件 | 檔案路徑 |
| :--- | :--- | :--- |
| **01** | [現有問題分析與解法設計](01-problem-and-solution.md) | `01-problem-and-solution.md` |
| **02** | [現成產品重疊性分析](02-product-overlap-analysis.md) | `02-product-overlap-analysis.md` |
| **03** | [成本效益與可行性評估](03-cost-benefit-and-feasibility.md) | `03-cost-benefit-and-feasibility.md` |

## 延伸實作規格

實作層面的規格見 [規劃書](#規劃書) 與 [SDK reference](#sdk-reference)。

## 從哪裡開始讀

| 你想知道 | 建議順序 |
|----------|----------|
| PactUI 是什麼、為什麼要做 | [構想](#構想) 01、02、04 |
| 範圍與技術邊界 | [構想](#構想) 03、05、06、07、08 |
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
| — | [參考來源](concept/references.md) | 外部資料連結 |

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
