# 範例 01：個人全端 Web 應用

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 一個人在課餘做一個全端 Web 應用（前端、API、資料庫各一層），例如記錄讀書時段與進度的個人工具。每天能用的時間約兩小時，同時開 Claude Agent 寫程式、Codex CLI 做審查。前端依自己的規則優先用 Kallopis 的樣式。目標是在幾週內上線一個自己每天會用的版本，資料表改動不能弄丟既有紀錄。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent（`claude-agent-acp`）負責實作；Codex CLI（`codex-acp`）負責審查 diff 與挑錯 |
| 互動介面 | Web 看板管理功能切片；待決面板處理權限請求與遷移核准；Run transcript 看 diff；需要細修時用編輯器經 ACP 接手 |
| 工作模式 | 上下文層：專案記憶池放慣例（例如「日期一律存 UTC」）；指揮流程層：人自己指派，不裝流程模組；迴圈層：`builtin.focus` |
| agent 編組 | 兩個臨時 Run：一個實作、一個審查，同一張任務卡上依序開；人負責拆卡與合併 |
| 共享工作狀態 | 每個功能一張任務，下分前端、API、資料表三個子任務；驗收條件逐條勾；遷移前的 Decision（approval）；審查意見寫成任務訊息 |
| 範本 | 從空 Project 開始；結束後把「功能切片＋審查 Run」這組設定留作自己下一個 Web 專案的起點【假設】 |
| 執行環境與外部連接 | 本機 Host Runner；Project worktree；部署由 agent 在本機執行部署指令，經權限請求等人核准 |

## 流程

1. chiayu 在 Web UI 建 Project，目標寫「讀書時段紀錄，手機瀏覽器也能用」，workspace 指向本機 repo。
2. 在看板建任務「新增時段紀錄」，拆三個子任務，各附驗收條件：前端「表單在 375 px 寬度可操作」、API「回傳格式符合既有型別」、資料表「遷移可回復，既有資料筆數不變」。
3. 對前端子任務開 Run（`builtin.focus`＋Claude Agent）。agent 經 MCP 讀任務與驗收條件，用 Kallopis 的元件寫表單，要執行 `npm install` 時權限請求出現在待決面板，chiayu 允許。
4. 回合結束後任務自動轉 `in_review`。 chiayu 在同一張卡開第二個 Run，選 Codex CLI，請它只看 transcript 裡的 diff 並用 `pactui_post_message` 把問題寫進任務討論串。
5. 資料表子任務屬於高風險：Claude Agent 寫好遷移後，以 `pactui_request_decision` 發一個 approval，附遷移內容摘要；chiayu 在待決面板看完才核准執行。
6. 三個子任務的驗收條件都勾完，父任務顯示 3／3，chiayu 拖到 `done`；若有條件沒勾，轉 `done` 要附理由。
7. 上線時 agent 執行部署指令，權限請求再次進待決面板，由 chiayu 決定是否放行；部署後 chiayu 用手機開網址確認。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 「375 px 可操作」這類畫面條件用對話描述不清，現況靠人用手機看；agent 即時產生預覽介面不在規劃內 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 實作與審查用不同 agent 來源，人決定誰在什麼時候上場，而不是由單一 agent 自己委派 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 兩個 agent 都透過同一組 MCP 工具讀寫同一張任務卡 |

## 現況對照

功能編號見[功能規格](../spec/06-features.md)，里程碑見[里程碑](../spec/08-milestones.md)。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 任務、子任務、驗收條件逐條勾、完成數 | 已有（M2 程式） | F-07 AC-3、AC-4 |
| 權限請求出現在待決面板 | 已有（M2 程式） | F-09 AC-1、AC-2 |
| agent 主動發 approval 的 Decision | 已有（M2 程式） | F-21，`pactui_request_decision`（apps/server/src/mcp/tools.ts） |
| 同一張卡分別用 Claude Agent 與 Codex CLI 開 Run | 已有（M2 程式） | F-18 AC-3、F-11 |
| `builtin.focus` 回合結束轉 `in_review` | 已有（M2 程式） | F-15 AC-3，apps/server/src/harness/builtin.ts |
| 專案慣例寫成記憶並帶進 prompt | 規劃於 M4 | F-12；builtin.ts 註解寫明記憶在 M4 加入 |
| Project worktree | 部分已有（M2 程式） | F-05 AC-2；`packages/protocol/src/entities.ts` 的 `mode: worktree`、`apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree；規劃書把完整驗收排在 M3 |
| 編輯器經 ACP 接手同一個 Project | 規劃於 M3 | F-20 |
| 審查 Run 自動接在實作 Run 之後 | 規劃於 M5 | F-16（`builtin.trio` 的 reviewer） |
| 實作與審查兩個 Run 在同一 Project 同時進行 | 已有（M2 程式） | F-11 AC-6（預設上限 4，超過排隊） |
| 驗收條件由程式自動判定，agent 不能自己勾 | 規劃書未排入 | 現行 `pactui_update_task` 可由 agent 標記達成（apps/server/src/mcp/tools.ts） |

## 生產力

- **實質生產力**：一個上線、自己每天使用的 Web 應用。可觀察的證據：部署後的網址、每個功能任務的驗收條件勾選紀錄與 transcript 裡的 diff、遷移前後資料筆數一致的紀錄。
- **潛在生產力**：一個人同時用兩種 agent 時，不用在兩個對話視窗之間抄任務描述與審查意見；高風險的遷移有固定的人工核准點。可觀察的證據：審查意見直接出現在任務討論串的次數、遷移 Decision 的核准紀錄、每個功能從開卡到 `done` 的時間。
