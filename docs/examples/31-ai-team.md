# 範例 31：養 AI 團隊（長期 Worker）

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 不想每開一個新專案就重新跟 agent 交代一次慣例。 chiayu 在 Personal 模式的 Team 底下養四個長期 Worker：「前端」「後端」「審查」「文件」，半年內陸續帶進 Kallopis、prototyper 與一個研究專題。重點是 Worker 一邊做一邊累積職責範圍內的經驗，經過 chiayu 審核的經驗才變成全隊共用；用不到的 Worker 退休但歷史留著。限制：只有 chiayu 一人指揮；審查 Worker 只能讀不能寫。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 前端：Claude Agent；後端：Codex CLI；審查：Codex CLI（唯讀）；文件：本地模型（Ollama） |
| 互動介面 | Project 頻道（@Worker 交代工作）、Worker 頁（職責、binding、個人記憶、歷史 Run）、記憶頁（accept、supersede、提出沉澱）、Team 首頁的沉澱審核佇列、Run transcript |
| 工作模式 | 上下文層：記憶池分三圈，Worker 個人記憶、Project 記憶、Team 記憶；指揮流程層：平常不裝，chiayu 直接 @；大功能才臨時改用 `builtin.trio`；迴圈層：`builtin.focus`，文件 Worker 用 Ollama 迴圈 |
| agent 編組 | 四個 Team Worker 範本，每個新 Project 各建一份 Project Worker（記錄來源範本版本）。 chiayu 是唯一指揮者，Worker 之間不互相指派 |
| 共享工作狀態 | 指派給 Worker 的 Task；頻道訊息；記憶（agent 寫入為 proposed，人 accept 或 supersede）；Worker 的歷史 Run |
| 範本 | 每個 Project 從 Team 的 Worker 範本與慣例開；Project 結束時，把通用經驗經去識別後沉澱回 Team，新版本供下一個 Project 繼承 |
| 執行環境與外部連接 | 本機 Host Runner；無 |

## 流程

1. chiayu 在 Team 建四個 Worker 範本，每個寫 name、responsibility（例如前端：「只用 Kallopis 元件與 theme token，不寫死顏色」）與 binding。
2. 開 prototyper 時，從範本建四個 Project Worker。之後 chiayu 改 prototyper 的前端 Worker 職責，Team 範本不受影響。
3. chiayu 在頻道 @前端：「做設定頁」。前端 Worker 閒著，馬上建 Run；接著 chiayu 又 @前端：「順便補空狀態」，這則訊息排進佇列，等上一個 Run 結束再處理。
4. Run 結束，前端 Worker 寫一則 summary 記憶「設定頁的表單錯誤訊息放在欄位下方」，狀態 proposed。 chiayu 在記憶頁 accept；後來改了做法，就 supersede 成新條目，舊條目不再出現在預設查詢。
5. 審查 Worker 收到 @ 後讀 diff 與任務卡，想直接改一個檔案時被擋下，因為它的設定只允許讀取；它把意見寫在 Task 討論串。
6. 三個月後，前端 Worker 在三個 Project 累積的「Kallopis 元件用法」被提出沉澱。去識別報告列出被移除的絕對路徑與 Project 名稱，chiayu 確認後 approve，Team 資產出新版本。
7. 新開的研究專題繼承新版本；prototyper 仍鎖在舊版，直到 chiayu 手動升級。
8. 研究專題不需要「文件」Worker，chiayu 讓它退休：不能再被指派，歷史 Run 與記憶仍可讀。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | Worker 的職責與累積的經驗就是工作模式的一部分，要能跨 Project 帶著走，又只在審核後才擴散 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 自己建、自己管四個 agent，各自的上下文只放自己的職責與記憶，不由 agent 自行委派 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 四個 Worker 綁三種 agent 來源，身分與記憶在 PactUI，不在任何一家 agent 裡（[D-0006](../decisions/0006-worker.md)） |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 把 Task 指派給某個對象 | 已有（M2 程式） | F-07 AC-1；`packages/protocol/src/entities.ts` 的 `Assignee`（`user` 或 `worker`） |
| Claude Agent、Codex CLI 兩種 agent 來源 | 已有（M2 程式） | F-18 AC-3 |
| Worker 的 name、responsibility、binding、退休 | 規劃於 M4 | F-10 AC-1、AC-5 |
| 從 Team 範本建 Project Worker，改動不影響範本 | 規劃於 M4 | F-10 AC-3 |
| @Worker 建 Run、忙碌時 FIFO 佇列 | 規劃於 M4 | F-08 AC-2、AC-3 |
| Worker 個人記憶、proposed 與 accept、supersede | 規劃於 M4 | F-10 AC-4、F-12 AC-2、AC-5 |
| Run 結束寫 summary 記憶 | 規劃於 M4 | F-15 AC-4；`builtin.focus` 目前尚未帶入記憶（`apps/server/src/harness/builtin.ts`） |
| 文件 Worker 用 Ollama 迴圈 | 規劃於 M5 | F-17 |
| 沉澱、去識別報告、Team 資產版本 | 規劃於 M6 | F-13 AC-1 至 AC-3 |
| 新 Project 繼承新版、舊 Project 鎖版本 | 規劃於 M6 | F-06 AC-1 至 AC-3 |
| 審查 Worker 只讀，寫檔被拒 | 規劃於 M7 | F-34 AC-4 |
| 把 Worker 編組連同介面與工作模式一起打包成範本 | 規劃書未排入 | 工作空間範本格式未定；F-06、F-13 只涵蓋一部分 |

## 生產力

- **實質生產力**：三個 Project 裡由 Worker 完成並合併的功能與文件。可觀察的證據：每個 Worker 的歷史 Run 數與完成的 Task 數、各 Project 的 done 卡數。
- **潛在生產力**：開新專案時慣例不用重講，Worker 一開始就帶著審核過的經驗；chiayu 只需要記得「找誰」，不需要記得「怎麼交代」。可觀察的證據：新 Project 第一週裡 chiayu 糾正慣例的次數、Team 資產被繼承的版本數、accepted 記憶被 Run 引用的次數。
