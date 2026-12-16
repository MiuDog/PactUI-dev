# PactUI 與能力層的呈現層：現有產品的功能與能力邊界

> 狀態：第 3 版，2026-12-16。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列現有產品的功能與能力邊界（做到什麼、停在哪裡、使用成本、來源與日期），和 PactUI 現在的狀態並排。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 範圍：chiayu 2026-12-15 提出，PactUI 可以往 prototyper 討論的新方向調整。新方向是 [prototyper 開發規格書](https://github.com/MiuDog/prototyper/blob/main/design/開發規格書.md)第一節的「能力層」：收斂需求並能回流，最後做成 plugin 或 MCP；自己做的只有兩塊核心（收斂需求、驗收成果）和呈現層（決策表單、驗收結果），其餘組合現成工具。第六節是 chiayu 提出的另一種分工：PactUI 當宿主平台。
> 依據：讀本 repo（commit 2f54f04）的文件與程式；沒有安裝依賴、沒有執行測試，程式碼沒有改動。新方向以 [prototyper 產品定位驗證](https://github.com/MiuDog/prototyper/blob/main/research/產品定位驗證.md)第 4 版為準。
> 相關：[03 PactUI 當模組平台的能力邊界](03-module-platform-boundaries.md)（外掛市集、UI 協定、共享記憶的補查）。

## 一、PactUI 現在是什麼

### 定位

PactUI 自稱「共享工作狀態與記憶的中介平台」：介面、agent 來源與 harness 都可以抽換，工作狀態與記憶留在使用者手上。對外的一句話是「人與多個 agent 長期共用的工作記憶與分工機制」（[01-vision](../01-vision.md)，2026-12-07）。前身是 Panergo、Sculpt、Orkist 三個舊專案。

七個核心概念：工作狀態、記憶池、Worker（長期身分＋職責＋記憶）由 PactUI 擁有；介面、agent 來源、harness、協定閘道（ACP、MCP）可以替換。MVP 使用者是開發者＋PM，第一個驗證情境是 vibe coder 同時管理約 12 個 session（D-0001、D-0018）。部署是 Docker 自架的常駐服務，主機上另裝 Host Runner（D-0002、D-0009）。

### 完成度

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
| Memorix | 本機優先的共享記憶層：一個記憶池經 MCP、hook、CLI、SDK 給 Claude Code、Codex、Cursor、Copilot、Kiro、Gemini CLI 等十幾個 agent 共用；存事實、決策、git 變更、session 摘要 | 沒有任務、分工與核准；記憶以專案為單位，沒有長期身分 | 免費（Apache-2.0），本機 | [README（2026-10-10 存檔）](https://raw.githubusercontent.com/AVIDS2/memorix/main/README.md) |
| Mem0 OpenMemory、Basic Memory、claude-mem 等記憶 MCP | 跨 agent 的長期記憶 | 同上 | 免費到團隊訂閱 | [比較文（二手）](https://dev.to/abhi_a_c8c6d876c38861c9ee/best-mcp-memory-servers-for-teams-in-2026-context-cloud-vs-mem0-vs-basic-memory-vs-claude-mem-vs-36f1)，未逐一查；OpenMemory 的查證見 [03](03-module-platform-boundaries.md) 2.5 |
| Vibe Kanban | 看板管理 10 種 agent（Claude Code、Codex、Gemini CLI、Copilot、Cursor 等）；每個 workspace 一個分支與終端機；看 diff、行內留言回給 agent | 文件沒提共享記憶與核准；**頁面標示正在停止維護（sunsetting）** | 免費（Apache-2.0） | [GitHub（2026-09-20 存檔）](https://github.com/BloopAI/vibe-kanban) |
| Cline Kanban（2026-03-26） | 每張卡是一個執行中的 agent 任務，支援 Claude Code、Codex；任務相依，前一張完成就自動開始下一張 | 文章沒提共享記憶、核准、worktree | 隨 Cline 安裝 | [Cline 部落格](https://cline.bot/blog/announcing-kanban) |
| Agor | 網頁白板、多人即時協作、可切換多種 agent，有知識庫與排程 | 介面固定；harness 不可替換；BSL 授權 | — | [07-feasibility](../07-feasibility.md)（2026-12-07），本次未重查 |
| AionUi、open-tag、Claude Squad、Emdash | 本機或自架的多 agent 工作區，部分有共用任務板或 agent 記憶 | 協作狀態綁自家介面；記憶以 agent 為單位 | 免費到自架 | 同上，本次未重查 |
| Zed 等 ACP 編輯器 | 任一 agent 接任一編輯器 | 沒有專案層的共享狀態與多 agent 協作 | 免費 | 同上 |

**邊界整理**：
- 跨 agent 共用記憶：Memorix 等記憶 MCP 免費、本機、支援十幾個 agent，只存記憶。
- 看板管多個 agent：Vibe Kanban（標示停止維護）、Cline Kanban，狀態放在各自的介面。
- 上列產品中，沒有一個把記憶、任務、核准、長期身分放在同一份事件日誌；PactUI 的設計是這樣，其中記憶池與 Worker 還沒實作。

### 2.2 決策表單與驗收結果（新方向的呈現層）

取自 prototyper 產品定位驗證第 4 版（G3、G12），本次沒有重查。

| 產品 | 做到什麼 | 邊界（停在哪裡） |
|---|---|---|
| Claude 的多選提問 | 選項可附 HTML 視覺預覽 | 不存決策，回答完就沒了 |
| Codex 的規劃 | 先問幾題 | 附推薦預設，沒回答就採用 |
| Kiro 需求分析 | 找出模稜兩可、矛盾和缺漏，問用戶二選一 | 選項 B 是 Kiro 的提案、可讓 LLM 代答；問單條需求，不是架構決策 |
| CodeRabbit Verify、Momentic | 在 agent 外驗證，有結果報告 | 情境在實作後才定；結果沒有對回用戶的決策 |
| 各家 agent 的權限提示 | 執行中問「允許一次／總是允許／拒絕」 | 各自綁在自家介面，換 agent 就要換地方回答 |

**邊界整理**：上列產品中，沒有一個同時做到「中立呈現選項與取捨」「把決定存成持久紀錄」「把驗收結果對回決策」。

## 三、用戶使用目標與 PactUI 現況

用戶是一個用自己的 agent（Claude Code、Codex 等）開發的人，可能同時開好幾個 session。目標來自 chiayu 自己的情境（PactUI 的 vibe coder 情境、產品定位驗證 G3、G12、G13），**是推論，沒有訪談或量測**。

| # | 用戶想要的 | 對應的呈現層功能 | PactUI 現在 |
|---|---|---|---|
| U1 | 只處理真正需要自己決定的事，其他不用盯 | 把未決策區塊和衝突集中成一個待決清單 | 有待決頁＋徽章；內容是執行中的權限請求，不是架構決策 |
| U2 | 在哪裡都能很快回答（桌面、手機、編輯器） | 同一個決策多處同步，任一處回答就生效 | 有 Decision 多處同步、手機兩次點擊（規格；手機實機未驗） |
| U3 | 看得懂每個選項的取捨再決定，不被推薦帶著走 | 中立的選項與事實性取捨，不排序好壞，可以留給實作者 | 第一個選項固定是主要按鈕（primary），選項沒有取捨欄位 |
| U4 | 確認驗收期望值不要太累 | 從需求與決策產生條件，用戶只確認期望值 | 驗收條件是手寫的一行文字 |
| U5 | 知道做出來的東西有沒有通過自己定的條件，沒過的話卡在哪個決定 | 驗收結果附證據（指令與輸出），對回條件與決策 | 只有 `met` 勾選，agent 可以自己勾 |
| U6 | 不用為了這件事多開一個工具 | 能力層裝進用戶已有的 agent 或 IDE | PactUI 是另一個常駐服務與網頁 |

## 四、對照表

每一列：PactUI 的目標 → 代表的價值 → 現有產品做到什麼、停在哪裡（含使用成本）→ PactUI 現在 → 重疊率與價值（chiayu 評估）。

| # | PactUI 的目標 | 代表的價值 | 現有產品的功能與邊界 | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| P1 | **工作狀態與記憶屬於使用者**，任何介面與 agent 讀寫同一份 | 換工具不丟上下文 | Memorix 等記憶 MCP：免費、本機、支援十幾個 agent，只存記憶，沒有任務與核准。AGENTS.md：免費，是靜態說明檔 | 事件日誌＋投影已實作；記憶池未實作（M4） | |
| P2 | **介面可插拔**：看板、聊天、編輯器都是同一份狀態的視圖 | 依角色用習慣的介面 | ACP：任一 agent 接任一編輯器，沒有專案層共享狀態。Vibe Kanban、Cline Kanban：免費看板，狀態放在各自介面 | Web UI 四區殼層、看板已實作；介面套件機制只有規格（[08](../08-capabilities-api.md)） | |
| P3 | **Agent 來源與 harness 自選**，harness 由上下文、指揮流程、迴圈三層模組組成 | 可以替換與實驗工作方式 | 多數編排工具支援 10 種以上 agent；本次沒查到 harness 可替換的工具 | ACP agent 啟動、`builtin.focus` 已實作；三層模組只有規格（D-0015）。PactUI 的 harness 規定 agent 的做法（角色、流程、認領）；prototyper 的規則只管結果、不管做法（開發規格書第一節） | |
| P4 | **Worker**：長期身分、職責與記憶，換 agent 不失憶 | 長期責任不隨 chat 更迭 | 記憶 MCP 讓記憶跨工具保留；open-tag 有 agent 持久記憶；都沒有長期職責 | 未實作（M4） | |
| P5 | **多 session 不重複、不衝突**（白板＋懸賞，vibe coder 12 個 session） | 同時跑很多 agent 而不打架 | Cline Kanban 有任務相依；Vibe Kanban 有分支隔離；兩者文件沒提共享記憶與核准 | 未實作（M4） | |
| P6 | **Decision 是唯一的核准機制**：多處同步、任一處回答生效、手機兩次點擊；對外動作必經人 | 不管 agent 從哪裡開，需要人的事都集中到一個地方回答 | 各家 agent 的權限提示綁在自家介面；看板工具的文件沒提核准 | 已實作（M2）。是一次性請求；第一個選項固定 primary；沒有取捨欄位、沒有版本、不連到條件 | |
| P7 | **任務附驗收條件**，條件沒全達成要寫理由才能結案 | 完成要有標準 | Kiro 有規格與測試；任務管理工具有檢查清單；CodeRabbit Verify、Momentic 在 agent 外驗證，但情境在實作後才定、不對回決策 | 已實作：文字＋`met`；agent 可用 `pactui_update_task` 自己標成達成 | |
| P8 | **設計系統給 AI 讀**：元件附用途、規則、何時不用的 meta，catalog 可即時預覽 | AI 寫畫面時用既有元件、不亂做 | chiayu 自己的 Kallopis；一般元件庫沒有給 AI 讀的規則 meta（本次未逐一查） | 42 個元件附 meta、三套 theme、catalog 已實作；D-0012 寫明要沉澱到 Kallopis | |
| P9 | **事件日誌是唯一真相**，所有寫入都是追加事件，可稽核、可重播 | 每一步誰做的都查得到 | git、OpenSpec 的變更資料夾：紀錄是 repo 裡的檔案 | 已實作，存在伺服器的 SQLite；prototyper 的驗收紀錄要求是用戶 repo 裡只能新增的檔案（F19） | |
| P10 | **協定閘道**：ACP、MCP 對外 | 既有編輯器與 agent 不用改寫就能接 | ACP、MCP 已是標準，各家都支援 | MCP server（8 個工具）已實作；`pactui acp` 未實作（M3）。prototyper 規格寫明驗收不能只靠 MCP，要有 agent 跳不過的觸發點（G13） | |

## 五、PactUI 各部分和能力層功能的對應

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

## 六、另一種分工：PactUI 當宿主平台

### chiayu 的想法

原話（2026-12-15）：「我原本預計pactUI要成為提供核心底層、可插拔功能模組、並提供自由介面的服務。目前核心問題主要在於：若要將功能模組轉為『社群可開發』，如何確保功能能夠被他人採用並組出一套工作模式？其二是這個服務的導向族群可能以開發者為主。結合本專案的發想，可以由該服務負責呈現與ai底層，本專案只需要負責harness與畫面組合」

整理成三點：
- **PactUI 的原意**：核心底層＋可插拔功能模組＋自由介面的服務。
- **chiayu 自己點出的兩個問題**：模組開放給社群開發後，怎麼確保別人採用、並組出一套工作模式；對象可能以開發者為主。
- **分工**：PactUI 負責呈現與 AI 底層；prototyper 只負責 harness 與畫面組合，是 PactUI 上的一個模組。

### 對照表

本節的現有產品資料來自第二節與 prototyper 產品定位驗證；外掛市集、UI 協定、共享記憶的重新查證在 [03](03-module-platform-boundaries.md)。

| # | 目標 | 代表的價值 | 現有產品的功能與邊界（使用成本） | PactUI 現在 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|
| Q1 | **PactUI 提供核心與 AI 底層**：接 agent、事件日誌、Decision、即時同步 | 模組不必各自處理接 agent 與狀態 | Claude Code、Codex 本身就是 AI 底層，有 plugin、hook、MCP；Dify、n8n 提供 AI 工作流底層（可自架免費、雲端付費）。Decision 與驗收紀錄不是這些產品的獨立資料類型（本節沒重查） | 接 agent、事件日誌、Decision、即時同步已實作（M2） | |
| Q2 | **可插拔功能模組** | 依需要組功能 | MCP 生態、Claude Code 的 plugin、VS Code 擴充、Dify 與 n8n 的節點；外掛清單沒有模組間依賴（見 [03](03-module-platform-boundaries.md) 2.1） | 模組契約只有規格（D-0015） | |
| Q3 | **自由介面**，由 PactUI 負責呈現 | 依角色看同一份狀態，模組不必各做外殼 | 看板工具、各家 IDE；MCP Apps、A2UI、AG-UI 讓 agent 回傳介面畫在宿主裡（見 [03](03-module-platform-boundaries.md) 2.3） | Web UI 已實作；介面套件只有規格 | |
| Q4 | **社群開發的模組被採用，並組成一套工作模式** | 平台有人用，模組越多越好用 | MCP、VS Code 有既有的大量使用者；Dify、n8n 有範本市集；採用集中的資料見 [03](03-module-platform-boundaries.md) 第三節 | 沒有模組載入與市集 | |
| Q5 | **對象以開發者為主** | 早期使用者會自己寫模組、願意試 | 開發者工具的同類產品數量最多（第二節、[03](03-module-platform-boundaries.md) 第二節） | MVP 使用者是開發者＋PM（D-0001）；2026-12-15 起先限定 chiayu 自用（見 [03](03-module-platform-boundaries.md) 第五節） | |
| Q6 | **分工**：PactUI 做呈現與 AI 底層，prototyper 只做 harness 與畫面組合 | 兩個專案範圍都變小；prototyper 不必自帶伺服器與外殼 | 無直接對應（是 chiayu 自己兩個專案的切分） | prototyper 規格書第一節另寫了「能力層做成 plugin 或 MCP、裝進用戶已有的 agent」，兩者的關係是 prototyper 規格書的 S16 | |

## 修訂紀錄

- 2026-12-15 第 1 版（在 MiuDog/prototyper `research/PactUI轉向評估.md`）：讀本 repo 文件與程式（commit 2f54f04），列現有工具與缺口、用戶使用目標、辯論表與呈現層對應，並給了判定。
- 2026-12-15 第 2 版（同上）：新增第七節，chiayu 提出的分工（PactUI 當宿主），辯論表 Q1～Q6 與 Claude 的建議。
- 2026-12-16 第 3 版：照 chiayu 指示搬到本 repo `docs/analysis/`，並依 chiayu 2026-12-16 的規則改寫：拿掉判定、剩餘價值分級、「適合程度」欄、「判定會改變的條件」與 Claude 的建議；保留所有事實與來源，缺口改寫成邊界，最後一欄留給 chiayu 評估。第 1、2 版全文在 MiuDog/prototyper 的 git 歷史。
