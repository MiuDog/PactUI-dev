# 範例 38：本機改程式、遠端跑訓練

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 在做一個研究專題，要調整一個小型模型的訓練設定。筆電沒有 GPU：程式在筆電上改，訓練要送到實驗室的 GPU 主機（可以 SSH 進去），實驗室主機被占用時改用 Colab。一個人、兩個 agent：一個在本機改程式，一個在遠端執行訓練並回報指標。限制：SSH 金鑰只能留在筆電上；Colab 執行階段隨時可能被回收；每一輪訓練要跑數小時，啟動前要人看過設定。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent（`claude-agent-acp`）在本機改模型與資料前處理程式；Codex CLI（`codex-acp`）在遠端執行訓練腳本、讀 log、整理指標【假設】。實驗室主機上另有 Ollama，用來在遠端摘要長 log【假設】 |
| 互動介面 | Web 看板看每一輪實驗的卡；Run transcript 分別看兩個 agent 在哪個環境做了什麼；待決面板核准啟動訓練；訓練跑完時用手機 PWA 收通知 |
| 工作模式 | 上下文層：記憶池存「實驗命名規則」「哪些超參數已試過」；指揮流程層：自訂的「dev＋trainer」兩角色流程，dev 改完才交給 trainer；迴圈層：兩個角色各用 `builtin.focus` |
| agent 編組 | Worker「實驗開發」（本機、Claude Agent）；Worker「訓練執行」（遠端環境、Codex CLI）。由人指派任務，dev 完成子任務後 trainer 才能開始 |
| 共享工作狀態 | 每一輪實驗一張 Task，驗收條件寫「訓練腳本正常結束」「驗證集指標回寫到 Task」「設定檔與 commit 對得上」；子任務分「改程式」「跑訓練」；啟動訓練用 Decision；指標以訊息貼在 Task 討論串 |
| 範本 | 從空 Project 開；結束後把「dev＋trainer」流程與環境綁定方式沉澱到 Team，讓下一個研究專題繼承【假設】 |
| 執行環境與外部連接 | local（筆電上的 Host Runner）；ssh（實驗室 GPU 主機，金鑰留在筆電）；runner（Colab，經 Cloudflare Tunnel 連回）；程式改動放在 worktree |

## 流程

1. chiayu 在 Web 看板建立 Task「學習率改成 warmup＋cosine」，寫好三條驗收條件，拆成「改程式」「跑訓練」兩個子任務，後者 `blockedBy` 前者。
2. Worker「實驗開發」在本機 worktree 改程式，跑一次小批量的冒煙測試，經 MCP 把「改程式」子任務轉成 `in_review` 並貼上 diff 摘要。
3. chiayu 在 Run transcript 看 diff，確認後把子任務轉 `done`；「跑訓練」子任務解除阻塞。
4. Worker「訓練執行」在 ssh 環境啟動前，對「執行訓練腳本」發出權限請求，待決面板出現 Decision；chiayu 看過超參數後允許。
5. 訓練在遠端進行，transcript 標示這個 session 的環境是實驗室主機；agent 定時讀 log，把 loss 與驗證指標用訊息貼回 Task 討論串。
6. 實驗室主機被別人占用時，chiayu 把 Worker「訓練執行」改綁 Colab 的 runner 環境；Colab 被回收後重新配對，環境沿用同一個 ID，Project 綁定不用改。
7. 訓練結束，agent 標記「指標回寫」驗收條件達成，Task 轉 `in_review`；chiayu 用手機收到通知，回到電腦比對這一輪和上一輪的指標後關卡。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 兩個 agent 各自在不同環境，由人決定誰先誰後，而不是由一個 agent 自行委派 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 所有環境講同一套 Runner Protocol，harness 不必知道是本機、SSH 還是 Colab（[D-0010](../decisions/0010-execution-environments.md)） |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 「dev＋trainer」兩角色流程是可以抽出來給下一個研究專題用的工作模式 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 本機 Host Runner 與 local 環境 | 已有（M2 程式） | F-22；`apps/runner/src` |
| Claude Agent、Codex CLI 當 agent 來源 | 已有（M2 程式） | F-18；F-19 |
| 子任務、驗收條件 | 已有（M2 程式） | F-07 AC-3、AC-4 |
| 用 `blockedBy` 表示「跑訓練」要等「改程式」 | 部分已有（M2 程式） | F-07；欄位型別在 `packages/protocol/src/entities.ts`，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列，程式中沒有自動恢復的處理 |
| 啟動訓練前的權限請求進待決面板 | 已有（M2 程式） | F-09（permission） |
| agent 把指標貼回 Task 討論串、標記驗收條件 | 已有（M2 程式） | F-21 `pactui_post_message`、`pactui_update_task` |
| local、ssh、runner 三種環境型別 | 部分已有（M2 程式） | 型別在 `packages/protocol/src/agents.ts`；實作見下兩列 |
| 實驗室 GPU 主機的 ssh 環境（回報 GPU、Ollama） | 規劃於 M6 | F-26 AC-1 至 AC-7；E2E-6 |
| Project worktree | 部分已有（M2 程式） | F-05 AC-2；`packages/protocol/src/entities.ts` 的 `mode: worktree`、`apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree；規劃書把完整驗收排在 M3 |
| Worker（身分、職責、綁定環境） | 規劃於 M4 | F-10 |
| 記憶池存實驗慣例 | 規劃於 M4 | F-12 |
| 自訂兩角色 harness 套件 | 部分已有（M2 程式） | F-14；`apps/server/src/harness/builtin.ts` 目前只註冊內建 harness，上傳套件與沙盒尚未實作 |
| 同一 harness 的兩個角色分別在本機與 Colab 執行 | 規劃於 M8 | F-26 AC-11；E2E-7 |
| Colab 遠端 Runner 配對、回收後沿用同一環境 | 規劃於 M8 | F-26 AC-8 至 AC-10 |
| 手機 PWA 推播 | 規劃於 M6 | F-29 |
| 沉澱流程到 Team | 規劃於 M6 | F-13 |

harness 沙盒不開放網路（[D-0023](../decisions/0023-harness-no-network.md)）：下載資料集、讀遠端 log 都是 agent 在執行環境裡做，或經已註冊的工具，不是 harness 本身去連。

## 生產力

- **實質生產力**：研究專題的實驗結果，也就是每一輪訓練的設定、commit 與指標。可觀察的證據：每張實驗 Task 的驗收條件全部達成，討論串裡有對應的指標與 commit。
- **潛在生產力**：不必自己開 SSH、盯 log、記哪一輪用了什麼設定；手邊沒有 GPU 也能用實驗室主機或 Colab。可觀察的證據：換運算資源時只改 Worker 的環境綁定，Project 與任務不用重建；人介入只剩啟動核准與最後比對。
