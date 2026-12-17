# 範例 14：接手舊專案：重構與遷移

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 重新接手幾年前寫的活動報名系統：伺服器端是舊版 PHP 加 jQuery，資料存在一台 VPS 的 MySQL，沒有測試、沒有文件，作者本人也記不得細節。【假設】目標是在不中斷報名的前提下，逐頁遷到 TypeScript 與 PostgreSQL。資料庫裡有報名者的姓名與聯絡方式，agent 只能看去識別後的副本；一人開發，三個 agent，每次切換一條路由都要 chiayu 親自抽查。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 讀舊程式、寫特徵測試與新實作；Codex CLI 獨立審查遷移腳本與新舊行為差異；Ollama 本地模型讀去識別後的資料副本，統計欄位的實際用法 |
| 互動介面 | Web 看板（一條路由或一張資料表一張卡）、待決面板（舊行為要保留還是修掉、遷移能不能執行）、Run transcript、Task 詳情看新舊回應的差異 |
| 工作模式 | 上下文層：記憶池存「考古筆記」（例如「報名截止時間用伺服器時區，不是台灣時間」），`builtin.whiteboard` 列「未解的舊行為」；指揮流程層：自訂流程「先凍結再改」（特徵測試先過、凍結，才開始改寫）；迴圈層：`builtin.focus` |
| agent 編組 | Worker「考古」（Claude Agent，只讀舊程式寫筆記）、Worker「改寫」（Claude Agent）、Worker「遷移審查」（Codex CLI）、Worker「資料統計」（Ollama，只讀副本）；chiayu 指揮全部 |
| 共享工作狀態 | Task 依 AI 穩定開發流程的類型分：T7 重構（每條路由）、T3 資料模型與遷移（高風險）；驗收條件如「新路由對 40 個錄製請求的回應與舊版一致」「遷移在副本上跑兩次結果相同」；Decision 為舊行為取捨（choice）、遷移執行（approval）；記憶為考古筆記 |
| 範本 | 從空白 Project 開；結束後把「先凍結再改」與考古筆記的格式沉澱到 Team |
| 執行環境與外部連接 | 本機（Host Runner）放新程式；舊伺服器經 SSH 環境讀程式與日誌；新舊版本各用一個 worktree 並排；無連接器 |

## 流程

1. chiayu 先自己做一份去識別的資料庫副本（姓名與電話換成假值），放到本機；agent 從頭到尾只接觸這份副本。
2. 考古 Worker 經 SSH 環境讀舊伺服器的程式與存取日誌，列出所有路由與它們實際被呼叫的次數，把讀到的隱含規則寫成考古筆記（記憶，`proposed`），chiayu 看過再 accept。
3. 對每條路由，改寫 Worker 先錄下舊版的請求與回應，寫成特徵測試；測試凍結後才開新卡做改寫。這一步屬於流程中的 G2，實作 agent 不能改測試。
4. 遇到看起來像錯誤的舊行為（例如額滿後仍可報名一人），agent 不自行決定，而是發 choice Decision：「照舊保留」「修正並通知 chiayu 調整公告」；未決之前這條路由的卡停在白板的「未解的舊行為」。
5. 資料遷移：資料統計 Worker 以本地模型統計每個欄位的實際值分布，發現某欄位混用兩種日期格式；改寫 Worker 寫遷移腳本，遷移審查 Worker 用 Codex CLI 獨立檢查，並在副本上跑兩次比對結果。
6. 遷移屬高風險類型，正式執行前一定是 approval Decision，附副本上的比對報告；chiayu 核准後，由 chiayu 本人在維護時段執行，agent 不碰正式資料庫。
7. 每切換一條路由到新系統，chiayu 抽查新舊回應差異與日誌後，才把卡移到 `done`；全部切完，舊伺服器保留唯讀一段時間。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「先凍結再改」與考古筆記是接手舊專案的固定模式，下一個舊專案可直接套用 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 讀舊程式、改寫、審查遷移分給不同 Worker，審查用不同來源的 agent，降低同一個模型自己審自己 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 「先凍結再改」是自訂指揮流程，上下文層用內建的記憶池與白板 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 路由卡、資料表卡、驗收條件 | 已有（M2 程式） | F-07 |
| 改寫 agent 經 MCP 不能改寫驗收條件文字 | 已有（M2 程式） | `apps/server/src/mcp/tools.ts` 的 `pactui_update_task` 只收 `criterionMet` |
| 特徵測試檔案本身凍結、實作 agent 不能修改 | 規劃書未排入 | 無對應 F 編號 |
| 舊行為取捨（choice）、遷移執行（approval）Decision | 已有（M2 程式） | F-09、`pactui_request_decision` |
| 遷移指令的權限請求進待決面板 | 已有（M2 程式） | F-09、`apps/server/src/harness/execution.ts` |
| Claude Agent 與 Codex CLI 並用 | 已有（M2 程式） | F-18 |
| 執行環境型別 `ssh` | 部分已有（M2 程式） | 協定已定義 `ssh`；實作見 F-26 |
| 經 SSH 環境讀舊伺服器程式與日誌 | 規劃於 M6 | F-26（ssh）、[D-0010](../decisions/0010-execution-environments.md) |
| 新舊版本各用一個 worktree | 部分已有（M2 程式） | F-05 AC-2；`packages/protocol/src/entities.ts` 的 `mode: worktree`、`apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree；規劃書把完整驗收排在 M3 |
| 考古筆記以記憶寫入（`proposed`），人 accept | 規劃於 M4 | F-12 AC-2 |
| 白板列「未解的舊行為」 | 規劃於 M4 | F-36 |
| Ollama 本地模型統計副本資料 | 規劃於 M5 | F-17 |
| 新舊回應差異的並排檢視 | 規劃於 M6 | F-28（P1） |
| 「先凍結再改」沉澱到 Team | 規劃於 M6 | F-13 |

## 生產力

- **實質生產力**：遷到 TypeScript 與 PostgreSQL 的報名系統，期間報名不中斷，舊資料完整搬移。可觀察的證據：每條路由的特徵測試結果、遷移在副本上的兩次比對報告、遷移 approval Decision 的紀錄。
- **潛在生產力**：沒有文件的舊程式被整理成可搜尋的考古筆記，忘掉的隱含規則不用再靠記憶找；高風險的遷移有固定的審查與核准路徑。可觀察的證據：accepted 的考古筆記數、「未解的舊行為」清單從開到清空的時間、切換後回報的行為差異數。
