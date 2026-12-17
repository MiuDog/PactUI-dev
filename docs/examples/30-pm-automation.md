# 範例 30：專案管理自動化

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 同時推三個自己的 Project：Kallopis、prototyper、一個研究專題。每個 Project 都有開發 Worker 在跑，但 chiayu 沒有固定時間逐一翻看板，常常一張卡卡在 in_review 好幾天、一個 Decision 沒人回答，整條線就停了。 chiayu 要一個只管工作狀態、不碰程式碼的 PM Worker：每天盤點、把會議想法拆成卡、週五交摘要。限制：只有 chiayu 一人；PM Worker 不能改 repo，也不能替 chiayu 回答 Decision。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 綁在 PM Worker 上，負責拆卡與寫摘要；每天的盤點只讀任務狀態，綁本地模型（Ollama）【假設】 |
| 互動介面 | Project 頻道（@PM 交代事情）、Web 看板與任務詳情、待決面板、手機 PWA（看摘要、回答 Decision） |
| 工作模式 | 上下文層：記憶池（每個 Project 的里程碑、卡片慣例、 chiayu 的盤點偏好）；指揮流程層：自訂的「盤點」流程模組【假設】，只呼叫任務與 Decision 的工具；迴圈層：`builtin.focus` |
| agent 編組 | 每個 Project 一個「PM」Worker，從同一個 Team Worker 範本建立；職責寫明「只讀寫工作狀態，不指揮開發 Worker、不回答 Decision」。開發 Worker 照舊由 chiayu 指揮 |
| 共享工作狀態 | Task 狀態、子任務完成數、`blockedBy`、驗收條件達成情況；PM 建的 choice Decision；Task 討論串的提醒訊息；週摘要產出物；PM 自己的觀察記憶 |
| 範本 | 三個 Project 都從 Team 的「PM Worker＋盤點模組」範本開；各 Project 的 PM 記憶互相隔離，只有盤點規則放在 Team 資產 |
| 執行環境與外部連接 | 本機 Host Runner；每天 09:00 與週五 17:00 兩個排程觸發器；無連接器 |

## 流程

1. 週一 chiayu 在 prototyper 的頻道 @PM：「把今天會議的三個想法拆成卡」。PM 以 `pactui_create_task` 建三張卡，各附兩到三條驗收條件，`labels` 標「想法」，等 chiayu 在看板上排序。
2. 每天 09:00 排程觸發器在三個 Project 各建一個 Run（`origin: trigger`）。PM 以 `pactui_list_tasks` 依狀態列出 blocked 與 in_review 的卡，比對最後更新時間。
3. 有一張卡的 `blockedBy` 指向一個三天沒回答的 Decision。PM 在該 Task 討論串留言提醒，並把這個 Decision 列進當天摘要的最上面；Decision 回答後，Task 自動回到 in_progress。
4. 另一張卡停在 in_review，驗收條件還有一條沒標記達成。PM 建 choice Decision：「退回開發 Worker」或「附理由結案」，由 chiayu 選。
5. 週五 17:00 PM 產出三個 Project 各一份摘要：完成數與總數、阻塞清單、待決清單、本週新卡。摘要以 digest 等級通知送到手機。
6. chiayu 在手機 PWA 看完摘要，順手回答兩個 Decision；看板在電腦上同步更新。
7. PM 把「研究專題的卡常卡在 in_review」寫成 proposed 記憶；chiayu accept 後，下週盤點把 in_review 超過兩天列為提醒條件。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 人只看摘要與待決面板，不必進對話裡問進度；手機也能處理 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「每天盤點、週五摘要」是一套可重複的專案管理模式，要以範本帶到三個 Project |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | PM Worker 與開發 Worker 分開，PM 的上下文只放工作狀態，不放程式碼 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| agent 建卡、附驗收條件、依狀態列出任務 | 已有（M2 程式） | F-07；`pactui_create_task`、`pactui_list_tasks` |
| 父任務投影含子任務完成數與總數 | 已有（M2 程式） | F-07 AC-3 |
| `blockedBy` 的 Decision 解決後 Task 自動回到 in_progress | 部分已有（M2 程式） | F-07 AC-5；欄位型別在 `packages/protocol/src/entities.ts`，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列，程式中沒有自動恢復的處理 |
| agent 建 choice Decision、在 Task 討論串留言 | 已有（M2 程式） | `pactui_request_decision`、`pactui_post_message` |
| Decision 逾時轉 expired | 部分已有（M2 程式） | F-09 AC-5；`expiresAt` 欄位已在協定，建立時一律為空 |
| @PM Worker 建 Run、忙碌時排佇列 | 規劃於 M4 | F-08 AC-2、AC-3 |
| PM Worker 的職責、個人記憶，從 Team 範本建立 | 規劃於 M4 | F-10 AC-3、F-12 |
| 盤點模組本身 | 部分已有（M2 程式） | F-14 註冊框架已有，目前只登記內建 harness |
| 盤點 Run 綁本地模型 | 規劃於 M5 | F-17；協定已有 ollama 來源型別 |
| 週摘要存成產出物 | 規劃於 M4 | `pactui_attach_artifact`；`packages/protocol/src/mcp.ts` 註明產出物工具隨 M4 |
| 範本繼承到三個 Project | 規劃於 M6 | F-06 |
| 手機 PWA 回答 Decision | 規劃於 M6 | F-29 |
| 排程觸發器建立 Run | 規劃於 M7.5 | F-38 AC-1 |
| digest 等級通知與彙整 | 規劃於 M7.5 | F-40 AC-1、AC-3 |

## 生產力

- **實質生產力**：三個 Project 的卡不再因為沒人看而停住，按時推進到 done。可觀察的證據：blocked 與 in_review 的平均停留時間、每週 done 的卡數、Decision 從建立到回答的時間。
- **潛在生產力**：chiayu 不必記住「哪個 Project 卡在哪裡」，會議後的想法也不會因為來不及整理而消失。可觀察的證據：從想法到成卡的時間、 chiayu 每週主動打開看板的次數變化、摘要裡被 chiayu 直接回答的 Decision 比例。
