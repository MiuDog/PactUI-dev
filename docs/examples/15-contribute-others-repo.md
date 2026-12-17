# 範例 15：以協作者身分參與他人 repo

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 以協作者身分參與另一位開發者的網站專案，負責其中的搜尋頁與篩選功能。repo 屬於對方，有對方寫的貢獻規則與給 agent 的說明檔；chiayu 有寫入權限，但約定不直接推到主分支，每次 push 前要自己確認，合併由對方決定。【假設】對方不使用 PactUI；chiayu 這邊一人搭配兩個 agent，同時還有自己的其他 Project 在跑，兩邊的資料不能混。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 實作功能；Codex CLI 依對方的貢獻規則審查差異 |
| 互動介面 | Web 看板（只放 chiayu 負責的工作）、待決面板（每一次 push、每一則要發給對方的留言）、Run transcript；chiayu 也在自己的編輯器經 ACP 進入同一個 Project |
| 工作模式 | 上下文層：Project 記憶存對方 repo 的規則摘要（分支命名、commit 格式、不得改動的資料夾），只放在這個 Project，不往上沉澱；指揮流程層：`builtin.trio` 的 dev 與 reviewer 兩個角色；迴圈層：`builtin.focus` |
| agent 編組 | Worker「協作開發」（Claude Agent）、Worker「規則審查」（Codex CLI，職責：只比對對方的規則，不改程式）；兩者都由 chiayu 指揮 |
| 共享工作狀態 | Task 如「搜尋頁加上分類篩選」；驗收條件包含對方要求的項目（對方的 lint 與測試全過、不動 `config/` 資料夾）與 chiayu 自己的條件；Decision 為 push 許可（permission）、PR 說明定稿（approval）、對方留言的回覆草稿（approval） |
| 範本 | 不從 Team 範本開，Project 只裝這個 repo 需要的設定；結束後只把與對方無關的一般做法（例如「協作者 push 前必確認」）提出沉澱，對方的規則本身不沉澱 |
| 執行環境與外部連接 | 本機（Host Runner），workspace 指向對方 repo 的本機 clone，以 worktree 在功能分支上工作；無連接器，GitHub 上的留言與 PR 由 chiayu 自己送出 |

## 流程

1. chiayu 建立 Project，workspace 綁到對方 repo 的 clone；第一個 Run 讓協作開發 Worker 讀對方的貢獻規則與 agent 說明檔，摘要寫成 Project 記憶，chiayu 對照原文確認後 accept。
2. chiayu 依對方在 issue 上的描述開卡，把對方的要求原樣寫成驗收條件，自己的補充條件另外標註，避免和對方的要求混在一起。
3. dev 角色在功能分支實作；reviewer 角色逐條比對對方的規則，例如發現改動碰到對方標明不得修改的 `config/`，退回並說明。
4. 要 push 時，agent 的 `git push` 權限請求出現在待決面板，內容含目標遠端與分支。 chiayu 每次都選「允許一次」，不選「總是允許」，確認不是推到主分支才放行。
5. PR 說明與給對方的留言，agent 只寫草稿，以 approval Decision 交給 chiayu；chiayu 改過後自己在 GitHub 送出。
6. 對方在 review 中要求改動，chiayu 把要求貼回 Task 討論串，開子任務處理；對方更新主分支後，rebase 也走同樣的權限確認。
7. 合併由對方完成，chiayu 看到合併後才把卡移到 `done`。 chiayu 另一個自己的 Project 的 agent 查不到這個 Project 的任務與記憶。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 對方的規則只屬於這個 Project；能沉澱的只有與對方無關的協作做法 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 實作與規則審查分開，審查者只依對方的規則判斷 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 對方 repo 的 agent 說明檔和 PactUI 的記憶並存，agent 經 MCP 拿到兩邊的上下文 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| `git push` 等指令的權限請求逐次出現在待決面板 | 已有（M2 程式） | F-09 AC-1、`apps/server/src/harness/execution.ts` |
| 「總是允許」只在同一 Worker、同一 Project 生效 | 已有（M2 程式） | F-09 AC-4、`execution.ts` 寫入 `project.tool_allowed` |
| PR 說明、留言草稿以 approval Decision 交給人 | 已有（M2 程式） | F-09、`pactui_request_decision` |
| 對方要求寫成驗收條件、對方回饋貼到 Task 討論串 | 已有（M2 程式） | F-07、`pactui_post_message` |
| 不同 Project 的資料互不可見 | 已有（M2 程式） | F-05 AC-4、F-21 AC-4 |
| workspace 限在 clone 路徑內，外部路徑被拒 | 已有（M2 程式） | F-05 AC-1、F-22 AC-4 |
| 以 worktree 在功能分支上工作 | 部分已有（M2 程式） | F-05 AC-2；`packages/protocol/src/entities.ts` 的 `mode: worktree`、`apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree；規劃書把完整驗收排在 M3 |
| 在編輯器經 ACP 進入同一個 Project | 規劃於 M3 | F-20 |
| 對方規則摘要以 Project 記憶保存並經人 accept | 規劃於 M4 | F-12 AC-2 |
| dev 與 reviewer 兩個角色用不同 agent 來源 | 規劃於 M5 | F-16 AC-4 |
| 只把一般做法沉澱到 Team，去識別報告列出對方名稱 | 規劃於 M6 | F-13 AC-1 |
| `git push` 宣告為對外動作，預設必經人且 harness 不能放行 | 規劃於 M7.5 | F-43、[D-0019](../decisions/0019-external-effects.md) |
| 讀取 GitHub 上的 review 留言（連接器） | 規劃於 M7.5 | F-41 |

## 生產力

- **實質生產力**：合併進對方 repo 的搜尋與篩選功能。可觀察的證據：被對方合併的 PR、每次 push 的權限 Decision 紀錄、對方 review 退回的次數。
- **潛在生產力**：參與別人的 repo 時，對方的規則與自己的習慣分得清楚，push 與對外發言都有確認紀錄，降低誤推主分支或越界修改的風險；對方的規則不會混進自己其他專案。可觀察的證據：reviewer 角色因規則退回的項目、Team 資產中不含對方規則原文、跨 Project 查詢回空結果的事件紀錄。
