# 範例 40：需求收斂與驗收條件產生器當模組（prototyper）

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 要在個人 Web 應用裡加「從試算表匯入資料」的功能，需求還很模糊。這次不直接叫 agent 實作，而是把自己的 prototyper 當成 PactUI 上的一個模組來用：prototyper 負責兩塊核心，收斂需求（把對話整理成規格，列出還沒決定的地方）與驗收成果（在 agent 外判斷是否達成），呈現層只有決策表單與驗收結果。PactUI 提供底層的任務、Decision、事件與介面。限制：選項由人選，agent 只列出選項與取捨、不替人挑；驗收條件在實作前定好，實作 agent 不能改。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 做需求收斂與規格草稿；Codex CLI 做實作；驗收判斷不靠任一個實作 agent【假設】 |
| 互動介面 | 待決面板當決策表單（每個未決策項目一張 choice 或 input Decision，附選項與取捨）；prototyper 的「未決策區塊」與「驗收結果」面板以 UI 外掛掛在 inspector【假設】；Run transcript 看收斂對話 |
| 工作模式 | 上下文層：prototyper 規格模組，每回合把「已決定」「未決定」清單注入 prompt【假設】；指揮流程層：prototyper 收斂流程（收斂、凍結驗收、實作、驗收、回流）；迴圈層：`builtin.focus` |
| agent 編組 | Worker「需求整理」（Claude Agent）只能建立 Decision 與子任務；Worker「實作」（Codex CLI）只讀凍結後的驗收條件；兩者都不能標記驗收達成【假設】 |
| 共享工作狀態 | 父 Task「試算表匯入」；每個未決策項目一張 Decision；決定後產生帶驗收條件的子任務；驗收結果寫回各條件；回流時新增 Decision 並把相關子任務設為 `blockedBy` |
| 範本 | 從 Team 的「prototyper 模組組合」開 Project【假設】；結束後把「匯入類功能常見的未決策項目」沉澱成 Team 資產【假設】 |
| 執行環境與外部連接 | 本機 Host Runner；驗收用的測試在 local 環境執行；無連接器 |

## 流程

1. chiayu 在 Run transcript 和 Worker「需求整理」對話，講目的與限制（檔案大小、欄位對應、錯誤處理）。
2. 收斂模組把對話整理成規格草稿，列出未決策項目，例如「欄位對不上時要中止還是略過」「重複資料怎麼判斷」。每一項先過「問題必要性」檢查，只有會影響實作或驗收的才變成 Decision【假設】。
3. 待決面板出現 4 張 Decision，每張列出全部選項與各自的取捨，不替人挑選。 chiayu 逐張選擇或填寫。
4. 全部決定後，模組把每個決定轉成子任務與驗收條件，例如「500 列的測試檔匯入後筆數一致」「欄位對不上時回傳列號與欄名」，並凍結。
5. Worker「實作」用 Codex CLI 依子任務實作；它經 MCP 讀得到驗收條件，但改不到文字。
6. 實作中 Codex 發現「日期欄位格式」沒有被決定，發一張 choice Decision；收斂模組把這件事記成回流，相關子任務 `blockedBy` 這張 Decision，回答後自動恢復 `in_progress`。
7. 驗收模組在 agent 外跑測試，逐條寫回達成與否；驗收結果面板顯示每條的證據。全部通過，或明確停下並附嘗試與錯誤，chiayu 再決定合併。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 需求細節用表單選，而不是在對話裡來回描述 |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 「收斂、凍結、實作、驗收、回流」是一套可重用的工作模式，以模組形式存在 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | prototyper 只寫收斂與驗收兩塊，其他（任務、Decision、介面、agent 接入）沿用 PactUI；模組怎麼掛見 [D-0015](../decisions/0015-harness-modules-and-contracts.md) |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| choice、input Decision 與待決面板 | 已有（M2 程式） | F-09；`pactui_request_decision` |
| `blockedBy` 指向 Decision，解決後自動回 `in_progress` | 部分已有（M2 程式） | F-07 AC-5；欄位型別在 `packages/protocol/src/entities.ts`，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列，程式中沒有自動恢復的處理 |
| 子任務與驗收條件，agent 經 MCP 建立 | 已有（M2 程式） | F-07；`pactui_create_task` |
| 驗收條件文字由 agent 改不到 | 已有（M2 程式） | `apps/server/src/mcp/tools.ts` 的 `pactui_update_task` 沒有改條件文字的參數 |
| 禁止實作 agent 標記驗收達成 | 規劃書未排入 | F-07、F-21 都沒有這項限制 |
| 上傳第三方 harness 模組 | 部分已有（M2 程式） | F-14；目前只註冊內建 harness（`apps/server/src/harness/builtin.ts`） |
| 上下文層每回合注入、共享集合、動作、契約 | 規劃於 M4 | F-36 AC-1 至 AC-4；D-0015 |
| Project 安裝與移除模組 | 規劃於 M4 | F-37 |
| Worker 與權限範圍 | 規劃於 M4 | F-10；Worker 權限 F-34 AC-4 屬 M7 |
| 帶 `command` 的驗收條件自動判定 | 規劃於 M4 | F-36 AC-11（懸賞） |
| 在 agent 外執行測試的確定性步驟 | 規劃於 M7.5 | F-39 |
| 未決策區塊、驗收結果面板（第一方 UI 外掛機制） | 規劃於 M6 | F-28 AC-1 |
| 第三方 UI 外掛載入 | 規劃於 M8 | F-28 AC-2 至 AC-5 |
| 沉澱到 Team 資產 | 規劃於 M6 | F-13 |

## 生產力

- **實質生產力**：上線的「試算表匯入」功能，以及一份和它對得上的規格與驗收紀錄。可觀察的證據：每個決定都能追到一張已解決的 Decision，每條驗收條件都有 agent 外產生的結果。
- **潛在生產力**：需求模糊時不必自己想齊所有要決定的事；同類功能下次從沉澱的未決策清單開始。可觀察的證據：實作開始後新增的回流 Decision 數量，以及第二個匯入類功能的收斂時間。
