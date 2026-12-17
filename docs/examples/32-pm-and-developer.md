# 範例 32：PM 與開發者共用同一張卡

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

這是 [構想 04](../concept/04-personas.md) 的情境 1 與 2，也是 E2E-2 驗收的情境。 chiayu 一人戴兩頂帽子：白天在 Web 看板當 PM，替 prototyper 開「需求收斂表單」這個目標，交給三角色 harness 去拆、去做、去審；晚上回到 Zed 當開發者，接手其中一張 agent 卡住的子任務。兩邊看的是同一張卡、同一份狀態。限制：Personal 模式；一張子任務同時只有一個人或一個 agent 在動；權限請求一律由人回答。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | `builtin.trio` 三個角色：pm＝Claude Agent、dev＝Claude Agent、reviewer＝Codex CLI；Zed 裡 chiayu 用的是 Claude Agent |
| 互動介面 | PM 端：Web 看板、任務詳情與討論串、待決面板；開發者端：Zed 經 ACP（`pactui acp`）；兩端都能打開 Run transcript |
| 工作模式 | 上下文層：記憶池（專案慣例，例如「表單元件從 Kallopis 取」）；指揮流程層：`builtin.trio`（由上而下指派）；迴圈層：Web 端由 trio 驅動，Zed 端用 `builtin.focus` |
| agent 編組 | 沒有長期 Worker，三個角色各是一個臨時 session；pm 指派給 dev，dev 交給 reviewer；chiayu 接手的子任務改由 chiayu 自己在 Zed 指揮 |
| 共享工作狀態 | 父 Task 與 pm 拆出的子任務（各附驗收條件）；dev 的 permission Decision；reviewer 的審查結果寫在 Task 討論串；事件的 actor 分 user、worker、agent |
| 範本 | 從 Team 的「三角色」harness 範本開 Project；結束後不另外沉澱 |
| 執行環境與外部連接 | 本機 Host Runner；Project worktree；無 |

## 流程

1. 早上 chiayu 在看板建 Task「需求收斂表單」，寫兩條驗收條件，選 `builtin.trio` 執行（E2E-2 步驟 1）。
2. pm 角色拆出三個子任務：表單欄位、驗證規則、送出後的摘要頁，每個都附驗收條件；看板的父卡顯示 0／3。
3. dev 做「驗證規則」時要跑 `npm install`，權限請求變成 permission Decision。 chiayu 在待決面板按允許，Run 在 2 秒內繼續（步驟 2）。
4. reviewer 審「表單欄位」，退回一次，理由寫進 Task 討論串；dev 修正後 reviewer 放行，子任務轉 done。
5. 「送出後的摘要頁」dev 寫了兩輪還是不對，chiayu 決定晚上自己來。
6. 晚上 chiayu 在 Zed 以 `pactui acp` 打開同一個 Project，選 `builtin.focus`，接手這個子任務繼續對話。對話開頭帶進的專案慣例來自共享記憶（步驟 3）。
7. chiayu 在 Zed 裡完成後標記驗收條件、把子任務轉 done。開著的 Web 看板在 1 秒內變成 3／3，事件上的 actor 是 user，不是 agent（步驟 4）。
8. 隔天早上 chiayu 回到看板，只看標成「待決」的卡，確認父 Task 的兩條驗收條件後結案。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 同一份狀態有兩種介面：管理用的看板與待決面板、高度集中的編輯器對話 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | pm、dev、reviewer 三個角色分別設定 agent 來源，人可以隨時插手接走其中一段 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 編輯器只講 ACP，PactUI 同時是 Zed 眼中的 agent 與 Claude Agent 眼中的 client |

## 現況對照

E2E-2 的通過條件：PM 看板在 1 秒內反映 Zed 中的變更；reviewer 的審查結果出現在 Task 討論串；所有事件的 actor 正確。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 看板建 Task、子任務與完成數 | 已有（M2 程式） | F-07 AC-3 |
| 權限請求變成 Decision，在待決面板回答後 Run 繼續 | 已有（M2 程式） | F-09 AC-1、AC-2；F-19 AC-4 |
| 另一端的變更即時出現在看板 | 已有（M2 程式） | F-02；`apps/web` 看板訂閱事件 |
| 事件帶 actor | 部分已有（M2 程式） | F-01；worker actor 要等 F-10（M4） |
| Zed 以 `pactui acp` 打開 Project、對話同步到 Web UI | 規劃於 M3 | F-20 AC-1、AC-3 |
| 同一個 Decision 同時出現在 Zed 與 Web UI，先答先贏 | 規劃於 M3 | F-09 AC-3（編輯器端靠 F-20） |
| Project worktree | 部分已有（M2 程式） | F-05 AC-2；`packages/protocol/src/entities.ts` 的 `mode: worktree`、`apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree；規劃書把完整驗收排在 M3 |
| 對話帶進共享記憶裡的專案慣例 | 規劃於 M4 | F-12 |
| `builtin.trio` 三角色、各自 agent 來源 | 規劃於 M5 | F-16 AC-1、AC-2、AC-4 |
| 從 Team 範本繼承三角色 harness | 規劃於 M6 | F-06 |
| E2E-2 全部通過 | 規劃於 M6 | [spec/08](../spec/08-milestones.md) M6 展示 E2E-1 至 E2E-6 |
| PM 與開發者是兩個不同的人，搶同一個 Run 時有租約 | 規劃於 M7 | F-31 AC-2、F-33 AC-1 |

## 生產力

- **實質生產力**：prototyper 的「需求收斂表單」完成並合併，其中三分之二由 agent 做完、三分之一由 chiayu 在編輯器接手。可觀察的證據：父 Task 的 3／3 完成數、每個子任務的 transcript 與 reviewer 意見、actor 為 user 與 agent 的事件比例。
- **潛在生產力**：切換角色時不用複製貼上進度，也不用在兩個工具之間對帳；agent 卡住的那一段可以無縫接走。可觀察的證據：從決定接手到在 Zed 開始對話的時間、PM 端與編輯器端狀態不一致的次數（應為零）。
