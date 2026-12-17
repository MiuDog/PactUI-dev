# 範例 37：Worker 換 agent 來源不失憶（含本地模型）

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

這對應 E2E-3。 chiayu 的研究專題有一個資料查詢 API，由 Worker「後端開發」負責，一開始綁 Claude Agent。做了幾週後，chiayu 想把例行的小端點改交給自己電腦上的本地模型（Ollama）：一來減少雲端用量，二來接下來兩週常在網路不穩的地方工作。 chiayu 要的是：換掉 agent 來源後，Worker 還是同一個「人」，記得已經講好的慣例，過去的工作紀錄一筆不少；遇到難的任務再換回 Claude，也一樣不失憶。限制：本機模型要支援工具呼叫；換來源只能由 chiayu 自己做。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 同一個 Worker 先後綁三種來源：Claude Agent → 本機 Ollama（支援工具的模型）→ 遇到難題時換回 Claude Agent |
| 互動介面 | Worker 頁（職責、binding 可替換、個人記憶、歷史 Run）；記憶頁（accept）；Agent 來源設定頁（檢查 Ollama 模型是否存在、是否支援工具）；Run transcript（看第一個 prompt 帶了什麼） |
| 工作模式 | 上下文層：記憶池（Worker 個人記憶與 Project 記憶）；指揮流程層：不裝，chiayu 直接指派；迴圈層：綁 Claude 時是 `builtin.focus` 代理 ACP，綁 Ollama 時改用 PactUI 自建的 Ollama 迴圈 |
| agent 編組 | 只有一個 Worker「後端開發」，職責「資料查詢 API 的端點與測試」；它的身分、職責、記憶、歷史都在 PactUI，跟綁哪個 agent 無關 |
| 共享工作狀態 | 指派給 Worker 的 Task 與驗收條件；記憶「API 一律 snake_case」（accepted）；Run 的歷史與 transcript；Worker binding 的變更事件 |
| 範本 | Worker 從 Team 的「後端開發」範本建立；這次換來源只改 Project Worker，不動 Team 範本 |
| 執行環境與外部連接 | 本機 Host Runner 與本機 Ollama；無 |

## 流程

1. 「後端開發」綁 Claude Agent 完成「列出課程」端點。Run 過程中它寫下記憶「API 一律 snake_case」，狀態 proposed；chiayu 在記憶頁 accept（E2E-3 步驟 1）。
2. chiayu 到 Agent 來源設定頁新增 Ollama 來源，檢查結果顯示模型存在、支援工具呼叫。若選到不支援工具的模型，建立 Run 時會回 `model_no_tools`。
3. chiayu 在 Worker 頁把 binding 換成 Ollama（步驟 2）。Worker 的職責、個人記憶、歷史 Run 都沒變。
4. 指派新任務「新增一個 API 端點：依學期篩選課程」，附兩條驗收條件（步驟 3）。
5. 新 Run 啟動，chiayu 打開 transcript：第一個 prompt 包含 Worker 職責與「API 一律 snake_case」這條記憶。Ollama 迴圈讀檔、改檔、跑測試，所有工具呼叫都在 transcript 裡。
6. 產出的端點路徑與欄位都是 snake_case，測試通過，Task 轉 in_review。對話變長時迴圈自動壓縮，固定區的職責與記憶仍在。
7. 某天 chiayu 網路正常，把一個牽涉查詢效能的任務交回 Claude：再換一次 binding，新 Run 照樣帶到同一批記憶。Worker 頁的歷史 Run 列表裡，Claude 與 Ollama 跑的 Run 並排，各自標示來源。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 慣例存在記憶池，換來源時不必把規則檔另抄一份到另一家 agent 的設定裡 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | Worker 是比 agent 高一層的角色（[D-0006](../decisions/0006-worker.md)），人管的是 Worker，底下的 agent 可以換 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 記憶與職責放在 PactUI，經 MCP 或 prompt 帶給任何來源；本地模型沒有現成 agent 外殼，由 PactUI 的迴圈補上 |

## 現況對照

E2E-3 的通過條件：新 Run 的第一個 prompt 包含該記憶；產出的端點命名符合 snake_case；Worker 的歷史 Run 完整保留。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| Claude Agent 來源、來源可用狀態檢查 | 已有（M2 程式） | F-18 AC-2、AC-3 |
| 協定中的 ollama 來源型別 | 部分已有（M2 程式） | F-18 AC-1；迴圈本身在 F-17 |
| 指派 Task、驗收條件逐條標記 | 已有（M2 程式） | F-07 |
| Run transcript 看到第一個 prompt 與工具呼叫 | 已有（M2 程式） | F-11 AC-2 |
| `builtin.focus` 的第一個 prompt 帶職責與記憶 | 部分已有（M2 程式） | F-15 AC-1；目前只帶目標與任務，職責與記憶等 M4（`apps/server/src/harness/builtin.ts`） |
| Worker 的 binding 可替換，職責、記憶、歷史不變 | 規劃於 M4 | F-10 AC-2；M4 展示「替換 Worker 的 agent 來源後仍記得慣例」 |
| 記憶 proposed、accept，Worker 個人記憶 | 規劃於 M4 | F-12 AC-2、F-10 AC-4 |
| Ollama 迴圈：工具呼叫、自動壓縮、不支援工具時回 `model_no_tools` | 規劃於 M5 | F-17 AC-2、AC-3、AC-5 |
| Worker 頁：替換 binding、列出各來源的歷史 Run | 規劃於 M6 | F-23（Worker 頁） |
| 只有可指揮者能替換 binding | 規劃於 M7 | F-34 AC-3 |
| E2E-3 全部通過 | 規劃於 M6 | [spec/08](../spec/08-milestones.md) M6 展示 E2E-1 至 E2E-6 |

## 生產力

- **實質生產力**：資料查詢 API 在換了兩次 agent 來源的情況下持續交付，端點命名一致。可觀察的證據：Worker 歷史 Run 中各來源完成的 Task 數、新端點通過的驗收條件、命名不一致而被退回的次數（應為零）。
- **潛在生產力**：選 agent 變成可以隨時改的決定，不再被慣例綁死在某一家；網路不穩或想省雲端用量時，本機模型也接得上同一份工作狀態。可觀察的證據：換來源後第一個 Run 裡 chiayu 重新交代慣例的次數、本機模型完成的 Task 比例。
