# 08 里程碑與端到端驗收

## 1. 里程碑

每個里程碑結束時都必須能展示一個可操作的成果，並通過列出的功能驗收條件。

| 里程碑 | 目標 | 包含功能 | 展示 |
|--------|------|----------|------|
| **M0 骨架** | 專案結構、CI、容器與主機程式可建置；React＋TS 前端骨架與 design tokens | F-25（部分）、F-03（AC-1、2）、F-30（AC-1） | `docker compose up` 後可登入；`pactui --version` |
| **M1 核心** | 事件日誌、投影、Team／Project／Task、即時訂閱 | F-01、F-02、F-03、F-04、F-05（不含 worktree）、F-07 | 兩個瀏覽器同時看同一塊看板，即時同步 |
| **M2 接上 agent** | Host Runner、ACP client 端、MCP server、單 agent harness | F-14、F-15、F-18、F-19、F-21、F-22、F-11、F-09 | 在 Web UI 對 Claude Agent 下任務，agent 透過 MCP 更新任務，權限請求出現在待決面板 |
| **M2.5 工作空間與真實資料**（建議，[09](09-next-version-plan.md)） | 工作空間取代 Team 成為最上層；模組依 [D-0025](../decisions/0025-module-hot-plug.md) 安裝到工作空間並熱插拔到專案；Worker 與派工依 [D-0026](../decisions/0026-worker-core.md) 成為核心能力；介面資料全部改由伺服器提供，移除 mock | F-04、F-05、F-10（部分）、F-18、F-22、F-23、F-31、F-36（AC-1、2）、F-37 | E2E-11、E2E-12：兩個工作空間互相隔離；目標看板的卡片拖到代辦後由 Worker 排程執行，接上 worker團隊後可改派 |
| **M3 編輯器** | ACP agent 端 | F-20、F-05（worktree） | 在 Zed 中透過 PactUI 對話，Web UI 即時看到同一個 Run |
| **M4 Worker、記憶與第一個驗證情境** | Worker、記憶池、@Worker；共享狀態原語、白板與懸賞模組、模組管理、多 session 總覽、每 Run worktree（vibe coder，[D-0018](../decisions/0018-vibe-coder-first.md)） | F-10、F-12、F-08、F-36、F-37、F-44、F-45、F-21（AC-5） | 替換 Worker 的 agent 來源後，Worker 仍記得先前的專案慣例；E2E-9 |
| **M5 本地模型與協作** | Ollama 自建迴圈、多角色 harness | F-17、F-16 | `builtin.trio` 以 Claude（dev）＋Codex（reviewer）完成任務；`builtin.focus` 以 Ollama 完成任務 |
| **M6 沉澱、遠端與收尾** | 繼承、沉澱、匯出、SSH 環境、PM UI 完整化、theme、PWA、team 模式 | F-06、F-13、F-24、F-26（ssh）、F-23、F-27、F-28（P1）、F-29、F-30 | 端到端情境 E2E-1 至 E2E-6 全部通過 |
| **M7 Team 模式** | 多人協作、租約、角色權限、跨 Team 視察 | F-31（Team）、F-32、F-33、F-34（P1）、F-35 | E2E-8 |
| **M7.5 自動化基礎** | 觸發器、確定性步驟、通知、連接器、預算、對外動作政策（[D-0016](../decisions/0016-triggers-m7-5.md)） | F-38、F-39、F-40、F-41、F-42、F-43（P2） | E2E-10 |
| **M8（MVP 後）** | 遠端 Runner（Colab 等）、第三方 UI 外掛、自訂角色、資料集 | F-26（遠端 Runner）、F-28（P2）、F-34（P2）、F-46 | E2E-7 |

## 2. 端到端驗收情境

MVP 完成的定義：E2E-1 至 E2E-6 與 E2E-8 全部通過。每個情境使用固定的測試資料（測試 repo `pactui-e2e-fixture`，含一個有失敗測試的小型 TypeScript 專案）。

### E2E-1 安裝到第一個任務

1. 乾淨機器上 `docker compose up -d`，在 Web UI 建立 owner 與 Team。
2. 安裝 `pactui`，配對 Host Runner；本機環境自動出現。
3. 建立 Project，workspace 指向測試 repo（worktree 模式）。
4. 建立 Task「修好失敗的測試」，附兩條驗收條件，指派給使用 `builtin.focus`＋Claude Agent 的 Worker。

**通過條件**：Run 完成；測試通過；Task 轉 `in_review` 或 `done`；transcript 含檔案 diff；全程 ≤ 15 分鐘（人工計時）。

### E2E-2 PM 與開發者共用同一張卡（MVP 核心情境，對應構想 [04 情境 1、2](../concept/04-personas.md)）

1. PM 在看板建立 Task，以 `builtin.trio` 執行（pm＝Claude、dev＝Claude、reviewer＝Codex）。
2. pm 角色拆出子任務；dev 遇到需要執行 `npm install` 的權限請求 → PM 在待決面板允許。
3. 開發者在 Zed 以 `pactui acp` 打開同一個 Project，接手其中一個子任務繼續對話。
4. 開發者在 Zed 中完成後，子任務狀態更新。

**通過條件**：PM 看板在 1 秒內反映 Zed 中的變更；reviewer 的審查結果出現在 Task 討論串；所有事件的 actor 正確（user／worker／agent）。

### E2E-3 Worker 換腦不失憶

1. Worker「後端開發」以 Claude Agent 完成任務，過程中寫入記憶「API 一律 snake_case」並被 accept。
2. 將該 Worker 的 agent 來源換成 Ollama（支援工具的本地模型）。
3. 給新任務「新增一個 API 端點」。

**通過條件**：新 Run 的第一個 prompt 包含該記憶；產出的端點命名符合 snake_case；Worker 的歷史 Run 完整保留。

### E2E-4 Project 隔離

1. 同一 Team 下建立 Project A、B，各寫入不同記憶。
2. 在 A 的 Run 中，agent 嘗試以 MCP 搜尋 B 的記憶、讀取 B 的 workspace 路徑、以 B 的 ID 呼叫工具。

**通過條件**：全部失敗或回空結果；事件日誌記錄被拒的嘗試；B 的資料完全未出現在 A 的 transcript。

### E2E-5 沉澱到 Team 再被繼承

1. 在 Project A 中把一條含有絕對路徑與假 API key 的記憶提出沉澱。
2. 確認去識別報告列出路徑與 key；owner 確認後 approve。
3. 建立 Project C，繼承該 Team 資產最新版。

**通過條件**：Team 資產中不含路徑與 key；C 的 agent 搜尋得到該記憶且標示 `scope: team`；A 的原文無法從 Team 端讀到。

### E2E-6 SSH 遠端執行

1. 在主機設定檔加入一台測試用 SSH 主機（CI 中為容器化的 sshd，已安裝 agent CLI 與 Ollama）。
2. Project workspace 綁定該 ssh 環境，以 `builtin.focus` 分別用 Claude Agent 與 Ollama 完成 E2E-1 的任務。

**通過條件**：檔案變更發生在遠端；PactUI 資料中無 SSH 祕密（F-26.AC-5）；斷線重連行為符合 F-26.AC-7。

### E2E-8 Team 模式：多人 × 多 Worker 與跨部門視察

1. Team Org 下建立「研發部」「設計部」兩個 Team；研發部有 3 位成員（owner、member、viewer）與 2 個 Worker（只有 owner 與 member 可指揮其中一個）。
2. 兩位成員同時編輯同一個 Task 描述，並同時嘗試對同一個 Run 下 prompt。
3. viewer 嘗試指揮 Worker；member 嘗試指揮不在其可指揮清單的 Worker。
4. Org auditor 以視察身分加入研發部，Org admin 以管理身分加入設計部並修改一個 Task。

**通過條件**：描述合併無遺失且只產生一個 `task.updated`；第二個 prompt 被租約擋下並可請求接手；viewer 與越權 member 被拒且有 `access.denied`；auditor 無法寫入；admin 的修改在稽核頁標示為 supervisor；兩個 Team 的資料互不可見。

### E2E-7 Colab 遠端 Runner（M8，MVP 後）

1. 在 Colab notebook 安裝並配對遠端 Runner（經 Cloudflare Tunnel）。
2. harness 的 `trainer` 角色指定 Colab 環境、`dev` 角色指定本機環境，完成「在本機改程式、在 Colab 跑訓練腳本並回傳結果」。

**通過條件**：兩個角色各自在指定環境執行；訓練輸出以 Artifact 出現在 Task；Colab 回收後重新配對可沿用同一環境。

### E2E-9 vibe coder：12 個 session 以白板與懸賞協作（M4，第一個驗證情境）

1. Project 設定 `isolation: run`，並安裝 `builtin.whiteboard` 與 `builtin.bounty`。以模擬 agent 開 12 個 Run：8 個經 PactUI 啟動，4 個是外部 session（session token）。
2. 人張貼 5 個懸賞，其中兩個宣告重疊的 `paths`。一個 session 張貼筆記「錯誤碼用 `E_` 前綴」。
3. 一個 session 張貼依賴懸賞（`blockedBy`），然後等待。

**通過條件**：
- 每個懸賞恰好被認領一次。
- 路徑重疊的第二個懸賞會等第一個完成。
- 所有經 PactUI 啟動的 session，下一回合的 prompt 都含有那則筆記。
- 依賴的懸賞完成後，等待者在 2 秒內恢復。
- 12 個 Run 同時讀寫白板時，更新延遲 p95 < 1 秒。

### E2E-10 自動化：排程信件分診與早安摘要（M7.5）

1. 以測試 IMAP 伺服器作為連接器。建立兩個觸發器：每 10 分鐘的排程觸發器，以及每天 08:30（使用者時區、略過假日）的摘要觸發器。
2. 注入 20 封測試信，其中 2 封是 VIP，1 封要求回信。

**通過條件**：
- 分類以 `ctx.tools.run` 抓信，只有需要判斷的信才開 agent session。
- VIP 信在 1 分鐘內推播。
- 回信草稿以 Decision 等待核准，核准前沒有任何寄出動作。
- 08:30 的摘要只送一次。
- IMAP 斷線時依重試政策處理，第 3 次失敗後通知。

## 3. 測試策略

| 層級 | 內容 | 工具（建議） |
|------|------|--------------|
| 單元 | 事件 reducer、狀態轉移、權限檢查、去識別規則 | 依實作語言的標準框架 |
| 契約 | OpenAPI 與 MCP schema 驗證；ACP 錄放測試（錄製真實 agent 的 JSON-RPC 對話後重播） | Schema 驗證器、自建錄放工具 |
| 整合 | 容器＋Host Runner＋模擬 agent（實作 ACP 的假 agent，可腳本化回應） | Docker Compose |
| 端到端 | E2E-1 至 E2E-6；真實 agent 的情境在 nightly 執行（需 API key），其餘用模擬 agent 於每次 PR 執行 | Playwright（Web UI）＋腳本 |
| 人工 | Zed／JetBrains 實機、Windows 主機、安裝體驗、無障礙抽查 | 檢查表 |

**模擬 agent** 是 MVP 的必要交付物：一個以腳本驅動的 ACP agent，可重現串流、工具呼叫、權限請求、錯誤，讓大多數測試不依賴付費 API 與模型的不確定性。

## 4. 規劃書之後的工作

1. 依本規劃書選定技術棧（核心語言、Web 框架、ACP SDK），寫成決策紀錄。
2. 把 03、04 的契約轉為 OpenAPI 與 JSON Schema 原始檔，作為實作與測試的單一來源。
3. 依里程碑建立工作項目，從 M0 開始。
