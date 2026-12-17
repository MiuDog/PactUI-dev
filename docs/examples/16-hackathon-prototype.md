# 範例 16：黑客松與快速原型

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 參加一場 36 小時的校園黑客松，題目當場公布，隊上另有兩位同學負責使用者訪談、畫面與簡報，他們不用 PactUI。【假設】 chiayu 一人負責程式，同時開 6 個 agent session 平行趕工，其中 2 個是 chiayu 在終端機直接開的 Claude Code，以外部 session 身分接進來。驗收只有一條主線：評審當場能從頭操作一次 demo 流程不出錯；第 30 小時程式凍結，之後只修 demo 路徑上的錯。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 與 Codex CLI 各開數個 session；外部的 Claude Code 終端機 session 以 session token 接入 |
| 互動介面 | 多 session 總覽（6 個 Run 的狀態與誰在等人）、白板、待決面板；chiayu 離開座位去和隊友對畫面時，用手機 PWA 處理權限與取捨 |
| 工作模式 | 上下文層：`builtin.whiteboard`（張貼「API 回應一律包成 `{data, error}`」「demo 帳號與假資料」）；指揮流程層：`builtin.bounty`（chiayu 把功能拆成懸賞，session 自己認領）；迴圈層：`builtin.focus` |
| agent 編組 | 不設長期 Worker，全部是臨時 Run；chiayu 是唯一的指揮者，隊友的需求由 chiayu 轉成懸賞 |
| 共享工作狀態 | 懸賞如「登入與 demo 帳號」「地圖頁」「結果分享卡」，每個宣告 `paths`；懸賞間以依賴串起（分享卡依賴結果頁）；驗收條件只寫 demo 路徑上會被看到的行為，部分帶可執行的指令；Decision 多為權限與「砍不砍這個功能」 |
| 範本 | 從 vibe coder 範本開（每個 Run 一個 worktree、已裝白板與懸賞）；賽後把「36 小時黑客松」的懸賞拆法與凍結規則沉澱成 Team 資產 |
| 執行環境與外部連接 | 本機（Host Runner），`isolation: run`；demo 部署由 chiayu 自己按 |

## 流程

1. 題目公布後一小時，隊友完成訪談，chiayu 把需求拆成 9 個懸賞貼到白板，每個寫明 `paths` 與 demo 時會被看到的驗收條件。
2. 4 個經 PactUI 啟動的 session 與 2 個外部 session 各自認領；兩個懸賞都想改 `src/api/` 時，後認領的被拒並看到重疊路徑，轉去認領別的。
3. 一個 session 定下回應格式後張貼到白板，其他經 PactUI 啟動的 session 下一回合就帶著這則筆記；外部 session 由 chiayu 提醒它自己讀白板。
4. 總覽的注意力佇列把「等人決定」排在最前面。 chiayu 和隊友討論畫面時，在手機上允許安裝套件、否決一個 session 想引入的大型函式庫。
5. 第 20 小時進度落後，agent 發 choice Decision「分享卡：照做、改成純文字、砍掉」，chiayu 選砍掉；依賴它的懸賞一起關閉。
6. 帶 `command` 的驗收條件（例如 demo 腳本跑完無錯）通過時懸賞自動接受；其餘由 chiayu 在總覽上看一眼就確認。
7. 第 30 小時凍結：chiayu 把白板置頂一則「只修 demo 路徑」，之後只開修錯的懸賞；最後兩小時三人一起照 demo 腳本排練。
8. 賽後，大部分程式不再維護；chiayu 只把懸賞拆法、凍結規則與「demo 路徑驗收」的寫法沉澱到 Team，下次比賽從這份資產開。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 6 個 session 的狀態要一眼看完，對話視窗一個一個切換跟不上 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 黑客松的拆法與凍結規則在比賽間重複使用 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 多個 session 以懸賞自行認領，人只排優先順序與做取捨；與 [範例 33](33-vibe-coder.md) 相比，這裡時間更短、session 更少，且有凍結點 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 同一 Project 同時多個 Run，超過上限排隊 | 已有（M2 程式） | F-11 AC-6 |
| 權限與取捨的 Decision | 已有（M2 程式） | F-09、`pactui_request_decision` |
| Claude Agent 與 Codex CLI 並用 | 已有（M2 程式） | F-18 |
| 白板與每回合注入 | 規劃於 M4 | F-36 AC-5 至 AC-7 |
| 懸賞、路徑重疊拒絕認領、依賴懸賞 | 規劃於 M4 | F-36 AC-10、AC-14 |
| 驗收條件帶 `command` 通過時自動接受 | 規劃於 M4 | F-36 AC-11 |
| 每 Run 一個 worktree | 規劃於 M4 | F-45、D-0021 |
| 多 session 總覽與注意力佇列 | 規劃於 M4 | F-44 |
| 外部 Claude Code session 以 session token 接入 | 部分已有（M2 程式） | F-21 AC-5、[D-0020](../decisions/0020-external-sessions.md)；換發端點在 `apps/server/src/http/agent-routes.ts`，完整驗收排在 M4 |
| 外部 session 也能讀寫白板 | 規劃於 M4 | F-36 AC-13 |
| 外部 session 自動注入上下文或被喚醒 | 規劃書未排入 | [D-0020](../decisions/0020-external-sessions.md) 明定不保證 |
| 手機 PWA 處理 Decision | 規劃於 M6 | F-29 |
| 從 vibe coder 範本建立 Project | 規劃於 M4 | [D-0018](../decisions/0018-vibe-coder-first.md)、D-0021 |
| 黑客松做法沉澱到 Team | 規劃於 M6 | F-13 |
| 隊友以自己的帳號加入同一 Project | 規劃於 M7 | F-31（Team）、F-32 |

## 生產力

- **實質生產力**：一個能在評審面前完整操作一次的 demo，以及隊伍的簡報。可觀察的證據：demo 腳本的最後一次執行結果、懸賞的完成與關閉紀錄、凍結後只出現修錯懸賞。
- **潛在生產力**：一個人同時帶多個 session 時，衝突與等待被路徑宣告、依賴與注意力佇列處理，不必自己記誰在改哪裡；比賽經驗變成下一場可以繼承的資產。可觀察的證據：被拒的重疊認領次數、Decision 從建立到回答的時間、下一場比賽 Project 繼承的 Team 資產版本。
