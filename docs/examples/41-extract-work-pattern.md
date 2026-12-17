# 範例 41：把工作模式抽出成範本並沉澱到 Team

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 在 Kallopis 上反覆做「新增一個元件」這件事：先寫 meta、再實作、跑 token 檢查與視覺比對、最後更新 catalog。做了五六次後，步驟、要開的 Decision、每一步交給哪個 agent 都差不多，但每次都要重新交代。chiayu 想把這套做法從實際做過的任務裡抽出來，變成一個範本，下次在 prototyper 或其他前端專案「新增元件」時直接套用。這對應 [問題二](../concept/problem-2-work-patterns.md) 的兩個子問題：抽出來的東西是什麼量級，以及怎麼抽。【假設】一個人，抽出的範本只在自己的 Team 內使用。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 實作元件；Codex CLI 審查；另一個 Claude Agent 的 Run 負責「回顧」：讀已完成任務的事件與 transcript，草擬工作模式 |
| 互動介面 | Web 看板與任務詳情看過去五張「新增元件」卡；Run transcript 看每次實際做了哪些步驟；待決面板確認抽出的內容 |
| 工作模式 | 抽出前：`builtin.focus` 加人手動串接。抽出後：一個自訂的指揮流程層模組「新增元件流程」（固定步驟、每步的負責 Worker、要開的 Decision），加一個上下文層模組帶入元件規範【假設】 |
| agent 編組 | Worker「元件實作」「元件審查」；回顧用臨時 Run，不設長期 Worker |
| 共享工作狀態 | 五張已完成的任務、它們的驗收條件與 Decision 紀錄；回顧 Run 產生的候選記憶（`proposed`）；抽出的範本草稿 |
| 範本 | 抽出結果分三份：Team 資產的 harness 範本（流程模組＋上下文模組的組合）、Worker 範本（兩個 Worker 的職責與記憶）、慣例記憶（例如「元件一律先寫 meta」）。新 Project 建立時繼承這三份的指定版本 |
| 執行環境與外部連接 | 本機 Host Runner；無連接器 |

## 流程

1. chiayu 在 Kallopis Project 篩出五張已完成的「新增元件」任務，開一個回顧 Run，要它比較五次的 transcript 與事件，列出共同步驟、差異與每一步的負責者。
2. 回顧 Run 把結果寫成一張「工作模式草稿」任務，並把穩定的慣例寫成 `proposed` 記憶（例如「token 檢查失敗時不准改 token，只能改元件」）。
3. 差異處（例如視覺比對要不要每次跑三種 theme）各開一個 choice Decision，由 chiayu 決定哪些進範本、哪些留給個別專案設定。
4. chiayu 依確認後的草稿，把步驟寫成指揮流程層模組，宣告它 `requires` 上下文層的元件規範契約；兩個模組以新版本號上傳。
5. 在 Kallopis 下一張「新增元件」卡上試跑新模組；跑完比對：步驟有沒有少、Decision 是否在預期的地方出現、驗收條件是否全數有證據。
6. 試跑通過後，chiayu 對三份內容分別提出沉澱。去識別報告列出被移除的絕對路徑與 Project 名稱；確認報告後核准，成為 Team 資產 v1。
7. 新建 prototyper 的前端 Project 時選擇繼承這三份 v1；prototyper 自己的設計規範用 Project 覆寫，不影響 Team 資產。
8. 之後 Kallopis 端修改流程（例如加一道無障礙檢查），以新版本再提出沉澱成 v2；prototyper 仍鎖在 v1，直到 chiayu 手動升級。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 工具量級：抽出的不是單一 skill，而是「流程模組＋上下文模組＋Worker 範本＋慣例記憶」一組。工作模式抽出：由回顧 Run 從事件與 transcript 草擬，人用 Decision 決定差異處 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 範本裡寫明每一步交給哪個 Worker，而不是交給 agent 自行委派 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 流程寫成自訂 harness 模組，經 harness 規格掛上，不改 PactUI 核心 |

模組分層與契約見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)；繼承與沉澱的規則見 [構想 03](../concept/03-scope-model.md)。被抽出的流程本身見 [範例 03](03-design-system.md)，把整套流程化開發當範本的情境見 [範例 29](29-stable-dev-process.md)。

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 篩出已完成任務、讀事件與 transcript | 已有（M2 程式） | F-01、F-07、F-11 |
| 以 choice Decision 確認差異處 | 已有（M2 程式） | F-09 |
| 回顧 Run 寫 `proposed` 記憶 | 規劃於 M4 | F-12 |
| Worker 與 Worker 範本 | 規劃於 M4 | F-10 |
| 自訂模組上傳、版本不可變 | 部分已有（M2 程式） | F-14；`apps/server/src/harness/builtin.ts` 目前只註冊內建 harness |
| 模組依 `requires` 安裝到 Project | 規劃於 M4 | F-37 AC-3 |
| 沉澱與去識別報告、人工審核 | 規劃於 M6 | F-13 AC-1 至 AC-5 |
| 繼承指定版本、手動升級、Project 覆寫 | 規劃於 M6 | F-06 AC-1 至 AC-4 |
| 從任務紀錄自動抽出工作模式 | 規劃書未排入 | 問題二的解法還沒定 |
| 把模組、Worker 範本與記憶包成一個範本單位 | 規劃書未排入 | F-06、F-13 只處理個別 Team 資產；沒有「工作空間範本」格式 |

## 生產力

- **實質生產力**：第二個專案的「新增元件」任務，從第一張卡就照同一套流程完成。可觀察的證據：prototyper 第一張元件卡從建立到 done 的時間、人介入次數，和 Kallopis 前五張相比。
- **潛在生產力**：做過一次的做法不必再重新交代，自己的工作習慣變成可以帶走的資產。可觀察的證據：新專案開工前要寫的說明文字量；Team 資產被幾個 Project 繼承；範本升版時有多少 Project 跟著升級。
