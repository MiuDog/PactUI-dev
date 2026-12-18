# 09 下版本計畫（M2.5）：工作空間、模組導入與真實資料模型

> 依據：chiayu 的方向（工作空間為最上層、rail 加入工作介面、工作空間設定放核心能力）、[D-0025 模組規範](../decisions/0025-module-hot-plug.md)、[D-0026 Worker 是核心能力](../decisions/0026-worker-core.md)、[D-0027 工作空間取代 Team](../decisions/0027-workspace-top-scope.md)、[D-0028 資料來源是真相來源](../decisions/0028-workspace-source-of-truth.md)、[D-0029 計畫其餘選項](../decisions/0029-m2-5-design-choices.md)、[D-0015](../decisions/0015-harness-modules-and-contracts.md)、[工作空間結構](../sop/03-workspace-structure.md)

chiayu 對這一版的要求：「規劃好模組要如何導入到工作空間中、要暴露的 api、並將產品改成真實資料模型（不要用 mock，而是可以 crud 的具體資料格式）」。

本文件分兩種內容：

- **第二節是事實**：寫的是 commit `2992c86` 的程式，依據寫在位置欄。
- **第三節是已決定的事**：chiayu 回覆後定案，每題保留當時的選項與取捨作紀錄，決定記在 D-0027 至 D-0029。
- **其餘各節是依這些決定寫的提案**，一律視為「（建議）」。

## 1. 在里程碑中的位置

新增一個里程碑 **M2.5 工作空間與真實資料**，插在 M2（接上 agent）與 M3（編輯器）之間（建議）。

| 項目 | 內容 |
| :--- | :--- |
| 為什麼插在 M3 前面 | M3 之後的功能（Worker、記憶、白板、懸賞、模組管理）都掛在 scope 上。scope 從 Team 改成工作空間後再做，比做完再搬便宜 |
| 目標 | 工作空間成為伺服器上的真實實體；模組依 D-0025 導入工作空間並熱插拔到專案；Worker 與派工依 D-0026 成為核心能力；介面上所有資料都來自伺服器，可以新增、讀取、修改、刪除 |
| 展示 | 建兩個工作空間，各自加入不同工作介面、設定不同 LLM；在其中一個專案接上「流程」模組並推進任務步驟；接上「目標看板」，把卡片拖到代辦後由預設執行者排程執行，再接上「worker團隊」改派給指定的 Worker（第 6.8 節）；換到另一個工作空間看不到前一個的任何資料；重新整理與換一台瀏覽器後狀態都在 |
| 涉及的既有功能 | F-04（Team 改為工作空間）、F-05、F-18、F-22、F-23、F-31、F-36（AC-1、AC-2 的核心原語）、F-37（擴大為工作空間層的模組管理）、F-10（只做 W10 決定的部分）、F-08 AC-3（Worker 的先進先出佇列） |
| 不動的里程碑 | M3 至 M8 的內容不變，只把文中的 Team 換成工作空間（D-0027）；M4 的 Worker 改為在本版的核心 Worker 上加記憶、範本與權限交集 |

## 2. 現況（事實，commit `2992c86`）

### 2.1 伺服器與協定

| 項目 | 現況 | 位置 |
| :--- | :--- | :--- |
| 範圍 | Org → Team → Project；事件的 scope 只有 `org`、`team`、`project` 三種 | `packages/protocol/src/common.ts` 的 `Scope` |
| 儲存 | SQLite，事件表主鍵 `(scope_id, seq)`；投影表 `orgs`、`users`、`teams`、`team_members`、`projects`、`tasks`、`runs`、`transcript_entries`、`decisions`、`runners`、`environments`、`agent_sources` 等；遷移以 `PRAGMA user_version` 遞增 | `apps/server/src/storage/sqlite.ts` |
| 實體 | Org、User、Team、Project、Task、Run、Decision、Runner、ExecutionEnvironment、AgentSource 有投影；Worker、記憶、產出物、共享集合沒有 | `packages/protocol/src/entities.ts`、`agents.ts` |
| Worker | 規格寫在 [spec/02 §4.3](02-data-model.md#43-workerd-0006)，屬於 Team 或 Project，排在 M4（F-10）；程式只有 Task 的 `assignee: {kind: user\|worker, id}` 與 Run 建立時選填的 `workerId`，沒有 Worker 實體、佇列或排程 | `entities.ts`、[spec/03 §2.6](03-api.md#26-run-與-session) |
| Project 的 `workspace` 欄位 | 指執行目錄：`{environmentId, rootPath, mode, branch, isolation}` | `entities.ts` 的 `Workspace` |
| Project 的模組 | `modules: {id, version}[]`；事件 `project.module_installed`、`project.module_removed` 的 reducer 已有，但沒有 REST 端點，也沒有模組登錄表 | `apps/server/src/core/reducer.ts` |
| agent 來源、Runner、執行環境 | 都屬於 Team（`teamId`），端點在 `/teams/{T}/agent-sources`、`/teams/{T}/runners`、`/teams/{T}/environments` | `apps/server/src/http/agent-routes.ts` |
| 金鑰 | agent 來源設定的環境變數可寫 `secret:<NAME>`，執行時從伺服器環境變數 `PACTUI_SECRET_<NAME>` 取值，資料庫只存參照 | `apps/server/src/harness/execution.ts` |
| LLM 呼叫 | 伺服器沒有統一的 LLM 呼叫層；Ollama 來源會被拒（F-17 未實作） | `execution.ts` |
| MCP 工具 | 8 個：`pactui_get_context`、`list_tasks`、`get_task`、`create_task`、`update_task`、`request_decision`、`get_decision`、`post_message` | `packages/protocol/src/mcp.ts` |
| 驗收條件 | `{id, text, met}`，沒有類型 | `entities.ts` |

### 2.2 Web 原型裡不是真實資料的地方

| 資料 | 現在存在哪裡 | 位置 |
| :--- | :--- | :--- |
| 工作空間清單、目前工作空間、rail 順序、核心能力 | 瀏覽器 `localStorage` 的 `pactui.workspaces.v1`，首次載入時放三個示範工作空間 | `apps/web/src/workspace/workspaceModel.ts`、`workspaceStore.ts` |
| 「流程」頁的任務、任務類型、步驟、驗收條件的類型、待決 | 寫死在程式裡的 `DEMO_TASKS`，只存在瀏覽器記憶體 | `apps/web/src/features/sop/sopModel.ts` |
| 整個 API（`dev:mock` 模式） | 瀏覽器內的模擬 client，含模擬隊友與模擬 agent | `apps/web/src/data/mockClient.ts`、`mockAgents.ts`、`seed.ts` |
| 工作介面目錄 | 程式內的 registry，`interfaceCatalog` 由第一方元件註冊 | `apps/web/src/registry/registry.ts` |

### 2.3 工作空間結構文件列出的缺口

[sop/03](../sop/03-workspace-structure.md#對不上的地方) 列了九項，本計畫的處理方式見第十節。

## 3. 已決定的事（D-0027 至 D-0029）

| # | 問題 | 當時的選項與取捨 | 決定 | 改選時要動的地方 |
| :--- | :--- | :--- | :--- | :--- |
| W1 | 工作空間和 Team 是什麼關係？ | **A. 工作空間取代 Team**：Org → 工作空間 → 專案。概念只有一個；Team 原本的成員、設定、Runner、執行環境、agent 來源都搬到工作空間。改動面最大（協定、API、文件裡的 Team 全部改名）。F-31 AC-2「每個 Team 有獨立的成員、Worker、Project 與資產」原本就和工作空間的「環境各自獨立」相同。<br>**B. 工作空間包含多個 Team**：Org → 工作空間 → Team → 專案。保留 Team 當人的分組，多一層要維護，權限多一層交集。<br>**C. 工作空間一對一包住一個 Team**：伺服器保留 Team，工作空間是另一個實體，帶 `teamId` 與 rail、核心能力。改動最小，但同一件事有兩個名字，API 仍要用 `teamId` 找資源 | A（已決定，[D-0027](../decisions/0027-workspace-top-scope.md)）。chiayu：「workspace 類似 obsidian 的 vault、discord 的 server」 | 選 B 或 C 時：第五節範圍模型、第七節 `workspaceId` 欄位、第八節路徑、第九節遷移要改；C 的話第九節改成「每個 Team 建一個工作空間」 |
| W2 | 「工作空間具有資料來源」（D-0025）的資料來源指什麼？ | **A. 一個新實體「資料來源」**：工作空間登記多個資料來源（PactUI 自己的工作狀態、git repo 或資料夾、外部連接器、HTTP API），模組宣告要讀哪幾種；使用者在工作空間設定接上。<br>**B. 只指 PactUI 自己的工作狀態**：任務、待決、記憶等就是唯一的資料來源，外部資料等 M7.5 的連接器。<br>**C. 每個模組自己帶資料來源設定**：不放在工作空間層 | 都不是，改為：每個工作空間只有一個資料來源，就是它所有資料與上下文的真相來源（已決定，[D-0028](../decisions/0028-workspace-source-of-truth.md)）。chiayu：「包含所有資料、上下文的真相來源」。做法見第 7.5 節 | 已依決定改寫第 6.2、6.5、7.5、8.1 節；原本 A 的 DataSource 實體與模組的 `dataSources` 宣告已刪除 |
| W3 | 「在任何專案熱插拔」和「工作空間是最上層」怎麼對齊？ | **A. 兩段式**：模組先安裝到工作空間（一次性的信任與權限確認、工作空間層設定），再接到工作空間內任一專案（熱插拔，不再問權限）。工作介面放在工作空間的 rail，顯示目前專案的資料。<br>**B. 只到工作空間層**：安裝即對工作空間所有專案生效，沒有專案層的接上與拔掉。<br>**C. 只到專案層**：每個專案各自安裝，權限每次都問；工作空間層只放 rail | A（已決定，D-0029） | B：刪掉第七節的 ModuleAttachment 與對應端點；C：權限確認改到專案層，rail 的工作介面在沒接上的專案顯示「沒有接上」 |
| W4 | Project 現有的 `workspace` 欄位（執行目錄）改叫什麼？ | **A. `workdir`（工作目錄）**；**B. `checkout`**；**C. 保留舊名**，新概念改叫別的名字（例如 space） | A（已決定，[D-0029](../decisions/0029-m2-5-design-choices.md)），[D-0021](../decisions/0021-workspace-isolation.md) 的「工作區隔離」對應改稱「工作目錄隔離」。chiayu 問「project 內還有工作空間？」：沒有，這個欄位只是 Run 的執行目錄，改名後「工作空間」只指最上層 | 第七節 Project 欄位、第八節 `PUT /projects/{P}/workdir`、Runner 協定的 `workspace.prepare` 名稱 |
| W5 | 這一版的 LLM 核心能力做到哪裡？ | **A. 只存設定與連線檢查**：工作介面讀得到「用哪個模型」與檢查結果，實際呼叫留到之後。<br>**B. 加上伺服器端統一呼叫端點**：模組經 `llm:invoke` 權限呼叫，金鑰不出伺服器；要處理串流、計費、逾時。<br>**C. 不設 LLM 層**，模型設定繼續放在各 agent 來源的環境變數 | B（已決定，[D-0030](../decisions/0030-llm-api-for-harness.md) 取代 D-0029 的 A），不含串流與計費 | B：WP3 多一項，新增一條驗收條件 |
| W6 | 模組自己的資料（例如流程模組的「任務類型、目前步驟」）存在哪裡？ | **A. 共享集合與記錄**（D-0015 的核心原語，原排在 M4，提前做最小版）：核心不認識模組欄位，模組拔掉後資料保留唯讀。<br>**B. 直接加欄位到核心實體**（例如 Task 加 `sopType`、`sopStep`）：快，但模組語意進了核心，違反 D-0015 與 D-0025 第 3 條的熱插拔 | A（已決定，D-0029） | B：刪掉 WP4，SOP 欄位改寫進第七節的 Task |
| W7 | 瀏覽器原型裡的工作空間要不要搬進伺服器？ | **A. 第一次登入時提示**：接伺服器的那一個併入遷移後的工作空間；另外兩個列出來讓使用者勾選要不要建立；示範任務不搬。<br>**B. 全部自動建立**。<br>**C. 不搬**，直接丟棄 | A（已決定，D-0029） | B、C 只改第 9.3 節 |
| W8 | `dev:mock`（瀏覽器內模擬整個 API）怎麼處理？ | **A. 從產品移除**，示範資料改由 `seed-dev` 腳本寫進真實資料庫；元件測試改用測試專用的假 client。<br>**B. 保留給開發預覽**，但產品建置不含。<br>**C. 不動** | A（已決定，D-0029） | B：V-10 改為只檢查產品建置 |
| W9 | 「把工作空間打包成範本」這一版做到哪？ | **A. 只定範本格式**（第 7.9 節），不做畫面與匯入匯出。<br>**B. 做匯出與匯入**（JSON 檔），不做範本市集。<br>**C. 不做** | A（已決定，D-0029） | B：WP 多一項，新增一條驗收條件 |
| W10 | Worker 核心能力這一版先做到哪？（D-0026） | **A. 最小核心**：Worker 登錄（名稱、職責、綁定的 agent 來源與執行環境、狀態）、指派、派工佇列與排程時間；個人記憶、範本繼承、權限交集仍在 M4。<br>**B. 整個 F-10 提前**：記憶、範本、指揮者權限一起做，M2.5 變大，M4 變小。<br>**C. 只定介面**：Worker 仍排在 M4，本版的模組直接指定 agent 來源；「目標看板」要等 M4 才能改派給 Worker | A（已決定，D-0029） | B：WP10 加入記憶與範本，新增一條驗收條件；C：刪掉第 7.6a、7.6b 節與 WP10，看板的 `assignee` 改存 agent 來源 |
| W11 | 沒有任何和 Worker 有關的模組時，工作交給誰？ | **A. 每個工作空間自動有一位「預設執行者」**：綁定核心能力的第一個 agent 來源；模組一律交給某位 Worker，介面不用分兩種情況。<br>**B. 指派可以留空**：留空時核心直接用預設 agent 來源建立 Run，不經 Worker。<br>**C. 一定要先建 Worker 才能派工** | A（已決定，D-0029） | B：`Dispatch.workerId` 改為可空，佇列分成 Worker 佇列與共用佇列；C：V-13 改為沒有 Worker 時回 `core_missing` |
| W12 | Worker 的新增與管理畫面屬於誰？ | **A. API 在核心，畫面在「worker團隊」模組**：沒接上該模組時，設定頁只顯示預設執行者；接上後才有多位 Worker 的管理畫面與指派選單。<br>**B. 畫面也在核心**：工作空間設定一直有 Worker 管理頁，「worker團隊」模組只做編組與分工規則。<br>**C. 由「worker團隊」模組提供 API 與畫面**：和 D-0026 第 1 條衝突，只在重新決定 D-0026 時才成立 | A（已決定，D-0029） | B：第 6.7 節的 `pactui.workers` 改為系統設定，「worker團隊」改為只帶 harness 層 |
| W13 | 拖到「代辦」之後怎麼排程？ | **A. 每位 Worker 一條先進先出佇列**，一次跑一個，卡片可指定最早開始時間（沿用 F-08 AC-3）。<br>**B. 依卡片在看板上的順序**，看板重新排序會改變佇列順序。<br>**C. 不排隊**，拖到代辦就立即各自建立 Run | A（已決定，D-0029） | B：派工多一個 `rank` 欄位，看板的移動動作同步呼叫 `PATCH /dispatches/{id}`；C：刪掉佇列，V-13 改寫 |

## 4. 名詞（建議）

加進 [concept/02](../concept/02-concepts.md) 的名詞表。

| 名詞 | 指什麼 | 程式名稱 |
| :--- | :--- | :--- |
| 工作空間 | 最上層範圍，像 Obsidian 的 vault、Discord 的 server；裡面的專案、資料、模組、核心能力、成員都和其他工作空間分開 | `Workspace`，ID 前綴 `wsp` |
| 核心能力 | 工作空間共用的底層能力：LLM、agent 來源、執行環境、Worker 與派工（D-0026） | `CoreCapabilities` |
| Worker | 長期存在、有職責的執行者，綁定 agent 來源與執行環境；所有模組透過核心把工作交給它 | `Worker`，`wkr`（既有前綴） |
| 預設執行者 | 每個工作空間自動建立的一位 Worker（W11） | `Worker.isDefault` |
| 派工 | 交給某位 Worker 的一份工作：prompt、關聯任務、最早開始時間、排隊狀態；開始執行時產生 Run | `Dispatch`，`dsp` |
| 資料來源 | 工作空間所有資料與上下文的真相來源，每個工作空間一個（D-0028） | 工作空間 scope 的事件日誌與 blob；沒有獨立實體 |
| 外部參照 | 資料來源記下的外部位置，例如程式碼 repo；內容不在資料來源裡，關於它的紀錄在資料來源裡 | `Project.workdir` 等欄位 |
| 模組 | 開發者或 agent 打包的功能單位，可帶工作介面、harness 層、資料集合、動作 | `Module`，ID 是反向網域字串，例如 `pactui.sop` |
| 模組安裝 | 模組進入某個工作空間，並取得使用者核准的權限 | `ModuleInstallation`，`mdi` |
| 接上（熱插拔） | 已安裝的模組接到工作空間內某個專案；可隨時拔掉 | `ModuleAttachment`，`mda` |
| 工作介面 | 模組提供、可以放進 rail 的畫面 | `WorkspaceInterface`（rail 上的一項），`wif` |
| LLM 端點 | 一組模型供應者、模型名稱、網址與金鑰參照 | `LlmEndpoint`，`llm` |
| 工作目錄 | 原本 Project 的 `workspace` 欄位，指 Run 的執行目錄（W4） | `workdir` |

## 5. 範圍模型（照 W1-A）

```mermaid
flowchart TD
  Org --> W1[工作空間 A]
  Org --> W2[工作空間 B]
  W1 --> Core[核心能力：LLM 端點、agent 來源、執行環境、Runner、Worker 與派工]
  W1 --> DS[資料來源：所有資料與上下文的真相來源]
  W1 --> Inst[模組安裝]
  W1 --> Rail[rail：工作介面]
  W1 --> P1[專案]
  W1 --> P2[專案]
  Inst -. 接上 .-> P1
  P1 --> T[任務、Run、待決、記錄]
```

| 規則 | 內容 |
| :--- | :--- |
| 隔離 | 跨工作空間存取一律回 404（沿用「跨 scope 無權存取回 404」）；Run token 與外部 session token 只限一個專案，讀不到同工作空間的其他專案 |
| 事件 scope | `org`、`workspace`、`project` 三種；原本的 `team` 由 upcaster 讀成 `workspace`（第 9.1 節） |
| 系統設定 | 帳號、外觀、語言不屬於任何工作空間 |
| 繼承與沉澱 | 原本「Team 資產」改為「工作空間資產」，規則不變（[concept/03](../concept/03-scope-model.md)） |
| Personal 模式 | 可以建立多個工作空間並切換；成員管理仍隱藏（F-31 AC-1 改寫） |

## 6. 模組導入工作空間

### 6.1 規範（已決定，[D-0025](../decisions/0025-module-hot-plug.md)）

chiayu 原話：「工作空間具有資料來源，所有模組可以由開發者或agent開發並打包，在任何專案熱插拔，接上後便可以根據模組呈現資訊或使用規定好的方式進行互動。」

以下 6.2 至 6.7 是照這條規範寫的契約（建議）。

### 6.2 模組套件的格式

一個模組是一個套件（zip 或目錄），根目錄放 `pactui.module.json`。第一方功能也是模組，只是隨程式內建，不經上傳。

```ts
interface ModuleManifest {
  specVersion: 2;
  id: string;                       // 反向網域，例如 "pactui.sop"、"acme.timeline"；全 Org 唯一
  version: number;                  // 整數，發布後不可變
  displayVersion?: string;          // 給人看的 semver
  name: string;                     // ≤ 40 字
  description?: string;             // ≤ 500 字，Markdown
  author: { kind: "user" | "agent"; name: string; runId?: string };   // D-0025 第 2 條：agent 打包時記下 Run

  // 需要的核心能力（D-0025 第 1 條；資料一律從工作空間的資料來源讀，見 6.5）
  requiresCore?: ("llm" | "agents" | "runtime" | "workers")[];   // 缺少時工作介面顯示「未設定」狀態，不報錯

  // 接上後呈現什麼（D-0025 第 4 條）
  interfaces?: InterfaceContribution[];                // 可放進 rail 的工作介面
  panels?: PanelContribution[];                        // inspector 分頁、記錄渲染器、設定頁
  // 接上後怎麼互動（D-0025 第 5 條）
  collections?: CollectionDecl[];                      // 模組擁有的資料集合
  actions?: ActionDecl[];                              // 唯一的寫入方式；UI、REST、MCP 共用
  harness?: { layer: "context" | "command" | "loop"; entry: string; provides?: string[]; interfaces?: InterfaceAdaptation }[];  // D-0015 三層

  requires?: { contracts?: string[]; modules?: { id: string; minVersion: number }[] };
  reads?: FieldRead[];                                 // D-0028：接到工作空間後自動可讀的欄位
  capabilities: Capability[];                          // 寫入與其他能力；安裝時和 reads 一起列給使用者核准
  configSchema?: JsonSchema;                           // 每個工作空間一份設定
  entry?: string;                                      // 上傳模組的前端進入點（沙盒 iframe，見 sdk/ui §3）
  migrations?: { from: number; to: number; entry: string }[];   // 升級時轉換自己的記錄
}

interface FieldRead {
  source:                           // 讀哪一種資料狀態
    | "workspace" | "core" | "project" | "task" | "decision" | "run" | "worker" | "dispatch" | "member"
    | `collection:${string}`;       // 任一模組的集合，例如 "collection:pactui.sop:task_state"
  fields: string[];                 // 欄位路徑，例如 ["id", "title", "status", "assignee", "acceptance[].level"]；不接受 "*"
  scope: "workspace" | "project";   // project：只讀接上的專案
  where?: Record<string, unknown>;  // 選用的固定條件，例如 { "status": ["todo", "doing"] }
}

interface InterfaceContribution {
  id: string;                       // 模組內唯一，例如 "main"；完整 id 為 "<moduleId>/<id>"
  label: string;                    // ≤ 6 個中文字
  icon: string;                     // 單色 SVG（currentColor）
  stage: { view: string };
  sidebar?: { view: string };
  needsProject: boolean;            // true：顯示目前專案的資料，專案沒接上此模組時顯示「沒有接上」與接上按鈕
  badge?: "none" | "count" | "dot";
  mobile?: { priority: "high" | "normal" | "low" };
}

interface CollectionDecl {
  name: string;                     // 集合 id 為 "<moduleId>:<name>"
  scope: "workspace" | "project";
  contract?: string;                // 例如 "sop.task_state@1"
  schema: JsonSchema;               // 驗證 Record.data
  states?: string[];
}

interface ActionDecl {
  name: string;                     // 動作 id 為 "<moduleId>.<name>"
  inputSchema: JsonSchema;
  outputSchema?: JsonSchema;
  exposeTo: ("ui" | "agent" | "api")[];
  effect: "read" | "write_internal" | "external";     // D-0019
  roles?: WorkspaceRole[];
}

type Capability =
  | "task:write" | "decision:answer" | "run:control"     // 讀取改由 reads 宣告；舊的 *:read 能力視為讀取該實體全部非敏感欄位，只為相容保留一版
  | "memory:read" | "memory:write" | "message:read" | "message:write"
  | "action:invoke" | "subscribe:project"
  | "context:read" | "storage:module"
  | "worker:manage" | "dispatch:create" | "dispatch:cancel"     // D-0026：模組使用 Worker 的權限
  | "llm:invoke";                    // D-0030：ctx.llm.complete，只在 requiresCore 含 llm 的動作
```

和既有格式的關係：`interfaces`、`panels` 取代 [sdk/ui §3.1](../sdk/ui.md#31-manifest最終格式) `UiPackageManifest` 的 `contributes`；`harness` 沿用 [spec/05](05-harness-spec.md) 的模組形狀；`collections`、`actions` 沿用 [spec/02 §4.11b](02-data-model.md#411b-協作leasecollabdocpresenced-0013)。舊的 UI 套件與 harness 套件視為只帶其中一部分的模組。

### 6.3 開發與打包（D-0025 第 2 條）

開發者與 agent 走同一條路：

| 步驟 | 開發者 | agent | 結果 |
| :--- | :--- | :--- | :--- |
| 建立骨架 | `pactui module init <id>` | MCP 工具 `pactui_module_scaffold` | 目錄內有 `pactui.module.json` 與範例 view |
| 檢查 | `pactui module check` | `pactui_module_check` | manifest 驗證、schema 驗證、動作與 view 對得上、權限清單 |
| 打包 | `pactui module pack` | `pactui_module_pack` | `<id>-<version>.zip` 與 SHA-256 |
| 發布到 Org 目錄 | `POST /modules` | `pactui_module_publish` | 事件 `module.published`；agent 發布時先開一個 `approval` 類 Decision，人核准後才寫入 |

agent 發布的模組在目錄上標示作者為 agent 與它的 Run，安裝時權限一樣要人核准。

### 6.4 生命週期

```mermaid
stateDiagram-v2
  [*] --> published: 發布到 Org 目錄
  published --> installed: 安裝到工作空間（核准權限）
  installed --> attached: 接上專案（熱插拔）
  attached --> installed: 從專案拔掉
  installed --> disabled: 停用
  disabled --> installed: 啟用
  installed --> [*]: 從工作空間移除
```

| 動作 | 誰可以做 | 發生什麼 | 事件 |
| :--- | :--- | :--- | :--- |
| 安裝 | Personal：本人；Team：工作空間 owner、maintainer | 檢查 `requires`（缺少時回 `module_dependency_missing` 並列出可提供的模組）；使用者核准 `capabilities`；寫入工作空間層設定的預設值；註冊 `scope: workspace` 的集合 | `module.installed` |
| 加入 rail | 同上 | 模組的工作介面出現在 rail；可以只加入其中幾個 | `interface.added` |
| 接上專案 | Personal：本人；Team：專案 lead 以上 | 註冊 `scope: project` 的集合；harness 層加入該專案的組合；模組開放給 agent 的動作 1 秒內出現在該專案 MCP 的 `tools/list`（送 `list_changed`）；不重啟任何程序 | `module.attached`（專案 scope） |
| 拔掉 | 同上 | 動作從 `tools/list` 消失；記錄保留唯讀；進行中的 Run 下一回合起不再注入該模組的上下文 | `module.detached` |
| 升級 | 安裝者 | 新版需要新權限時要重新核准；執行 `migrations`；已接上的專案一起換版 | `module.upgraded` |
| 停用、啟用 | 安裝者 | 停用後工作介面顯示「已停用」，動作回 `module_disabled`，記錄可讀 | `module.disabled`、`module.enabled` |
| 移除 | 安裝者 | 先自動從所有專案拔掉；記錄保留唯讀；rail 上的項目移除 | `module.uninstalled` |
| 改設定 | 安裝者 | 依 `configSchema` 驗證 | `module.config_changed` |

### 6.5 模組怎麼讀核心能力與資料來源（D-0028）

- 資料來源只有一個，就是工作空間本身：任務、待決、Run、Worker、派工、模組的記錄與設定、rail 都存在裡面，記憶、對話紀錄、產出物這些上下文也是。模組、介面、agent、API 都只是它的檢視，不另存一份當真相；模組自己的快取必須能從資料來源重建。
- 模組讀資料靠 manifest 的 `reads` 宣告欄位，接到工作空間就自動可讀（第 6.5a 節）；`context:read` 讀組好的上下文（`GET /workspaces/{W}/context`）。
- 核心能力只有一個入口：REST `GET /workspaces/{W}/core`、`GET /workspaces/{W}/workers`；前端是 Host Bridge 的 `host.core`；agent 是 MCP 的 `pactui_get_context`。三者回同一份「核心能力檢視」（第 8.3 節），**不含任何金鑰的值**。
- 寫入只經過核心的端點或模組宣告的動作，每次寫入都是資料來源裡的一個事件。
- 交出工作只有一個入口：`POST /workspaces/{W}/dispatches`（第 8.1 節），前端是 `host.dispatch`，agent 是 MCP 的 `pactui_dispatch`。模組不能自己建立 Run，也不能自己建立 Worker（W12-A 時只有拿到 `worker:manage` 的模組可以）。
- 變更時推 `workspace.core_changed`、`worker.*`、`dispatch.*`、`record.*` 事件，工作介面 1 秒內跟著更新，不需要重新整理（原型 `useCoreCapabilities` 的行為改由伺服器事件驅動）。
- `requiresCore` 有缺時，工作介面照原型的做法顯示「未設定」與「修改核心能力」按鈕；動作需要該能力時回 `422 core_missing`，`details.missing` 列出缺什麼。

### 6.5a 接上就能讀：欄位宣告（D-0028 第 4 條）

chiayu：「真相來源只有該工作空間內的資料狀態，當然不包含敏感資訊，只需要各確保模組介面接到工作空間就能自動讀取特定欄位取得資訊」。

| 步驟 | 做法 |
| :--- | :--- |
| 宣告 | 模組在 manifest 的 `reads` 列出要讀的資料種類與欄位（上方 `FieldRead`）。只能列欄位，不能用萬用字元 |
| 核准 | 安裝到工作空間時，安裝畫面把 `reads` 和其他權限一起列出，使用者核准一次（D-0029 的 W3） |
| 自動可讀 | 安裝後，`scope: workspace` 的欄位立即可讀；接上某個專案後，該專案 `scope: project` 的欄位立即可讀。不需要另外設定連線、填欄位對應或寫查詢 |
| 只看到宣告的欄位 | 伺服器依 `reads` 把資料裁成只有宣告的欄位再回給模組，事件推送也一樣裁過；沒宣告的欄位不出現在回應裡，而不是回錯誤 |
| 敏感資訊不可讀 | 資料來源本來就不存金鑰的值；另外有一份不可宣告的欄位清單：`LlmEndpoint.keyRef`、成員的電子郵件與登入資訊、Run 與外部 session 的 token、`Worker.binding.config` 中標為敏感的欄位。宣告這些欄位的模組在檢查與上傳時就被拒（`pactui module check` 與 `POST /modules` 回 422 `field_not_readable`） |
| 升級 | 新版 `reads` 多了欄位時，升級要重新核准；少了欄位直接生效 |

讀取的入口見第 8.1 節的 `GET /workspaces/{W}/modules/{moduleId}/data/{source}`、第 8.6 節的 `host.data`；agent 經 MCP 呼叫模組動作時，動作拿到的也是同一份裁過的資料。

### 6.6 接上後怎麼呈現與互動（D-0025 第 4、5 條）

| 介面 | 呈現 | 互動 |
| :--- | :--- | :--- |
| Web 桌面、PWA | 模組的 `interfaces`、`panels` | 按鈕呼叫模組的動作 |
| 編輯器（ACP）、CLI 外部 session | 模組 harness 上下文層提供的 prompt 片段 | `exposeTo` 含 `agent` 的動作，以 MCP 工具出現 |
| API、SDK | `GET` 集合與記錄 | `POST /actions/{actionId}/invoke` |

寫入只有動作一條路：記錄不能用通用的 PATCH 改，避免「畫面能改、agent 不能改」的分歧（D-0015）。

### 6.7 第一方功能改成內建模組

| 模組 id | 工作介面 | needsProject | requiresCore | 集合 |
| :--- | :--- | :--- | :--- | :--- |
| `pactui.overview` | 總覽 | 否 | | |
| `pactui.sop` | 流程 | 是 | `agents`、`runtime`（缺時顯示派不出去）；`llm` 可選（判斷類驗收） | `pactui.sop:task_state`（第 7.8 節） |
| `pactui.board` | 看板 | 是 | | |
| `pactui.chat` | 對話 | 是 | `agents` | |
| `pactui.runs` | Run | 是 | `agents`、`runtime` | |
| `pactui.decisions` | 待決 | 否（列出整個工作空間） | | |
| `pactui.workers` | worker團隊（W12-A：多位 Worker 的管理畫面與指派選單） | 否 | `agents`、`workers` | |
| `pactui.memory` | 記憶 | 是 | | |

`pactui.settings` 是系統功能，不是模組。內建模組在新工作空間預設已安裝、未接上任何專案；新工作空間的 rail 預設只有「流程」，和原型相同。

### 6.8 範例：「目標看板」與「worker團隊」怎麼經由工作空間組合（D-0026）

chiayu 的例子：「使用者接上「目標看板」模組，就可以用看板模式規劃要送出的prompt(例如手動從計劃中拖曳到代辦，agent就會排程並執行）。未來如果使用者加上「worker團隊」模組，可以將看板的指派對象改為指定的worker」。以下照暫採的選項寫。

**目標看板**（`example.goal-board`，示範用的第三方模組）

```json
{
  "specVersion": 2, "id": "example.goal-board", "version": 1, "name": "目標看板",
  "author": { "kind": "user", "name": "chiayu" },
  "requiresCore": ["agents", "workers"],
  "reads": [
    { "source": "task", "scope": "project", "fields": ["id", "title", "status", "assignee"] },
    { "source": "worker", "scope": "workspace", "fields": ["id", "name", "status", "isDefault"] },
    { "source": "dispatch", "scope": "project", "fields": ["id", "workerId", "status", "runId", "error.message"] },
    { "source": "core", "scope": "workspace", "fields": ["agents[].name", "agents[].availability", "missing"] }
  ],
  "capabilities": ["task:write", "action:invoke", "dispatch:create", "dispatch:cancel", "subscribe:project"],
  "interfaces": [{ "id": "main", "label": "目標看板", "icon": "<svg …/>", "stage": { "view": "board" }, "needsProject": true, "badge": "count" }],
  "collections": [{
    "name": "card", "scope": "project", "contract": "goal-board.card@1",
    "states": ["計劃", "代辦", "進行", "完成"],
    "schema": {
      "type": "object", "required": ["title", "prompt"],
      "properties": {
        "title": { "type": "string", "maxLength": 120 },
        "prompt": { "type": "string", "maxLength": 20000 },
        "taskId": { "type": ["string", "null"], "pattern": "^tsk_" },
        "workerId": { "type": ["string", "null"], "pattern": "^wkr_" },
        "notBefore": { "type": ["string", "null"], "format": "date-time" },
        "dispatchId": { "type": ["string", "null"], "pattern": "^dsp_" },
        "rank": { "type": "string" }
      }
    }
  }],
  "actions": [
    { "name": "create_card", "exposeTo": ["ui", "agent", "api"], "effect": "write_internal", "inputSchema": { "…": "title、prompt、workerId?" } },
    { "name": "move", "exposeTo": ["ui", "agent", "api"], "effect": "write_internal", "inputSchema": { "…": "recordId、to、before?、after?" } },
    { "name": "assign", "exposeTo": ["ui", "agent", "api"], "effect": "write_internal", "inputSchema": { "…": "recordId、workerId" } }
  ]
}
```

| 使用者做什麼 | 模組做什麼 | 核心做什麼 |
| :--- | :--- | :--- |
| 在「計劃」欄寫一張卡片的 prompt | `create_card` 建記錄，狀態 `計劃`，`workerId` 為 null | 寫 `record.created` |
| 把卡片拖到「代辦」 | `move` 改狀態為 `代辦`；建立一筆派工：`workerId` 為卡片的指派對象，空的話用核心能力的預設執行者；把 `dispatchId` 寫回卡片 | 寫 `dispatch.queued`，放進該 Worker 的佇列；輪到時以 Worker 綁定的 agent 來源與執行環境建立 Run，寫 `dispatch.started`，派工的 `runId` 指向該 Run |
| 等待 | 訂閱 `dispatch.*`：開始時卡片移到「進行」，結束時移到「完成」或回到「代辦」並標示失敗 | Run 結束時寫 `dispatch.finished` 或 `dispatch.failed` |
| 把「代辦」的卡片拖回「計劃」 | `move` 改狀態並取消派工 | 尚未開始的派工寫 `dispatch.cancelled`；已開始的回 409 `dispatch_started`，要先取消 Run |

**接上「worker團隊」之後**（`pactui.workers`，W12-A）

| 變化 | 說明 |
| :--- | :--- |
| 工作空間設定多出 Worker 管理頁 | 新增「前端」「測試」兩位 Worker，各自綁定不同 agent 來源；呼叫的是核心的 `POST /workspaces/{W}/workers`，模組只提供畫面 |
| 看板卡片出現指派選單 | 看板讀的是核心的 Worker 清單（`host.workers.list()`）；清單只有預設執行者時看板不顯示選單，多於一位時顯示。這個規則寫在看板裡，看板不知道「worker團隊」存在 |
| 改派 | 看板的 `assign` 動作把 `workerId` 改成「測試」；之後拖到代辦的卡片進入「測試」的佇列 |
| 拔掉「worker團隊」 | 已建立的 Worker 仍在核心，派工照常；只是少了管理畫面（W12-A） |

這個範例就是 D-0026 的理由：如果 Worker 由「worker團隊」模組提供，看板就要依賴那個模組，沒接上時無法派工，接上後看板還得改版去讀它的資料。

## 7. 資料模型

所有實體另含 `createdAt`、`updatedAt`（ISO 8601 UTC）與 `version`（該實體最後一個事件的 seq），以下不重複列。ID 一律 `<前綴>_<ULID>`。

### 7.1 新增的 ID 前綴

| 前綴 | 實體 |
| :--- | :--- |
| `wsp` | Workspace（舊資料的 `team_` 也接受，第 9.1 節） |
| `llm` | LlmEndpoint |
| `mdi` | ModuleInstallation |
| `mda` | ModuleAttachment |
| `wif` | WorkspaceInterface |
| `wtp` | WorkspaceTemplate（只預留） |
| `dsp` | Dispatch（派工） |

Worker 沿用既有的 `wkr`。

### 7.2 Workspace

| 欄位 | 型別 | 限制 | 說明 |
| :--- | :--- | :--- | :--- |
| `id` | `wsp_*` | 不可變 | |
| `orgId` | `org_*` | 不可變 | |
| `name` | string | 1 至 80 字 | |
| `description` | string | 0 至 500 字 | |
| `icon` | string \| null | emoji 或 1 至 2 字 | 切換鈕顯示 |
| `status` | `active` \| `archived` | | 封存後唯讀，不出現在切換清單 |
| `members` | `{userId, role}[]` | 至少一位 owner | role：`owner`／`maintainer`／`member`／`viewer`（沿用 TeamRole） |
| `core` | CoreCapabilities | | 第 7.3 節 |
| `settings` | object | | 預設 harness、記憶保留政策（原 Team settings） |
| `templateRef` | `{templateId, version}` \| null | | 從範本建立時記錄 |

### 7.3 CoreCapabilities（存在 Workspace 內）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `llmEndpointId` | `llm_*` \| null | 工作空間預設的 LLM |
| `agentSourceIds` | `src_*[]` | 這個工作空間可派工的 agent 來源，順序即預設優先順序 |
| `defaultEnvironmentId` | `env_*` \| null | 預設執行環境 |
| `defaultWorkerId` | `wkr_*` \| null | 預設執行者（W11-A：工作空間建立時自動建立並填入；不可刪，只能改綁定） |

只存參照，不重複存一份；agent 來源與執行環境本身就是工作空間的資源（第 7.10 節），所以原型「agent 來源有兩份」的問題消失。

### 7.4 LlmEndpoint

| 欄位 | 型別 | 限制 | 說明 |
| :--- | :--- | :--- | :--- |
| `id` | `llm_*` | | |
| `workspaceId` | `wsp_*` | 不可變 | |
| `name` | string | 1 至 80 字 | 例如「Anthropic 主要」 |
| `provider` | `anthropic` \| `openai` \| `ollama` \| `openai_compatible` | | |
| `model` | string | 1 至 120 字 | |
| `baseUrl` | string \| null | https，`ollama` 可 http 指向本機或 Runner | |
| `keyRef` | string \| null | 格式 `secret:<NAME>` | 值從伺服器環境變數 `PACTUI_SECRET_<NAME>` 取，沿用現有做法；資料庫與 API 都不出現值 |
| `options` | `{temperature?: number, maxTokens?: int}` | | |
| `environmentId` | `env_*` \| null | | 本機模型經哪個執行環境連線 |
| `check` | `{status: "unchecked"\|"ok"\|"error", at: string\|null, error: string\|null, keyPresent: bool}` | 投影欄位，由檢查事件寫入 | |

### 7.5 資料來源（D-0028）

每個工作空間只有一個資料來源，不是可以新增或刪除的實體。

| 項目 | 內容 |
| :--- | :--- |
| 包含什麼 | 工作空間與其下所有專案的事件（`scope` 為該工作空間或其專案），以及這些事件引用的 blob（附件、產出物、模組套件以外的檔案）。投影表、搜尋索引、模組快取都由它重建 |
| 資料 | 工作空間、成員、核心能力、LLM 端點、agent 來源、執行環境、Worker、派工、專案、任務、Run、待決、模組安裝與接上、rail、集合與記錄 |
| 上下文 | 對話紀錄、記憶（M4）、待決的理由、Run 的輸出摘要、驗收證據；`GET /workspaces/{W}/context` 依專案或任務組出給 agent 或模組用的上下文 |
| 不在裡面的 | 金鑰的值（只存 `secret:<NAME>` 參照）；程式碼 repo 的內容（存成外部參照：`Project.workdir` 記執行環境、路徑與分支，關於它的決定、Run、差異摘要在資料來源裡） |
| 外部資料 | M7.5 的連接器把外部資料帶進來時，寫成記錄並標明來源；外部系統不算第二個資料來源 |
| 整包帶走 | 像 Obsidian 的 vault，工作空間可以整包匯出成一個檔案，在另一台伺服器匯入後內容相同（第 8.1 節，P1） |

匯出檔格式 `pactui.workspace-export@1`：

```
<工作空間名稱>.pactui-workspace.zip
├── manifest.json        // {format, workspaceId, exportedAt, lastSeq, eventCount, blobCount, sha256}
├── events.jsonl         // 依 (scope_id, seq) 排序的原始事件，含 upcast 前的 schemaVersion
└── blobs/<sha256>       // 事件引用的檔案
```

匯出不含金鑰的值，也不含其他工作空間的任何事件；匯入時目標伺服器若已有相同的工作空間 ID，回 409 `workspace_exists`。

### 7.6 Module（Org 目錄）、ModuleInstallation、ModuleAttachment

**Module**（每個版本一列，不可變）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `id` | string | 反向網域 |
| `version` | int | |
| `origin` | `builtin` \| `uploaded` | |
| `manifest` | ModuleManifest | |
| `packageRef` | blob 參照 \| null | 內建模組為 null |
| `sha256` | string \| null | |
| `publishedBy` | Actor | agent 發布時帶 `runId` |

**ModuleInstallation**

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `id` | `mdi_*` | |
| `workspaceId` | `wsp_*` | 同一工作空間同一模組只能一筆（唯一鍵 `(workspaceId, moduleId)`） |
| `moduleId`, `version` | string, int | |
| `status` | `enabled` \| `disabled` | |
| `grantedCapabilities` | Capability[] | 使用者核准的權限；必須涵蓋 manifest 的 `capabilities` |
| `grantedReads` | FieldRead[] | 使用者核准的可讀欄位，等於安裝版本 manifest 的 `reads`；伺服器依此裁切資料 |
| `config` | object | 依 `configSchema` 驗證 |
| `installedBy` | Actor | |

**ModuleAttachment**（W3-A）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `id` | `mda_*` | |
| `installationId` | `mdi_*` | |
| `projectId` | `prj_*` | 唯一鍵 `(projectId, moduleId)` |
| `moduleId`, `version` | | 跟著安裝的版本 |
| `status` | `attached` \| `detached` | 拔掉後保留一列，記錄唯讀依據 |
| `config` | object | 專案層覆寫，選用 |

現有 Project 的 `modules: {id, version}[]` 改為由 ModuleAttachment 投影出來的唯讀欄位，`project.module_installed`／`project.module_removed` 由 upcaster 讀成 `module.attached`／`module.detached`。

### 7.6a Worker（核心能力，W10-A 的最小範圍）

沿用 [spec/02 §4.3](02-data-model.md#43-workerd-0006) 的欄位，`scope` 改為工作空間或專案；本版只做下表標「本版」的欄位，其餘留到 M4。

| 欄位 | 型別 | 範圍 | 說明 |
| :--- | :--- | :--- | :--- |
| `id` | `wkr_*` | 本版 | |
| `workspaceId` | `wsp_*` | 本版 | |
| `projectId` | `prj_*` \| null | 本版 | null 表示工作空間層，可接任何專案的派工 |
| `name` | string | 本版 | 1 至 40 字 |
| `responsibility` | Markdown | 本版 | 0 至 4000 字，執行時注入 harness 上下文 |
| `binding` | `{agentSourceId, environmentId \| null, harnessId, harnessVersion, config}` | 本版 | 可替換，替換寫 `worker.rebound` |
| `isDefault` | bool | 本版 | 每個工作空間恰好一位 |
| `status` | `idle` \| `running` \| `paused` \| `retired` | 本版 | `paused` 時佇列不出隊；`retired` 後不可再派工 |
| `concurrency` | int | 本版 | 固定為 1（W13-A），欄位先留著 |
| `memoryNamespace`、`templateRef`、`commanders`、`permissions` | | M4 | |

### 7.6b Dispatch（派工）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `id` | `dsp_*` | |
| `workspaceId`, `projectId` | | 派工一定屬於某個專案 |
| `workerId` | `wkr_*` | W11-A 時必填；呼叫端沒給時核心填入預設執行者 |
| `taskId` | `tsk_*` \| null | 關聯任務；有值時遵守 F-07 AC-4「一個任務同時只由一位 Worker 處理」 |
| `input` | ContentBlock[] | 要送出的 prompt |
| `notBefore` | string \| null | 最早開始時間（ISO 8601 UTC） |
| `origin` | `{kind: "user" \| "module" \| "agent", moduleId?, recordId?, runId?}` | 誰交出的；模組交出時記下模組與記錄 |
| `status` | `queued` \| `running` \| `finished` \| `failed` \| `cancelled` | |
| `runId` | `run_*` \| null | 開始時建立的 Run |
| `queuedAt`, `startedAt`, `endedAt` | string \| null | |
| `error` | `{code, message}` \| null | |

排程規則（W13-A）：每位 Worker 一條佇列，依 `queuedAt` 先進先出；`notBefore` 未到的跳過，到了再依原順序；Worker 為 `running` 或 `paused` 時不出隊。伺服器每次 Run 結束、派工新增、`notBefore` 到期時檢查佇列。

### 7.7 WorkspaceInterface（rail 上的一項）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `id` | `wif_*` | |
| `workspaceId` | `wsp_*` | |
| `moduleId` | string | 必須已安裝 |
| `interfaceId` | string | manifest 內的 `interfaces[].id` |
| `rank` | string | 小數排序鍵，沿用任務的 `rankBetween` |
| `label` | string \| null | 使用者改名；null 用模組的名稱 |

### 7.8 Collection、Record（W6-A，本版的最小範圍）

形狀照 [spec/02 §4.11b](02-data-model.md#411b-協作leasecollabdocpresenced-0013)。本版只做：模組註冊集合、依 schema 驗證、記錄經動作建立與更新、封存、`sinceSeq` 增量讀取。租約、`onBuildContext`、記錄渲染器的沙盒留在 M4。

流程模組的集合，取代 `DEMO_TASKS` 中屬於流程的欄位：

```json
{
  "name": "task_state",
  "scope": "project",
  "contract": "sop.task_state@1",
  "schema": {
    "type": "object",
    "required": ["taskId", "type", "step"],
    "properties": {
      "taskId": { "type": "string", "pattern": "^tsk_" },
      "type": { "enum": ["A", "B", "C", "D", "E", "F", "G"] },
      "step": { "type": "integer", "minimum": 1, "maximum": 8 },
      "exampleRef": { "type": ["integer", "null"] }
    }
  }
}
```

動作：`pactui.sop.classify`（設定類型）、`pactui.sop.advance`（前進或退回一步，只能差一步）、`pactui.sop.reset`。每個任務最多一筆記錄（`taskId` 唯一）。

### 7.9 WorkspaceTemplate（W9-A，只定格式）

```json
{
  "format": "pactui.workspace-template@1",
  "name": "流程化開發",
  "description": "",
  "modules": [{ "id": "pactui.sop", "minVersion": 1, "config": {}, "attachToNewProjects": true }],
  "rail": [{ "moduleId": "pactui.sop", "interfaceId": "main" }],
  "core": { "llm": { "provider": "anthropic", "model": "", "keyRefName": "ANTHROPIC" }, "agents": ["claude-agent-acp"], "runtime": "local" },
  "projects": [{ "name": "", "goal": "" }]
}
```

範本不含任何金鑰的值、任務內容與記憶；`core` 只記種類與名稱，套用時由使用者接上自己的資源。

### 7.10 改動的既有實體

| 實體 | 改動 |
| :--- | :--- |
| Team | 由 Workspace 取代（W1-A）；`Team` 型別保留一版作為別名 |
| Project | `teamId` → `workspaceId`；`workspace` → `workdir`（W4）；`modules` 改為唯讀投影 |
| AgentSource、Runner、ExecutionEnvironment | `teamId` → `workspaceId` |
| AcceptanceCriterion | 新增 `level: "deterministic" \| "statistical" \| "judgement" \| "manual"`（預設 `manual`）、`evidence: string \| null`（驗證結果的連結或摘要）。這是核心的驗收語意，不屬於流程模組 |
| Task | 不加流程欄位（W6-A）；`blockedBy` 的自動恢復仍是 F-07 AC-5 的既有缺口，不在本版 |
| Decision | 不改；流程頁的待決直接讀 Decision，用 `taskId` 關聯 |

### 7.11 關聯

```mermaid
erDiagram
  ORG ||--o{ WORKSPACE : has
  WORKSPACE ||--o{ PROJECT : has
  WORKSPACE ||--o{ LLM_ENDPOINT : has
  WORKSPACE ||--o{ AGENT_SOURCE : has
  WORKSPACE ||--o{ RUNNER : has
  WORKSPACE ||--o{ EXECUTION_ENVIRONMENT : has
  WORKSPACE ||--o{ DATA_SOURCE : has
  WORKSPACE ||--o{ MODULE_INSTALLATION : has
  WORKSPACE ||--o{ WORKSPACE_INTERFACE : rail
  MODULE ||--o{ MODULE_INSTALLATION : "installed as"
  MODULE_INSTALLATION ||--o{ MODULE_ATTACHMENT : "attached as"
  PROJECT ||--o{ MODULE_ATTACHMENT : has
  MODULE_INSTALLATION ||--o{ WORKSPACE_INTERFACE : provides
  PROJECT ||--o{ TASK : has
  PROJECT ||--o{ RECORD : "project collections"
  TASK ||--o| RECORD : "sop task_state"
  TASK ||--o{ DECISION : has
  WORKSPACE ||--o{ WORKER : core
  WORKER ||--o{ DISPATCH : queue
  PROJECT ||--o{ DISPATCH : has
  DISPATCH ||--o| RUN : starts
  TASK ||--o{ DISPATCH : "worked by"
```

### 7.12 CRUD 對照

刪除的語意：事件日誌只追加，所以「刪除」都是寫一個結束事件，投影把該列標為移除或直接刪掉投影列；事件本身留著，重建後結果一樣。

| 實體 | 新增 | 讀取 | 修改 | 刪除 |
| :--- | :--- | :--- | :--- | :--- |
| Workspace | `POST /workspaces` → `workspace.created` | `GET /workspaces`、`/workspaces/{W}` | `PATCH /workspaces/{W}` → `workspace.updated` | `POST /workspaces/{W}/archive` → `workspace.archived`（可 `reopen`）；有執行中的 Run 時回 422 |
| 成員 | `POST /workspaces/{W}/members` | 含在 Workspace | `PATCH .../members/{userId}` | `DELETE .../members/{userId}`；最後一位 owner 回 422 |
| CoreCapabilities | 隨工作空間建立（全部 null） | `GET /workspaces/{W}/core` | `PUT /workspaces/{W}/core` → `workspace.core_changed` | 欄位設 null |
| LlmEndpoint | `POST /workspaces/{W}/llm-endpoints` | `GET` 清單與單筆 | `PATCH /llm-endpoints/{id}` | `DELETE` → `llm_endpoint.removed`；被核心能力引用時回 422 `in_use` |
| AgentSource、執行環境 | 現有端點改路徑 | 同 | 同 | 同；被核心能力引用時回 422 `in_use` |
| Worker | `POST /workspaces/{W}/workers` → `worker.created` | `GET /workspaces/{W}/workers`、`/workers/{id}` | `PATCH /workers/{id}`；`POST /workers/{id}/rebind` → `worker.rebound` | `POST /workers/{id}/retire` → `worker.retired`；預設執行者不可退役；佇列中還有派工時回 422 `in_use` |
| Dispatch | `POST /workspaces/{W}/dispatches` → `dispatch.queued` | `GET /workspaces/{W}/dispatches`、`/projects/{P}/dispatches`、`/dispatches/{id}` | `PATCH /dispatches/{id}`（只限 `queued`：`notBefore`、`workerId`、`input`） | `POST /dispatches/{id}/cancel` → `dispatch.cancelled`；已開始的回 409 `dispatch_started` |
| ModuleInstallation | `POST /workspaces/{W}/modules` | `GET /workspaces/{W}/modules` | `PATCH /workspaces/{W}/modules/{moduleId}` | `DELETE` → `module.uninstalled` |
| ModuleAttachment | `POST /projects/{P}/modules` | `GET /projects/{P}/modules` | `PATCH` 改 config | `DELETE` → `module.detached` |
| WorkspaceInterface | `POST /workspaces/{W}/interfaces` | `GET` | `PATCH /workspace-interfaces/{id}`（`label`、`before`/`after`） | `DELETE` |
| Record | 經動作 | `GET /collections/{cid}/records` | 經動作 | 經動作 → `record.archived` |
| Project、Task、Decision | 現有端點，`/teams/{T}/projects` 改 `/workspaces/{W}/projects` | | | Project 封存；Task 以 `cancelled` 結束（現有規則） |

所有修改型請求可帶 `If-Match: <version>`，不符回 409；`POST` 可帶 `Idempotency-Key`（沿用 [03 §1](03-api.md#1-通則)）。

### 7.13 新增的事件

| 類別 | 事件 | payload 要點 |
| :--- | :--- | :--- |
| 工作空間 | `workspace.created`、`workspace.updated`、`workspace.archived`、`workspace.reopened`、`workspace.member_added`、`workspace.member_role_changed`、`workspace.member_removed`、`workspace.settings_changed`、`workspace.core_changed` | `core_changed`：`{from, to}`（只有參照） |
| LLM | `llm_endpoint.created`、`llm_endpoint.updated`、`llm_endpoint.removed`、`llm_endpoint.checked` | `checked`：`{status, error, keyPresent}`，不含金鑰 |
| 匯出入 | `workspace.exported`、`workspace.imported` | `exported`：`{lastSeq, sha256}`；`imported`：`{sourceServer, lastSeq}` |
| 模組（Org scope） | `module.published` | `{moduleId, version, sha256, author}` |
| 模組（工作空間 scope） | `module.installed`、`module.upgraded`、`module.enabled`、`module.disabled`、`module.config_changed`、`module.uninstalled` | `installed`：`{moduleId, version, grantedCapabilities}` |
| 模組（專案 scope） | `module.attached`、`module.detached` | |
| rail | `interface.added`、`interface.moved`、`interface.renamed`、`interface.removed` | `moved`：`{interfaceId, rank}` |
| Worker | 沿用 spec/02：`worker.created`、`worker.updated`、`worker.rebound`、`worker.status_changed`、`worker.retired` | scope 改為工作空間或專案 |
| 派工 | `dispatch.queued`、`dispatch.updated`、`dispatch.started`、`dispatch.finished`、`dispatch.failed`、`dispatch.cancelled` | `started`：`{runId}`；`failed`：`{error}` |
| 共享集合 | 沿用 spec/02：`collection.registered`、`record.created`、`record.updated`、`record.state_changed`、`record.archived`、`action.invoked`、`action.failed` | |
| 任務 | `task.created`、`task.updated` 的驗收條件帶 `level`、`evidence`；`schemaVersion` 升為 2，舊事件的條件讀成 `level: "manual"` | |

### 7.14 儲存

SQLite 加一次遷移（`user_version` +1）：

- 新表：`workspaces`、`workspace_members`、`llm_endpoints`、`modules`（`(id, version)` 主鍵）、`module_installations`、`module_attachments`、`workspace_interfaces`、`collections`、`records`（索引 `(collection_id, scope_id, seq)`）、`workers`、`dispatches`（索引 `(worker_id, status, queued_at)`）。
- 改欄位：`projects`、`runners`、`environments`、`agent_sources` 的 `team_id` → `workspace_id`。投影表都可以重建，所以做法是丟掉舊投影表、建新表、跑 `rebuild-projections`。
- `events` 表不改任何一列。
- 模組套件檔存在 `blobs`。

## 8. 要暴露的 API

### 8.1 REST（`/api/v1`）

`{W}`＝workspaceId、`{P}`＝projectId。回應主體為實體投影；錯誤格式沿用 [03 §1](03-api.md#錯誤格式)。

| 方法 | 路徑 | 說明 | 權限 |
| :--- | :--- | :--- | :--- |
| `GET` | `/workspaces` | 我所屬的工作空間；`?status=active,archived` | 登入 |
| `POST` | `/workspaces` | `{name, description?, icon?, templateId?}`；建立者為 owner；自動安裝內建模組、建立預設執行者 | 登入 |
| `GET`／`PATCH` | `/workspaces/{W}` | | 成員／maintainer |
| `POST` | `/workspaces/{W}/archive`、`/reopen` | | owner |
| `POST`／`PATCH`／`DELETE` | `/workspaces/{W}/members[/{userId}]` | | owner |
| `GET`／`PUT` | `/workspaces/{W}/core` | 讀為「核心能力檢視」（8.3）；寫為 `{llmEndpointId, agentSourceIds, defaultEnvironmentId}` | 成員／maintainer |
| `GET`／`POST` | `/workspaces/{W}/llm-endpoints` | | 成員／maintainer |
| `GET`／`PATCH`／`DELETE` | `/llm-endpoints/{id}` | | |
| `POST` | `/llm-endpoints/{id}/check` | 送一個最小請求，回 `{status, latencyMs, error, keyPresent}` | maintainer |
| `POST` | `/llm-endpoints/{id}/complete` | D-0030：`{system?, messages, maxTokens?, temperature?}` → `{text, stopReason, usage, endpointId, provider, model, latencyMs}` | 可寫入的成員 |
| `POST` | `/workspaces/{W}/llm/complete` | D-0030：同上，用工作空間核心能力的 LLM；沒設定回 `core_missing` | 可寫入的成員 |
| `GET` | `/workspaces/{W}/modules/{moduleId}/data/{source}` | `?projectId=&sinceSeq=&limit=&cursor=`；只回 `grantedReads` 中該資料種類的欄位；`scope: project` 的資料只列模組已接上的專案 | 模組本身（模組 token） |
| `GET` | `/workspaces/{W}/context` | `?projectId=&taskId=`；組好的上下文，形狀同 MCP `pactui_get_context` | 成員（模組需 `context:read`） |
| `POST` | `/workspaces/{W}/export` | 產生匯出檔（第 7.5 節），完成後推 `workspace.exported`，回下載位置；P1 | owner |
| `POST` | `/workspaces/import` | 上傳匯出檔，建立同 ID 的工作空間；P1 | Org admin（Personal：本人） |
| `GET`／`POST` | `/workspaces/{W}/agent-sources`、`/runners/pairing-codes`、`/runners`、`/environments` | 原 `/teams/{T}/...`，舊路徑保留一版作別名 | 同現況 |
| `GET`／`POST` | `/workspaces/{W}/workers` | `?projectId=&status=`；建立：`{name, responsibility?, binding, projectId?}` | 成員／maintainer（模組讀取依 `reads`，建立需 `worker:manage`） |
| `GET`／`PATCH` | `/workers/{id}` | | 同上 |
| `POST` | `/workers/{id}/rebind`、`/pause`、`/resume`、`/retire` | | maintainer |
| `GET`／`POST` | `/workspaces/{W}/dispatches` | 建立：`{projectId, workerId?, taskId?, input, notBefore?, recordId?}`；回 `Dispatch` | 成員（模組需 `dispatch:create`，agent 經 MCP 同） |
| `GET` | `/projects/{P}/dispatches`、`/workers/{id}/queue` | 佇列依出隊順序 | 成員 |
| `GET`／`PATCH` | `/dispatches/{id}` | | 成員 |
| `POST` | `/dispatches/{id}/cancel` | | 建立者或 maintainer（模組需 `dispatch:cancel`） |
| `GET` | `/modules` | Org 目錄；`?origin=builtin,uploaded` | 登入 |
| `GET` | `/modules/{moduleId}/versions/{version}` | manifest | 登入 |
| `POST` | `/modules` | 上傳套件（multipart）；agent 經 MCP 發布時改為開 Decision | Org admin（Personal：本人） |
| `GET`／`POST` | `/workspaces/{W}/modules` | 安裝：`{moduleId, version, grantedCapabilities, grantedReads, config?}` | maintainer |
| `PATCH`／`DELETE` | `/workspaces/{W}/modules/{moduleId}` | `{version?, status?, config?, grantedCapabilities?}` | maintainer |
| `GET`／`POST` | `/projects/{P}/modules` | 接上：`{moduleId, config?}`；模組必須已安裝在該專案的工作空間 | 專案 lead 以上 |
| `PATCH`／`DELETE` | `/projects/{P}/modules/{moduleId}` | 拔掉 | 專案 lead 以上 |
| `GET`／`POST` | `/workspaces/{W}/interfaces` | 加入：`{moduleId, interfaceId, after?}` | 成員（rail 是工作空間共用的；個人排序之後再談） |
| `PATCH`／`DELETE` | `/workspace-interfaces/{id}` | `{label?, before?, after?}` | 成員 |
| `GET` | `/workspaces/{W}/collections`、`/projects/{P}/collections` | | 成員；模組依 `reads` |
| `GET` | `/collections/{collectionId}/records` | `?scopeId=&state=&sinceSeq=&limit=&cursor=` | 成員；模組依 `reads` |
| `POST` | `/actions/{actionId}/invoke` | `{scope: {kind, id}, input}` → `{result, events: [evtId]}` | `action:invoke`＋動作的 `roles` |
| `GET`／`POST` | `/workspaces/{W}/projects` | 原 `/teams/{T}/projects` | |
| `PUT` | `/projects/{P}/workdir` | 原 `/projects/{P}/workspace`（W4） | |

### 8.2 範例

建立工作空間：

```http
POST /api/v1/workspaces
Idempotency-Key: 6b1c...

{ "name": "接案：社區志工系統", "description": "替客戶界定範圍與報價", "icon": "🤝" }
```

```json
{
  "id": "wsp_01JFZ7...", "orgId": "org_01JF...", "name": "接案：社區志工系統",
  "description": "替客戶界定範圍與報價", "icon": "🤝", "status": "active",
  "members": [{ "userId": "usr_01JF...", "role": "owner" }],
  "core": { "llmEndpointId": null, "agentSourceIds": [], "defaultEnvironmentId": null },
  "settings": {}, "templateRef": null,
  "createdAt": "2026-12-17T08:00:00.000Z", "updatedAt": "2026-12-17T08:00:00.000Z", "version": 4
}
```

安裝模組再接上專案：

```http
POST /api/v1/workspaces/wsp_01JFZ7.../modules
{ "moduleId": "acme.timeline", "version": 3, "grantedCapabilities": ["task:write", "action:invoke"], "grantedReads": [{ "source": "task", "scope": "project", "fields": ["id", "title", "status"] }] }

POST /api/v1/projects/prj_01JG.../modules
{ "moduleId": "acme.timeline" }
```

權限不足時：

```json
{ "error": { "code": "capability_not_granted", "message": "acme.timeline 需要 task:write", "details": { "missing": ["task:write"] }, "requestId": "req_01JF..." } }
```

看板把卡片拖到代辦時交出的派工：

```http
POST /api/v1/workspaces/wsp_01JFZ7.../dispatches
{ "projectId": "prj_01JG...", "input": [{ "type": "text", "text": "替報價單加上分期付款欄位" }], "recordId": "rec_01JH..." }
```

```json
{ "id": "dsp_01JH...", "workerId": "wkr_01JG...", "status": "queued", "runId": null, "notBefore": null,
  "origin": { "kind": "module", "moduleId": "example.goal-board", "recordId": "rec_01JH..." },
  "queuedAt": "2026-12-17T08:10:00.000Z", "position": 2 }
```

`workerId` 沒給，核心填入預設執行者；`origin` 由伺服器依呼叫者的身分填入，模組只能附上自己的 `recordId`；`position` 是在該 Worker 佇列中的位置。

### 8.3 核心能力檢視（`GET /workspaces/{W}/core`）

```json
{
  "workspaceId": "wsp_01JFZ7...", "version": 18,
  "llm": { "endpointId": "llm_01JG...", "name": "Anthropic 主要", "provider": "anthropic", "model": "demo-large",
           "baseUrl": null, "keyRef": "secret:ANTHROPIC", "keyPresent": true, "status": "ok", "checkedAt": "2026-12-17T08:02:11.000Z" },
  "agents": [{ "sourceId": "src_01JG...", "name": "Claude Agent", "kind": "acp", "registryId": "claude-agent-acp", "availability": "available" }],
  "runtime": { "environmentId": "env_01JG...", "name": "本機", "kind": "local", "status": "available" },
  "workers": { "defaultWorkerId": "wkr_01JG...", "count": 3, "items": [{ "id": "wkr_01JG...", "name": "預設執行者", "isDefault": true, "status": "idle", "queued": 0 }] },
  "missing": []
}
```

`keyPresent` 只表示伺服器環境變數存在，不回傳值；`missing` 列出 `llm`、`agents`、`runtime`、`workers` 中沒設定的項目（預設執行者綁定的 agent 來源不可用時，`workers` 算缺少），工作介面據此顯示「未設定」。

### 8.4 即時訂閱（WebSocket）

- 訂閱的 scope 新增 `workspace`；切換工作空間時改訂新的 scope。
- 工作介面要知道的變更都以事件推送：`workspace.core_changed`、`llm_endpoint.*`、`worker.*`、`dispatch.*`、`module.*`、`interface.*`、`record.*`。
- 訊息格式不變（[04](04-protocols.md)）。

### 8.5 MCP（agent 端）

| 工具 | 改動 |
| :--- | :--- |
| `pactui_get_context` | 回應加上 `workspace: {id, name}`、`core`（同 8.3，不含金鑰）、`modules`（專案已接上的模組與版本）、`workdir`（外部參照：執行環境、路徑、分支） |
| `pactui_list_workers`、`pactui_dispatch`、`pactui_get_dispatch` | 新增（D-0026）；agent 也能把工作交給其他 Worker，交出的派工 `origin.kind` 為 `agent` 並記下 Run |
| `pactui_list_records` | 新增；讀專案或工作空間的集合，需模組已接上 |
| `<moduleId>.<action>` | 新增；接上的模組中 `exposeTo` 含 `agent` 的動作，以工具出現；拔掉後 1 秒內消失並送 `list_changed` |
| `pactui_module_scaffold`、`pactui_module_check`、`pactui_module_pack`、`pactui_module_publish` | 新增（D-0025 第 2 條）；`publish` 會開一個 `approval` Decision，人核准後才寫入目錄 |

Run token 與外部 session token 只看得到自己專案接上的模組。

### 8.6 Host Bridge（前端模組）

```ts
host.context;                      // { orgId, workspaceId, projectId?, stage? }
host.core.get();                   // 8.3 的核心能力檢視
host.core.onChange(cb);
host.context.get({ taskId });      // 組好的上下文（需 context:read）
host.data.list(source, { projectId, sinceSeq });   // 只含 reads 宣告的欄位
host.data.subscribe(source, cb);   // 推送的變更同樣裁過
host.workers.list();               // 核心的 Worker 清單（欄位依 reads 宣告）
host.workers.onChange(cb);
host.dispatch.create({ projectId, workerId, taskId, input, notBefore });   // 需 dispatch:create
host.dispatch.cancel(dispatchId);
host.dispatch.subscribe(filter, cb);
host.records.list(collectionId, { scopeId, sinceSeq });
host.records.subscribe(collectionId, cb);
host.actions.invoke(actionId, input);
host.module.config;                // 工作空間層設定＋專案層覆寫
host.ui.openWorkspaceSettings("core");   // 「修改核心能力」按鈕
```

第一方模組用同一組介面，只是在主程式內執行，不經 iframe。

### 8.7 SDK（`@pactui/sdk`）

新增命名空間：`client.workspaces`、`client.core`、`client.workers`、`client.dispatches`、`client.llmEndpoints`、`client.context`、`client.modules`（目錄、安裝、接上）、`client.interfaces`、`client.records`、`client.actions`。`client.teams` 保留一版，內部轉呼叫 `client.workspaces`。

### 8.8 新增的錯誤碼

| HTTP | code | 情境 |
| :--- | :--- | :--- |
| 403 | `capability_not_granted` | 模組呼叫了安裝時沒核准的能力 |
| 422 | `field_not_readable` | manifest 的 `reads` 宣告了敏感欄位或不存在的欄位 |
| 409 | `module_not_attached` | 專案沒接上該模組時呼叫它的動作 |
| 422 | `core_missing` | 動作需要的核心能力沒設定，`details.missing` |
| 422 | `module_dependency_missing` | 安裝時缺少依賴契約或模組，`details.providers` 列出可提供者 |
| 422 | `module_disabled` | 模組停用中 |
| 409 | `dispatch_started` | 取消或修改已開始的派工 |
| 409 | `task_already_assigned` | 任務已有另一位 Worker 的派工在跑（F-07 AC-4） |
| 422 | `worker_unavailable` | 派給 `retired` 的 Worker，或其 agent 來源不可用 |
| 409 | `workspace_exists` | 匯入的工作空間 ID 已存在 |
| 422 | `in_use` | 刪除仍被引用的 LLM 端點、agent 來源、執行環境 |

## 9. 遷移

### 9.1 伺服器：Team 改為工作空間（W1-A）

- 不改寫事件表。事件讀出時經 upcaster 轉換：`team.*` 讀成 `workspace.*`；`scope.kind: "team"` 讀成 `"workspace"`；payload 的 `teamId` 讀成 `workspaceId`；`project.workspace_bound` 讀成 `project.workdir_bound`；`project.module_installed`／`removed` 讀成 `module.attached`／`detached`。
- 既有 ID 不換：`idSchema("workspace")` 同時接受 `wsp_` 與舊的 `team_`，新建的才用 `wsp_`。
- 投影表丟掉重建（第 7.14 節）；每個遷移後的工作空間補內建模組安裝、補一位預設執行者（綁定該工作空間第一個可用的 agent 來源，沒有時綁定留空並在核心能力檢視列為缺少）。補的這些寫成新事件，actor 為 `system`，`causationId` 指向原本的 `team.created`。
- `/teams/...` 端點與 `client.teams` 保留一版，回應形狀照舊，內部讀工作空間。

### 9.2 Project 的 `workspace` 改名（W4）

- 投影欄位改名 `workdir`；Runner 協定的 `workspace.prepare` 改名 `workdir.prepare`，Runner 在一個版本內兩個名稱都接受。
- `apps/web` 的 `features/agents/WorkspaceCard.tsx` 改名，畫面文字改「工作目錄」。

### 9.3 瀏覽器原型的資料（W7-A）

第一次以新版登入時，前端讀 `localStorage` 的 `pactui.workspaces.v1`：

1. `boundToServer: true` 的那一個：它的 `interfaces` 依序建成 rail（`POST /workspaces/{W}/interfaces`）；`core.llm` 建成一個 LLM 端點並設為預設（`keyRef` 只帶名稱，例如 `ANTHROPIC_API_KEY` → `secret:ANTHROPIC_API_KEY`）；`core.agents` 依 `registryId` 對應到該工作空間已有的 agent 來源，對不到的列給使用者看，不自動建立；`core.runtime` 對應到第一個同種類的執行環境。
2. 其他工作空間：列出名稱讓使用者勾選，勾選的建成新工作空間並套用同樣的轉換。
3. `sopTaskIds` 與 `DEMO_TASKS` 不搬。
4. 完成後把鍵改名為 `pactui.workspaces.v1.imported`，之後不再詢問；使用者選「不搬」也一樣改名。

### 9.4 移除 mock（W8-A）

| 現在 | 改成 |
| :--- | :--- |
| `workspaceModel.ts` 的 `seedWorkspaces`、`localStorage` 狀態 | 刪除；`useWorkspace`、`useCoreCapabilities` 改讀 SDK 查詢與 WebSocket 事件，目前工作空間只把 id 記在 `localStorage` |
| `sopModel.ts` 的 `DEMO_TASKS` | 刪除；流程頁讀專案的任務、`pactui.sop:task_state` 記錄與 Decision；`TASK_TYPES` 與 `sopContent.ts`（SOP 說明文字）保留，因為那是文件內容不是資料 |
| `data/mockClient.ts`、`mockAgents.ts`、`seed.ts`、`dev:mock` | 從產品移除；元件測試改用 `test/` 內的假 client；示範資料改由 `apps/server/src/scripts/seed-dev.ts` 寫進真實資料庫，內容是三個工作空間與 46 份範例中選出的示範任務 |
| `registry.ts` 的 `interfaceCatalog` | 改讀 `GET /modules` 與 `GET /workspaces/{W}/modules`；內建元件仍以 `registerBuiltin` 對應到模組 id |

## 10. 工作空間結構文件的缺口怎麼處理

| sop/03 的缺口 | 處理 |
| :--- | :--- |
| 伺服器資料模型沒有工作空間 | 第七節、第 9.1 節（D-0027） |
| 範圍模型是 Org → Team → Project，工作空間和 Team 的關係沒定 | D-0027：工作空間取代 Team；第五節 |
| agent 來源與 Runner 有兩份 | 第 7.3 節：核心能力只存參照，資源屬於工作空間，只剩一份 |
| LLM API 沒有對應的伺服器功能 | 第 7.4 節 LLM 端點與連線檢查；實際呼叫見 D-0030 |
| 只有「流程」讀核心能力 | 第 6.5 節：所有模組經同一個核心能力檢視讀取；第 6.7 節列出各內建模組需要哪些 |
| 「工作空間」一詞和 D-0021 的工作區、`workspace.prepare` 撞名 | D-0029（W4）；第 9.2 節 |
| 範本沒做 | W9；第 7.9 節格式 |
| 工作模式與 agent 編組沒有位置 | 工作模式＝模組的 `harness` 層（第 6.2 節），經「接上專案」組合；agent 編組依 D-0026 改為核心能力，本版做 W10 決定的範圍（第 7.6a、7.6b 節），編組畫面在「worker團隊」模組（W12） |
| 手機版底部分頁依工作介面順序 | 改讀伺服器上的 rail 順序；行為不變 |

## 11. 範圍與排序

### 11.1 工作項目

| # | 項目 | 內容 | 依賴 | 優先度 |
| :--- | :--- | :--- | :--- | :--- |
| WP1 | 協定 | `packages/protocol`：新 ID、實體 schema、事件、upcaster、錯誤碼、ModuleManifest schema | D-0027、D-0029 | P0 |
| WP2 | 儲存與投影 | SQLite 遷移、投影表、reducer、`rebuild-projections` 通過 | WP1 | P0 |
| WP3 | 工作空間與核心能力 API | 工作空間、成員、核心能力、LLM 端點（含檢查）、上下文端點、資源路徑改名、SDK | WP2 | P0 |
| WP10 | Worker 與派工 | Worker 登錄、預設執行者、派工佇列與排程、Run 建立改經派工、MCP 與 Host Bridge 的 Worker 介面 | WP3 | P0（W10-A 時） |
| WP4 | 共享集合與動作最小版 | 集合註冊、schema 驗證、動作呼叫、記錄讀取與增量 | WP2 | P0（W6-A 時） |
| WP5 | 模組目錄、安裝、接上與 rail | 內建模組登錄、安裝與接上端點、rail 端點、權限檢查、`tools/list` 熱更新 | WP3、WP4 | P0 |
| WP6 | Web 改接真實資料 | 切換鈕、rail、設定頁、流程頁改讀伺服器；瀏覽器資料匯入；移除 mock | WP3、WP5 | P0 |
| WP7 | MCP 與 Host Bridge | `get_context` 擴充、記錄與動作工具、Host Bridge 的 `core`、`records`、`actions` | WP4、WP5 | P1 |
| WP11 | 工作空間匯出與匯入 | 匯出檔、匯入、匯入後重建投影 | WP2 | P1 |
| WP8 | 模組開發與打包 | `pactui module init/check/pack`、上傳端點、MCP 打包工具、agent 發布的核准 Decision | WP5 | P1 |
| WP9 | 文件 | 依 D-0025 至 D-0029 改 concept/02、03，spec/02、03、04、06、08，sdk/scope、resources、ui、mcp，D-0021 改稱 | D-0025 至 D-0029 | P0 |

順序：WP1 → WP2 → WP3 與 WP4 可並行 → WP10 → WP5 → WP6；WP7、WP8 在 WP5 之後；「目標看板」範例模組在 WP8 之後用上傳流程做，作為 V-11 與 E2E-12 的素材；WP9 隨各項完成更新。

### 11.2 不在本版

- 上傳模組的沙盒 iframe 與 Host Bridge 權限代理（F-28 P2）；本版的上傳模組只能帶 `collections`、`actions` 與 harness 層，不帶前端 view。
- 範本的畫面、匯入匯出（W9-A 時）。
- LLM 串流、用量計費（統一呼叫已由 D-0030 實作）。
- 外部資料經連接器寫進資料來源（M7.5）。
- Worker 的個人記憶、範本繼承、指揮者權限，以及記憶池、白板、懸賞、租約（M4）。
- 每位使用者自己的 rail 排序。

## 12. 驗收條件

| # | 條件 |
| :--- | :--- |
| V-01 | 隔離：建立工作空間 A、B，使用者只屬於 B。A 的工作空間、專案、任務、LLM 端點、上下文、模組安裝、rail、記錄，用 B 的身分呼叫任何讀寫端點都回 404；A 專案的 Run token 讀不到 B，也讀不到 A 的其他專案 |
| V-02 | CRUD：第 7.12 節每個實體都能新增、讀取、修改、刪除；過期的 `If-Match` 回 409；每次寫入都追加事件；重建投影後與線上投影逐列相同（延伸 F-01 AC-4） |
| V-03 | 伺服器遷移：以 `2992c86` 與 `seed-dev` 產生的資料庫升級後，每個 Team 都以同一個 ID 出現為工作空間；專案、任務、Run、待決的筆數不變；`events` 表內容的雜湊值升級前後相同；`/teams/...` 舊端點仍回原形狀 |
| V-04 | 瀏覽器匯入：放入原型的三個示範工作空間後登入，接伺服器的那一個的 rail 與核心能力併入；另兩個列出可勾選；不產生任何示範任務；重新整理後不再詢問 |
| V-05 | rail：加入、移除、排序存到伺服器；另一個瀏覽器在 1 秒內看到變化 |
| V-06 | 核心能力：換 LLM 端點或 agent 來源後，流程頁 1 秒內更新，不需重新整理；任何 API 回應、事件、前端狀態都不含金鑰的值（測試設一個可辨識的值後全文搜尋）；`keyPresent` 隨伺服器環境變數正確變化 |
| V-07 | 安裝：缺依賴時回 `module_dependency_missing` 並列出可提供者；未核准的能力回 `capability_not_granted`；移除後 rail 項目消失、記錄唯讀 |
| V-08 | 熱插拔：專案接上模組後 1 秒內，其動作出現在該專案 MCP `tools/list`；拔掉後 1 秒內消失並送 `list_changed`；整個過程伺服器、Runner 不重啟，頁面不重新整理 |
| V-09 | 缺核心能力：模組需要 `llm`、工作空間沒設定時，工作介面顯示「未設定」與修改按鈕；需要 LLM 的動作回 `core_missing` |
| V-10 | 無 mock：產品建置的輸出中找不到 `mockClient`、`seedWorkspaces`、`DEMO_TASKS`；流程頁的任務、類型、步驟、驗收條件類型、待決全部來自伺服器，改了重新整理後還在 |
| V-11 | agent 打包：agent 經 MCP 建立、檢查、打包一個只含集合與動作的模組並發布；發布前出現核准 Decision；核准後在目錄中標示作者為 agent 與 Run，安裝時仍要人核准權限 |
| V-12 | `pnpm typecheck`、`pnpm test`、`pnpm build`、`lint:tokens` 全部通過 |
| V-13 | 派工：新工作空間自動有一位預設執行者；不指定 Worker 的派工進入它的佇列；同一位 Worker 的派工依先後一次執行一個；`notBefore` 未到不開始；取消未開始的派工成功，取消已開始的回 409；同一任務同時只有一筆派工在跑 |
| V-14 | 解耦：「目標看板」在沒有接上「worker團隊」時可以派工；接上後不更新看板版本就能改派給指定的 Worker；拔掉「worker團隊」後已建立的 Worker 與排隊中的派工都不受影響 |
| V-15 | 真相來源：刪掉所有投影表、搜尋索引與模組快取後重建，每個工作介面的畫面和刪除前相同；工作空間匯出後匯入另一台空的伺服器，投影逐列相同，匯出檔裡找不到金鑰的值與其他工作空間的事件 |
| V-16 | 接上就能讀：一個只宣告 `task` 的 `id`、`title` 的模組，安裝並接上專案後，不做任何其他設定就能讀到該專案的任務，回應與推送只含這兩個欄位；讀不到未接上的專案；宣告 `keyRef` 的模組在檢查與上傳時被拒 |

端到端情境 **E2E-11 工作空間與模組熱插拔**：

1. 乾淨資料庫，建立「個人開發」「接案」兩個工作空間；前者設 Anthropic 端點與 Claude Agent，後者設 Ollama 端點。
2. 在「接案」建立專案，接上 `pactui.sop`，建一個任務，用流程頁把類型設為 E、步驟推到 3，加一條 `judgement` 類驗收條件。
3. 以外部 session token 對該專案呼叫 `pactui.sop.advance`，流程頁 1 秒內前進到步驟 4。
4. 拔掉 `pactui.sop`，再接上。

**通過條件**：步驟 2 至 4 的資料在重新整理與換瀏覽器後都在；拔掉期間流程頁顯示「沒有接上」，記錄仍可唯讀查看，agent 的工具清單少了流程動作；重新接上後資料完整；「個人開發」看不到「接案」的任何資料。

端到端情境 **E2E-12 目標看板與 worker團隊**（D-0026）：

1. 在「個人開發」的專案接上上傳的「目標看板」模組，在「計劃」欄建兩張卡片。
2. 把兩張卡片依序拖到「代辦」，不指定對象。
3. 接上「worker團隊」，新增 Worker「測試」，綁定另一個 agent 來源；把第三張卡片改派給「測試」並拖到「代辦」。
4. 拔掉「worker團隊」。

**通過條件**：步驟 2 的兩筆派工由預設執行者依序執行，卡片自動移到「進行」再到「完成」；步驟 3 的派工由「測試」執行，和預設執行者的佇列互不影響，看板版本沒有變；步驟 4 之後「測試」仍在，未完成的派工照常執行；每筆派工都連到它的 Run。
