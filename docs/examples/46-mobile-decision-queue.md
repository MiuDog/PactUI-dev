# 範例 46：用手機處理決定佇列

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 白天在學校上課，家裡桌機上的 PactUI 同時跑三個 Project：個人 Web 應用的功能開發、研究專題的資料清理、筆記庫整理。agent 不需要人一直盯，但會不定時卡在需要人決定的地方：要不要允許安裝套件、兩種做法選哪個、審查被退回三次要不要介入、預算用到八成要不要繼續。 chiayu 只在下課的幾分鐘用手機看一次，每件事要能在兩次點擊內回答。限制：桌機不對外開放，手機要經 VPN 連回；寄信、發文這類對外動作一律要人核准。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 三個 Project 各自的 agent：Claude Agent（實作）、Codex CLI（審查）、Ollama（資料清理）【假設】 |
| 互動介面 | 手機 PWA 的待決面板（主介面）；Web Push 通知；精簡的 Run transcript（唯讀）看前因後果；回到桌機時用 Web 待決頁與多 session 總覽 |
| 工作模式 | 指揮流程層：Web 應用 Project 用 `builtin.trio`（審查退回三次轉成 Decision）；其他 Project 用 `builtin.focus`；迴圈層依 agent 來源；不另裝上下文層 |
| agent 編組 | 三個 Project 共 4 到 5 個 Run 同時在跑；沒有人指揮時，它們只透過 Decision 等人 |
| 共享工作狀態 | Decision 是主角：permission（裝套件、執行指令）、choice（做法 A 或 B）、approval（審查退回後要不要接受）、input（補一個欄位名稱）；每個 Decision 連到它擋住的 Task 與 Run |
| 範本 | 無；通知等級與勿擾時段是使用者層設定，跨 Project 共用 |
| 執行環境與外部連接 | 桌機 Host Runner 的 local 環境；手機經 VPN 以 HTTPS 連回【假設】；通知路由的推播通道 |

## 流程

1. 上午，Web 應用 Project 的 dev 角色要執行 `npm install`，產生 permission Decision，Run 轉 `waiting_decision`；同時研究專題的 agent 用 choice Decision 問「缺值要補平均還是刪列」。
2. 兩件事分別以「重要」與「一般」等級推播；勿擾時段（上課中）內，「重要」延到下課才送，「緊急」照送。
3. 下課時 chiayu 點通知，直接開到該 Decision；畫面上有問題、選項、連到的 Task 與最近幾則 transcript。允許 `npm install` 時選「總是允許」，同一 Worker 在同一 Project 下次不再問。
4. 回答後 2 秒內 Run 繼續；任務卡的 `blockedBy` 解除，回到 `in_progress`。
5. 中午，Web 應用的 reviewer 第三次退回同一個子任務，系統建立 approval Decision 交給人。 chiayu 在手機上看審查意見，選「接受目前版本，另開修正卡」。
6. 筆記庫 Project 的 agent 想把整理結果寄給自己信箱，屬於對外動作，預設必經人核准（[D-0019](../decisions/0019-external-effects.md)）；chiayu 看過收件人與內容後核准。
7. 傍晚預算用到 80% 時收到通知，到 100% 時新的 Run 暫停並建立 Decision；chiayu 在手機上決定今天先停。
8. 回到家，桌機的待決頁與手機是同一份清單；已在手機回答的 Decision 在桌機顯示已解決，不能重複回答。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題一 互動介面](../concept/problem-1-interaction.md) | 人參與的單位是一張 Decision 卡，不是回到對話裡重讀上下文 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 多個 agent 同時跑，人只處理它們丟出來的決定 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| permission、choice、approval、input 四種 Decision | 已有（M2 程式） | F-09 |
| 權限請求轉 Decision，Run 轉 `waiting_decision` | 已有（M2 程式） | F-09 AC-1；F-19 AC-4 |
| 「總是允許」後同一 Worker 同一 Project 不再問 | 已有（M2 程式） | F-09 AC-4；`apps/server/src/harness/execution.ts` 寫入 `project.tool_allowed` |
| `blockedBy` 的 Decision 解決後 Task 自動恢復 | 部分已有（M2 程式） | F-07 AC-5；欄位型別在 `packages/protocol/src/entities.ts`，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列，程式中沒有自動恢復的處理 |
| 多個客戶端先答先生效，另一端收到已解決 | 已有（M2 程式） | F-09 AC-3；`apps/server/src/core/agent-services.ts` |
| Web 待決頁 | 已有（M2 程式） | `apps/web/src/features/decisions` |
| 審查退回三次轉成 Decision | 規劃於 M5 | F-16 AC-3 |
| 多 session 總覽與注意力佇列 | 規劃於 M4 | F-44 |
| 360 px 手機版、PWA、Web Push、兩次點擊內回答 | 規劃於 M6 | F-29 AC-1 至 AC-4 |
| 手機經 HTTPS 連回時 PWA 正常 | 規劃於 M6 | F-29 AC-5；F-30 |
| 通知等級、勿擾時段、彙整 | 規劃於 M7.5 | F-40 |
| 預算 80% 通知、100% 暫停並建立 Decision | 規劃於 M7.5 | F-42 AC-2 |
| 對外動作預設必經人、harness 不能放行 | 規劃於 M7.5 | F-43；D-0019 |

## 生產力

- **實質生產力**：三個 Project 的工作在人不在桌前時仍持續推進，例如當天合併的 Web 應用功能、清理完成的資料集。可觀察的證據：每個 Decision 從建立到回答的時間、Run 處於 `waiting_decision` 的總時數、當天轉 `done` 的 Task 數。
- **潛在生產力**：不用守在電腦前「看有沒有新東西」，零碎時間就能處理決定；判斷所需的前因後果和決定放在同一張卡上。可觀察的證據：每次回答所需的點擊數、從通知到回答的時間、回答後被推翻或重做的 Decision 比例。
