# 範例 39：兩週驗證：Claude Code 與 Codex 共用任務、Decision、驗收，再複製到第二個專案

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

照 [成本效益與可行性評估](../concept/cost-benefit-and-feasibility.md) 第四節的檢驗方式：不先做模組契約，用 M2 現有的程式與 MCP server，手動搭一個每天實際使用的工作空間。工作模式是 AI 穩定開發流程（見 [範例 29](29-stable-dev-process.md)），Claude Code 負責實作，Codex 負責獨立審查，兩者共用同一份任務、Decision 與驗收條件。用兩週，在專案 A（一個 TypeScript 個人 Web 應用）上跑；再手動把它複製到專案 B（研究專題的資料處理工具），記下哪些能重用、哪些壞掉。一個人、兩個 agent，不寫任何新模組。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent（`claude-agent-acp`，即 Claude Code 的 ACP 包裝）做 G3 實作；Codex CLI（`codex-acp`）做 G5 獨立審查 |
| 互動介面 | Web 看板（G0 任務卡）、任務詳情（G1 驗收條件）、待決頁（權限與選擇題）、Run 頁與 transcript（看 diff 與審查意見） |
| 工作模式 | 不裝任何模組；上下文層與指揮流程層都由人手動執行（關卡順序寫在 Task 描述的固定段落裡）；迴圈層用 `builtin.focus` |
| agent 編組 | 沒有 Worker，每次都是臨時 Run：實作 Run 綁 Claude Agent，審查 Run 綁 Codex CLI，由人依關卡先後啟動 |
| 共享工作狀態 | 一張 Task 一個功能，驗收條件 3 到 6 條；子任務拆實作單位；agent 經 MCP 讀任務、標記驗收條件、貼註記、發 Decision；人在待決頁回答 |
| 範本 | 不從範本開；兩週後手動把專案 A 的設定與任務卡格式複製到專案 B，這個複製過程本身就是要觀察的對象 |
| 執行環境與外部連接 | 本機 Host Runner 的 local 環境；兩個 Project 各綁自己的 repo 路徑；無連接器、無觸發器 |

## 流程

1. 在同一個 Team 下新增兩個 agent 來源（Claude Agent、Codex CLI），配對本機 Host Runner，建立 Project A 並把 workspace 綁到專案 A 的 repo。
2. G0 到 G2：chiayu 在看板建 Task，填驗收條件；凍結靠人工紀律（agent 經 MCP 改不到條件文字，但可以自己標記達成）。
3. G3：從 Task 啟動實作 Run（Claude Agent＋`builtin.focus`）。agent 先呼叫 `pactui_get_context` 讀目標與驗收條件；遇到兩種做法時用 `pactui_request_decision`（choice）發問，chiayu 在待決頁選一個，agent 用 `pactui_get_decision` 取回答案繼續。
4. G4：chiayu 在本機自己跑測試與型別檢查，把結果貼進 Task 討論串（PactUI 還不能代跑確定性步驟）。
5. G5：從同一張 Task 啟動審查 Run（Codex CLI）。Codex 用 `pactui_get_task` 讀同一份驗收條件與討論串，逐條檢查，用 `pactui_post_message` 貼審查意見；不同意的地方發 approval 類 Decision 交給人。
6. G6 到 G7：chiayu 抽查後合併，把 Task 轉 `done`；未全部達成時要附 reason。事件日誌保留誰在何時標了哪一條。
7. 兩週中每天記三件事：切換 agent 時有沒有丟失上下文或已做的決定、每張卡的人介入次數、哪些步驟在 PactUI 外完成。
8. 第 15 天建立 Project B，照下表逐項手動複製，每一項記「直接可用」「要重做」「做不到」。

| 要帶到專案 B 的東西 | 在 PactUI 的位置 | 依程式判斷的結果 |
| :--- | :--- | :--- |
| 兩個 agent 來源 | Team 層 | 同一 Team 內直接可用（F-18） |
| Runner 配對與 local 環境 | Team 層 | 同一台機器直接可用；Project B 的 workspace 要重新綁（`PUT /projects/:projectId/workspace`） |
| 任務卡格式與關卡段落 | 各 Project 的 Task | 沒有範本，要手動或用 SDK 腳本重建（`packages/sdk`） |
| 「總是允許」的工具清單 | 綁在 Worker 與 Project | 不跟著走，要重新累積（F-09 AC-4） |
| 兩週內做過的決定 | 專案 A 的 Decision 與事件 | 留在 A；沒有記憶池與沉澱，帶不過去 |

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 兩家 agent 不經對方委派，而是透過同一份任務與驗收條件交接 |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 八道關卡目前只能寫在 Task 描述裡由人執行；第 8 步量出「工作模式抽出」缺什麼 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 兩個 agent 都只靠 ACP 與 MCP 接入，沒有改它們的程式 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| Claude Agent、Codex CLI 兩個來源 | 已有（M2 程式） | F-18 AC-3 |
| 從 Task 啟動 Run、看 transcript 與 diff | 已有（M2 程式） | F-11；F-15 |
| 驗收條件、子任務、未全部達成需附 reason | 已有（M2 程式） | F-07 AC-3、AC-4 |
| agent 發 choice、approval Decision 並取回答案 | 已有（M2 程式） | F-09；`apps/server/src/mcp/tools.ts` |
| 8 個 MCP 工具讀寫同一份任務 | 已有（M2 程式） | F-21 |
| 驗收條件文字由 agent 改不到 | 已有（M2 程式） | `pactui_update_task` 只能改狀態、加註記、標記達成 |
| 禁止實作 agent 自己標記驗收達成 | 規劃書未排入 | F-07、F-21 都沒有這項限制 |
| 在 agent 外跑測試並寫回結果 | 規劃於 M7.5 | F-39 `ctx.tools.run` |
| 有身分與記憶的 Worker | 規劃於 M4 | F-10、F-12 |
| 多角色 harness 自動串起實作與審查 | 規劃於 M5 | F-16 `builtin.trio` |
| 匯出、繼承 Team 資產 | 規劃於 M6 | F-24、F-06 |
| 把整個工作空間打包成範本 | 規劃書未排入 | 工作空間範本格式不在里程碑內 |

## 生產力

- **實質生產力**：專案 A 兩週內合併的功能，每一個都有通過的驗收條件與審查紀錄。可觀察的證據：`done` 的 Task 數、每張卡的人介入次數、事件日誌裡 Codex 的審查意見數。
- **潛在生產力**：切換 Claude Code 與 Codex 時不用重講需求與已做的決定；第二個專案的啟動成本變低。可觀察的證據：第 8 步表格裡「直接可用」的項目比例，以及專案 B 從建立到第一張卡完成所花的時間。
