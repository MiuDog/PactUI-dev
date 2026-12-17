# D-0015 harness 分層組合、以契約綁定介面；Project 預設不裝任何模組

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q30（harness 與工作介面的綁定）
- 前置：[D-0014](0014-whiteboard-and-bounty-are-harness.md)

## 背景

白板屬於 harness，而編輯器（ACP）和 CLI session 無法顯示白板，所以單一 harness 無法應付所有工作介面。以下是做決定前的分析（2026-12-07，原 analysis/01，2026-12-17 併入本紀錄）。

### 問題

目前的模型把一次 Run 看成四個獨立維度的組合：**工作介面 × harness × agent 來源 × 執行環境**，並假設任一 harness 都能接任一介面。

chiayu 指出兩件事：

1. 白板也屬於 harness，它是管理上下文的介面之一。懸賞也是 harness 內的一層。
2. 因此 harness 可能和某些工作介面高度綁定，未必有一個 harness 能應付所有工作介面。

本文要回答三個問題：

- harness 與 UI 套件之間應該是什麼關係？
- 核心要提供哪些原語，才能讓兩者自由組合？
- 共享狀態要怎麼設計，同一份狀態在不同介面上才會一致？

### 觀察

**harness 有兩面。** 一面朝向 agent，負責 prompt、上下文、工具和迴圈。另一面朝向人，決定人看到什麼、能做什麼。白板是「上下文管理」朝向人的那一面；懸賞的認領和確認按鈕，是「指揮流程」朝向人的那一面。只看 agent 那一面，harness 確實可以不需要 UI。但只要 harness 想讓人參與，就一定會長出介面。

**各種工作介面能呈現的東西差很多。**

| 工作介面 | 能呈現的內容 | 能顯示白板嗎 |
|---------|-------------|-------------|
| PactUI 桌面（stage＋inspector） | 任意面板與檢視 | 能，完整顯示 |
| PactUI 行動 PWA | 精簡面板 | 能，精簡顯示 |
| 編輯器（ACP） | 對話串流、工具呼叫、計畫、權限詢問 | 不能，只能經 prompt 和工具 |
| 使用者自己開的 CLI session（MCP） | 沒有 UI，只有工具 | 不能，只能經工具 |

所以同一個白板 harness，在編輯器裡只能靠「每回合把白板增量帶進 prompt，加上讀寫白板的工具」來運作。

**綁定的程度因 harness 而異。**

| 程度 | 說明 | 例子 |
|------|------|------|
| 不需介面 | 只需要對話串流 | `builtin.focus`、`builtin.trio` |
| 介面增強 | 沒有專屬介面也能運作，有的話更好用 | 白板、懸賞（沒有面板時用工具和 prompt） |
| 介面必需 | 少了專屬介面就無法成立 | 需要人逐格標註的評審流程、12 個 session 的總覽格 |

**白板必須是 Project 層級。** vibe coder 情境裡，12 個 session 共用同一塊白板。如果白板只是某個 Run 的 harness 的一部分，就會變成 12 塊各自獨立的白板。因此至少「上下文管理」這一層的 harness 必須掛在 Project 上，而不是掛在單一 Run 上。這和 [D-0005](0005-harness-spans-scopes.md)（harness 可涵蓋 Team 與 Project scope）一致。

### 考慮過的選項

| 選項 | 做法 | 優點 | 缺點 |
|------|------|------|------|
| A. 完全正交（現況） | harness 不帶 UI，UI 套件只能用通用資料 | 簡單 | 白板無法成為 harness；通用 UI 無法表達 harness 自己的語意 |
| B. 完全綁定 | 每個 harness 自帶整套介面 | 自由度最高 | 介面破碎：12 個 session 用不同 harness 就有 12 套 UI；ACP 和 CLI 介面無法使用；跨介面無法一致 |
| **C. 以契約綁定（採用）** | harness 與 UI 套件透過核心上的「共享狀態契約」接起來，不直接互相引用 | 可以綁定也可以替換；介面不足時能降級；狀態只有一份 | 核心要多提供幾個原語 |

chiayu 當時被問的三件事與回覆：

1. 是否採用「harness 分層組合」的形狀（上下文、指揮流程、迴圈三層）？
2. Project 層模組由誰設定？建議：Personal 模式是使用者本人；Team 模式是 Project lead，Team maintainer 可以設定預設值。
3. 「inspector 第一個分頁是白板」是否改成產品預設？也就是每個 Project 預設安裝 `builtin.whiteboard`，但可以替換或移除。建議：是。

回覆：1、2 採用建議；3 改為 Project 預設不裝任何模組（見下方決定第 6 點）。

## 決定

chiayu：「一律採用建議」「專案預設沒裝任何東西，只有核心底層能力」。

1. **分層組合。** 一個 Run 實際使用的 harness 由三層模組組合而成：
   - 上下文層，例如 `builtin.whiteboard`。
   - 指揮流程層，例如 `builtin.bounty`、`builtin.trio`。
   - 迴圈層，例如 `builtin.focus`、Ollama loop。

   上下文層與指揮流程層可以掛在 Project 或 Team 上，讓多個 Run 共用。
2. **以契約綁定。** harness 模組宣告 `provides`（共享集合、記錄類型、契約）、`interfaces`（各介面的適配程度與必需介面）和 `actions`；UI 套件宣告 `requires`。兩者只透過核心的共享狀態與動作溝通。
3. **核心原語。** 核心提供共享集合（Collection／Record）、動作（Action）、通用租約、上下文貢獻（`onBuildContext`）和契約註冊。
4. **跨介面一致。** 狀態只有一份（事件日誌）；寫入只走一條路（動作）；讀取只有一種模型（投影加 `seq` 增量）。
5. **誰設定 Project 層模組。** Personal 模式是使用者本人。Team 模式是 Project lead；Team maintainer 可以設定 Team 的預設模組組合，供新 Project 選用。
6. **Project 預設不裝任何模組。** 新建的 Project 只有核心底層能力：任務、記憶、決策、產出物、事件、租約、在線狀態等。白板、懸賞與任何流程都要另外安裝。

## 設計細節

### 分層組合

一個 Run 實際使用的 harness，是由幾個**模組**依層組合而成，而不是一個大 harness：

| 層 | 負責 | 掛在哪 | 內建模組 |
|----|------|-------|---------|
| 上下文 | 共享上下文、每回合要注入什麼、過期與取代 | Project（或 Team） | `builtin.whiteboard` |
| 指揮流程 | 工作怎麼分派 | Project 或 Run | `builtin.bounty`（自主認領）、`builtin.trio`（由上而下指派） |
| 迴圈 | 與 agent 的回合互動（proxy 或 loop） | Run | `builtin.focus`、Ollama loop（不裝時由核心直通） |

這直接回應「單一 harness 無法對應所有介面」：不同的工作方式由不同模組組合出來，而不是寫一個萬用 harness。這也符合 chiayu 對懸賞的描述：它是 harness 內的一層。

Project 設定一組 Project 層模組，例如白板加懸賞。這個 Project 底下的每個 Run 自動接上這些模組，再加上自己的迴圈模組。

### 以契約描述綁定

- **harness 模組宣告 `provides`**：它擁有的共享集合與 schema（例如 `context.board@1`）、它接受的動作（action），以及它在各介面的降級方式。
- **UI 套件宣告 `requires`**：例如 `pactui.whiteboard` 需要 `context.board@1`。只有在目前 scope 有模組提供這個契約時，這個面板才會出現。
- **模組宣告 `interfaces`**：
  ```json
  { "web": "enhanced", "acp": "degraded", "mcp": "degraded", "required": [] }
  ```
  `required` 列出缺了就不能啟動的介面契約，例如 `["view:session-grid@1"]`。缺少必需介面時，核心拒絕啟動 Run，並說明原因。
- 同一個套件可以同時帶 harness 模組和 UI 面板（「套件組合包」）。但兩者之間仍然只透過核心的狀態和動作溝通，所以別的 UI 可以呈現同一份契約，別的 harness 也可以提供同一份契約。

### 核心原語

| 原語 | 說明 | 取代或延伸 |
|------|------|-----------|
| **共享集合**（Collection／Record） | 帶 scope 和 schema、存進事件日誌的記錄集合，擁有者是 harness 模組；所有介面都用同一組 API 讀取，支援 `sinceSeq` 增量 | 取代原本寫死的 WhiteboardItem |
| **動作**（Action） | harness 模組宣告的操作，帶輸入 schema；UI 按鈕、REST、MCP 工具都呼叫同一個動作，交給 harness 的 `onAction` 處理 | 取代 `onToolCall`；agent 看到的工具就是開放給 agent 的動作 |
| **租約**（Lease） | 任何目標都能被認領，同一時間只有一個持有者 | 已有，target 改為通用 |
| **上下文貢獻**（Context contributor） | 上下文層模組每回合提供 prompt 片段，依層排序並有 token 預算 | 新增；讓沒有面板的介面（ACP、CLI）也拿得到白板內容 |
| **契約註冊** | `provides`／`requires`／`interfaces`，帶版本號 | 新增 |
| **UI 擴充點** | 記錄類型的渲染器、綁定契約的面板與檢視 | 已有，加上 `requires` |
| 在線狀態、CRDT | | 已有 |

### 跨介面一致

1. **狀態只有一份。** harness 的狀態全部以共享集合記錄存進核心事件日誌。harness 和 UI 都不在記憶體裡保留權威狀態。
2. **寫入只有一條路。** 所有變更都經由動作：harness 驗證後寫成事件。UI、MCP、REST 都不能繞過動作直接改記錄，所以不會出現「面板能做、agent 不能做」或反過來的分歧。
3. **讀取只有一種模型。** 每個介面都讀同一份投影，再以 `seq` 訂閱增量。差別只在呈現：桌面顯示完整面板，行動版顯示精簡卡片，編輯器和 CLI 拿到 prompt 片段和工具。
4. **權限在同一處檢查。** 動作先過 RBAC（[D-0013](0013-product-modes.md)），再過 harness 自己的規則。
5. **版本與遷移。** 契約有版本；harness 升級時，模組負責遷移自己的記錄。UI 只認得自己宣告的契約版本。

## 沒有安裝模組時的行為

- **Run**：沒有迴圈層模組時，核心直接連接 agent（直通）。agent 只拿到核心的 MCP 工具，prompt 由核心預設組裝（目標、任務、相關記憶）。
- **Inspector**：只顯示選中對象的詳情。要等某個模組提供了 `context.board@1`，白板分頁才會出現，並固定在第一個。
- 安裝與移除都寫成事件（`project.module_installed`／`project.module_removed`）。移除模組不刪除它的記錄；記錄保留，並以唯讀方式顯示。

## 影響

- [D-0014](0014-whiteboard-and-bounty-are-harness.md) 中「每個 Project 預設安裝白板」一句作廢。
- 規格中標示「依 Q30 建議」的欄位與原語轉為正式內容：[spec/02](../spec/02-data-model.md)、[spec/04](../spec/04-protocols.md)、[spec/05](../spec/05-harness-spec.md)、[spec/06 F-36](../spec/06-features.md)、[sdk/harness](../sdk/harness.md)、[sdk/ui](../sdk/ui.md)、[sdk/collaboration](../sdk/collaboration.md)、[sdk/mcp](../sdk/mcp.md)。
- 新增 F-37「Project 模組管理」。
