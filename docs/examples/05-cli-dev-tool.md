# 範例 05：CLI 與開發者工具

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 做一個給自己用的命令列工具，例如把筆記庫的檔案整理成固定格式並檢查連結。限制：要在 Windows、macOS、Linux 上行為一致（路徑分隔、換行、編碼）；說明文字、錯誤訊息與結束碼是對外介面，改了要有紀錄；打包成單一執行檔。 chiayu 習慣整天待在終端機，不想為了看任務切到網頁，所以主要從自己開的 CLI agent session 工作，Web UI 只用來看總覽與核准。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 兩個終端機裡的 CLI agent session（一個寫功能、一個寫跨平台測試）；Ollama 本地模型跑大量的說明文字校對【假設】 |
| 互動介面 | CLI 外部 session（以 session token 經 MCP 接入）；Web 看板與待決面板只在需要決定時開；多 session 總覽看兩個終端機在做什麼 |
| 工作模式 | 上下文層：`builtin.whiteboard` 放跨 session 的約定（「結束碼 2 代表輸入錯誤」）；指揮流程層：不裝，人直接分工；迴圈層：外部 session 由使用者自己的 CLI 驅動 |
| agent 編組 | 兩個外部 session 加一個經 PactUI 啟動的本地模型 Run；沒有長期 Worker |
| 共享工作狀態 | 每個子指令一張任務，驗收條件「三個作業系統的快照輸出一致」「結束碼符合約定」；說明文字變更以 Decision 核准；白板筆記 |
| 範本 | 「子指令任務＋快照測試條件＋結束碼約定」留給下一個 CLI 工具【假設】 |
| 執行環境與外部連接 | 本機 Windows Host Runner；一台 Linux 機器以 SSH 環境跑測試；每個 Run 各自的 worktree |

## 流程

1. chiayu 在 Web UI 建 Project 與四張子指令任務，安裝 `builtin.whiteboard`，workspace 設為每個 Run 各自 worktree。
2. 在第一個終端機開自己的 CLI agent session，換發一個只限這個 Project 的 session token 接上 PactUI MCP。session 出現在 Run 清單，標示為外部 session。
3. 這個 session 用 `pactui_list_tasks` 讀任務，把「`check` 子指令」任務轉為 `in_progress`，寫完功能後在白板張貼「結束碼 2 代表輸入錯誤、3 代表連結失效」。
4. 第二個終端機的 session 負責跨平台測試：它讀到白板上的結束碼約定，為每個子指令寫快照測試，涵蓋 Windows 路徑與 CRLF 換行。
5. 測試在 Linux 的 SSH 環境跑一次、在本機 Windows 跑一次，兩邊快照不一致的地方寫回任務訊息，由第一個 session 修。
6. `--help` 文字要改時，session 發 approval 的 Decision，附改前改後；chiayu 在終端機切到瀏覽器的待決面板核准，或撤銷 session token 讓該 session 停止寫入。
7. 打包單一執行檔後，chiayu 在三個作業系統各跑一次冒煙測試，勾完驗收條件；說明文字的校對交給 Ollama 本地模型批次處理。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 人選擇的介面是終端機，PactUI 要能讓終端機裡的 session 讀寫同一份狀態，不強迫切到網頁 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 兩個使用者自己開的 session 需要彼此知道約定，靠白板而不是互傳對話 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 外部 session 只透過 MCP 接入，harness 的上下文注入對它不保證生效 |

## 現況對照

功能編號見[功能規格](../spec/06-features.md)，里程碑見[里程碑](../spec/08-milestones.md)。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 終端機裡的 agent 經 MCP 讀寫任務 | 已有（M2 程式） | F-21，8 個工具（apps/server/src/mcp/tools.ts） |
| 以 session token 登記外部 session，可撤銷 | 部分已有（M2 程式） | F-21 AC-5、D-0020；換發端點 `POST /projects/:projectId/session-tokens` 在 `apps/server/src/http/agent-routes.ts`，完整驗收排在 M4 |
| 白板記錄跨 session 約定 | 規劃於 M4 | F-36 AC-5、AC-13 |
| 多 session 總覽 | 規劃於 M4 | F-44 |
| 在 Project 安裝 `builtin.whiteboard` 模組 | 規劃於 M4 | F-37、D-0015（Project 預設不裝模組） |
| 每個 Run 各自 worktree | 規劃於 M4 | F-45 AC-1 |
| Windows 主機上的 Host Runner 與路徑處理 | 已有（M2 程式） | F-22 AC-5；apps/runner/src/paths.ts |
| Linux 機器當 SSH 執行環境 | 規劃於 M6 | F-26 AC-1、AC-3 |
| 說明文字變更以 approval 的 Decision 核准 | 已有（M2 程式） | F-09、`pactui_request_decision` |
| Ollama 本地模型跑批次 Run | 規劃於 M5 | F-17 |
| 快照測試由 PactUI 在 agent 外執行 | 規劃於 M7.5 | F-39 `ctx.tools.run` |

## 生產力

- **實質生產力**：一個三個作業系統行為一致的單一執行檔 CLI。可觀察的證據：三邊的快照測試結果、結束碼約定的白板紀錄、說明文字變更的核准紀錄。
- **潛在生產力**：習慣終端機的人不必改變工作方式就能共用任務與約定；跨平台差異在 Windows 主力機上也能驗證 Linux 行為。可觀察的證據：外部 session 在 Run 清單中的活動紀錄、因白板約定而沒有重工的次數、SSH 環境的測試 transcript。
