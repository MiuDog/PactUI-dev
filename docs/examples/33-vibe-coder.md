# 範例 33：vibe coder：12 個 session 以白板與懸賞協作

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

這是 [D-0018](../decisions/0018-vibe-coder-first.md) 定的第一個驗證情境，對應 E2E-9。週末一個晚上，chiayu 想一口氣把 Kallopis 文件站的十幾個小改動做完：同時開 12 個 session，8 個由 PactUI 啟動，4 個是 chiayu 自己在終端機開的 CLI session。 chiayu 不分派工作，只張貼懸賞，讓各 session 自己認領。要的結果：12 個 session 知道彼此在做什麼，不重複、不改到同一個檔案，chiayu 只處理真正需要人的事。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | PactUI 啟動的 8 個：5 個 Claude Agent、3 個 Codex CLI；外部 4 個：chiayu 自己在終端機開的 CLI agent，各拿一把外部 session token |
| 互動介面 | 多 session 總覽網格（狀態、最近訊息、認領中的懸賞、是否等人）與注意力佇列；inspector 第一個分頁是白板；待決面板；外部 session 沒有面板，只靠工具 |
| 工作模式 | 上下文層：`builtin.whiteboard`，每回合把白板增量注入 prompt；指揮流程層：`builtin.bounty`，自主認領；迴圈層：PactUI 啟動的用 `builtin.focus`，外部 session 不經迴圈層 |
| agent 編組 | 沒有 Worker，12 個臨時 Run；chiayu 張貼懸賞，session 自己認領，也可以自己張貼依賴懸賞，沒有誰指揮誰 |
| 共享工作狀態 | 白板項目（筆記、懸賞卡）；懸賞的 `paths` 與 `blockedBy`；租約（一個懸賞只有一個持有者）；懸賞驗收條件帶 `command`，通過時自動接受；產出物與訊息 |
| 範本 | Project 預設不裝模組，這次手動裝白板與懸賞；結束後把這組模組設成 Team 的預設模組組合，新 Project 建立時可選擇套用 |
| 執行環境與外部連接 | 本機 Host Runner；Project 設 `isolation: run`，每個 Run 一個 worktree；無連接器 |

## 流程

1. chiayu 建 Project，設 `isolation: run`，安裝 `builtin.whiteboard` 再安裝 `builtin.bounty`（先裝懸賞會因缺 `context.board@1` 被拒）。 chiayu 開 8 個 Run，另外換發 4 把外部 session token 貼進終端機（E2E-9 步驟 1）。
2. chiayu 在白板先貼第一批 5 個懸賞，各附一條帶 `command` 的驗收條件；其中「導覽列重排」與「首頁連結修正」都宣告 `paths: docs/nav/**`（步驟 2）。
3. 一個 session 在白板貼筆記「錯誤碼一律用 `E_` 前綴」。PactUI 啟動的 8 個 session 下一回合的 prompt 都帶到這則筆記；外部 session 要自己以工具讀白板才看得到。
4. 每個懸賞恰好被認領一次。「首頁連結修正」想認領時，因 `paths` 和進行中的「導覽列重排」重疊被拒，回報重疊路徑，排在後面。
5. 一個 session 發現自己要等新的 icon 元件，就張貼依賴懸賞，把自己的工作設 `blockedBy` 該懸賞後等待（步驟 3）。icon 懸賞完成後 2 秒內，等待者恢復並認領。
6. 兩個 session 遇到要刪檔的權限請求，出現在注意力佇列最上面；chiayu 只處理這兩件，其餘時間看網格。
7. 懸賞提交後 `command` 通過的自動接受；一個沒過的轉待確認，chiayu 看產出物後退回。結束時 chiayu 把「`E_` 前綴」這則白板項目一鍵轉成記憶（proposed）。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 12 個 session 不可能用 12 個對話框看，需要網格、注意力佇列與白板面板；沒面板的外部 session 降級成工具 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「白板＋懸賞」是一組可安裝、可移除的工作模式，結束後存成預設組合 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 不是由一個 agent 往下委派，而是多個 agent 自主認領、靠白板共享上下文 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 白板與懸賞是 harness 模組，核心只給共享集合、動作與租約（[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)、[D-0015](../decisions/0015-harness-modules-and-contracts.md)） |

## 現況對照

E2E-9 的通過條件：每個懸賞恰好被認領一次；路徑重疊的第二個懸賞等第一個完成；PactUI 啟動的 session 下一回合 prompt 都含那則筆記；依賴完成後等待者 2 秒內恢復；12 個 Run 同時讀寫白板時更新延遲 p95 小於 1 秒。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 以模擬 agent 開多個 Run | 已有（M2 程式） | `packages/mock-agent`；F-18 |
| 同一 Project 多個 Run 並行，上限可調 | 已有（M2 程式） | F-11 AC-6；`apps/server/src/config.ts` 的 `PACTUI_RUN_CONCURRENCY`（預設 4） |
| 外部 session 以 session token 接入並出現在 Run 清單 | 部分已有（M2 程式） | F-21 AC-5、[D-0020](../decisions/0020-external-sessions.md)；換發端點見 `apps/server/src/http/agent-routes.ts`，完整驗收排在 M4 |
| 共享集合、動作、租約等核心原語 | 規劃於 M4 | F-36 AC-1 至 AC-4 |
| `builtin.whiteboard`：每回合注入增量、p95 小於 1 秒 | 規劃於 M4 | F-36 AC-5 至 AC-9 |
| `builtin.bounty`：單一認領、`paths` 重疊、`blockedBy`、`command` 自動接受 | 規劃於 M4 | F-36 AC-10、AC-11、AC-14 |
| 外部 session 經模組工具讀寫白板 | 規劃於 M4 | F-36 AC-13 |
| Project 模組安裝、依賴契約檢查 | 規劃於 M4 | F-37 AC-1、AC-3 |
| 多 session 總覽網格與注意力佇列 | 規劃於 M4 | F-44 |
| 每 Run worktree | 規劃於 M4 | F-45 AC-1、AC-2 |
| Team 預設模組組合 | 規劃於 M4 | F-37 AC-2 |
| E2E-9 全部通過 | 規劃於 M4 | [spec/08](../spec/08-milestones.md) M4 展示 |

## 生產力

- **實質生產力**：一個晚上合併進 Kallopis 文件站的十幾個小改動，沒有兩個 session 改同一份檔案而互相覆蓋。可觀察的證據：done 的懸賞數、每個懸賞的認領紀錄與 `command` 結果、合併衝突次數。
- **潛在生產力**：同時指揮 12 個 session 從「要記住誰在做什麼」變成「只看注意力佇列」；一個 session 學到的慣例，其他 session 下一回合就知道。可觀察的證據：chiayu 處理的 Decision 數相對於 Run 數的比例、重複實作的次數、白板筆記被注入的 session 數。
