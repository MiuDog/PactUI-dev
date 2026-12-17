# 範例 29：流程化開發：AI 穩定開發流程八道關卡

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 在 Kallopis 上照自己筆記庫裡的「AI 穩定開發流程」開發：可選的前置價值驗證，加上 G0 到 G7 八道關卡。一個人配兩種 agent，人只守三道關（G1 定條件、G6 抽查合併、定期的架構方向）。不開 PR、直接推 main；資料遷移（T3）與 AI 功能（T4）先推暫存分支，雲端檢查綠燈才快轉。終態只有「通過（附證據）」或「明確停下（附嘗試與錯誤）」。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 負責 G0 起草任務卡與 G3 實作；Codex CLI 負責 G2 寫檢查與 G5 獨立審查。G4 跑 repo 的檢查入口（`check full`），不交給 agent 判斷 |
| 互動介面 | Web 看板（欄位對照關卡，「明確停下」落在 blocked 欄）、任務詳情（驗收條件逐條）、待決面板（人的三道關）、Run transcript（每輪檢查指令與輸出、diff）、編輯器經 ACP（本機預覽抽查） |
| 工作模式 | 上下文層：記憶池放專案慣例、評分準則與校準樣本；指揮流程層：自訂的關卡流程模組【假設】，依 Task 的類型標籤決定走哪些關卡；迴圈層：`builtin.focus` |
| agent 編組 | 四個 Worker：「起草者」（G0）、「檢查撰寫者」（G2）、「實作者」（G3）、「審查者」（G5，只拿任務卡與 diff，不看實作過程）。關卡流程模組依序指派，不讓同一個 Worker 寫條件又實作 |
| 共享工作狀態 | 任務卡＝Task（`labels` 標 T1 到 T8）；驗收條件＝Task 的驗收條件，每條標一、二、三級或人工；人的關卡＝approval、choice、input 三種 Decision；檢查報告與截圖＝產出物；G7 紀錄＝summary 記憶 |
| 範本 | 從 Team 的「穩定開發流程」範本開 Project（繼承關卡模組、四個 Worker 範本、各類型的檢查規則）；每週回顧後把新的檢查規則沉澱回 Team |
| 執行環境與外部連接 | 本機 Host Runner；G3 每個 Run 一個 worktree；暫存分支與雲端檢查在 git 與 CI，PactUI 只記錄結果。無連接器 |

### 八道關卡對應到 PactUI

| 關卡 | 在 PactUI 裡變成什麼 | 誰 |
| :--- | :--- | :--- |
| 前置階段（可選） | 一張「價值驗證」Task，結論以 choice Decision 交人選「做、不做、先改方向」 | 人決定 |
| G0 分類與任務卡 | 起草者以 `pactui_create_task` 建 Task，標類型，描述寫前提、不做的事、允許改動的範圍 | agent 起草 |
| G1 定義驗收條件 | 條件寫在 Task 上；approval Decision 請人確認條件夠不夠、有沒有漏掉的狀態 | 人 |
| G2 條件寫成檢查並凍結 | 檢查撰寫者寫會失敗的檢查，transcript 留紅燈輸出；agent 經 MCP 只能標記條件達成，改不了條件文字 | 另一個 agent 起草、人確認 |
| G3 實作 | 實作者在獨立 worktree 跑 Run；同一錯誤兩輪不收斂就取消 Run、開新 Run；再失敗就明確停下 | agent |
| G4 確定性驗證 | 跑檢查入口，報告附為產出物，逐條標記驗收條件達成 | 機器 |
| G5 判斷型條件與獨立審查 | 審查者對照任務卡回答「有沒有做到、有沒有多做」，有阻擋問題就把 Task 從 in_review 退回 in_progress | 另一個 agent |
| G6 抽查與合併 | approval Decision 附 diff 摘要與截圖，人核准後 Task 轉 done；漏網問題先新增一條驗收條件 | 人＋機器 |
| G7 紀錄與回顧 | Run 結束寫 summary 記憶（proposed），人 accept；重複出現的規則提出沉澱 | agent 起草、人回顧 |
| 架構方向 | 定期一張 T7 Task，切法以 choice Decision 交人 | 人 |
| 明確停下 | Task 轉 blocked，`blockedBy` 指向一個 Decision，內文附試過什麼、完整錯誤、兩個最可能原因 | agent 回報、人決定 |

## 流程

1. chiayu 在看板打一句「標籤篩選元件支援鍵盤操作」。起草者 Worker 建 Task、標 `T1`、列出前提與允許改動的元件資料夾（G0）。
2. 起草者依 T1 模組列出狀態清單與驗收條件。待決面板出現 approval Decision，chiayu 補一條「深色模式下焦點框可見」後核准（G1）。
3. 檢查撰寫者（Codex）寫瀏覽器測試與 axe 檢查，transcript 附紅燈輸出，紅的原因是「元件不回應方向鍵」，不是語法錯（G2）。
4. 實作者（Claude）在獨立 worktree 跑 Run。第二輪還是同一個錯誤，關卡模組取消 Run、清空上下文重開；新 Run 通過（G3）。
5. 檢查入口的完整報告附為產出物，驗收條件逐條標記達成（G4）。
6. 審查者只拿 Task 與 diff，在討論串回報「條件都做到、沒有多做」，Task 轉 in_review（G5）。
7. approval Decision 附各狀態截圖；chiayu 在本機預覽看過後核准，Task 轉 done，推 main（G6）。
8. summary 記憶寫入「方向鍵測試寫法」；週回顧時 chiayu accept 並提出沉澱，Team 的 T1 檢查規則多一條（G7）。

### 八種功能類型在 PactUI 裡多了什麼

| 類型 | 風險 | 在 PactUI 裡多了什麼 |
| :--- | :--- | :--- |
| T1 介面與元件 | 中 | 驗收條件多一份狀態清單（空、載入、錯誤、停用、深淺色、三種寬度各一條）；G6 的 approval Decision 附每個狀態的截圖產出物；元件從 Kallopis 取用 |
| T2 API 與後端 | 中 | 401、403、非法輸入、重複提交、逾時各一條驗收條件；商業規則由人在 G1 以 input Decision 補寫 |
| T3 資料模型與遷移 | 高 | 多一個人核准的 Decision：資料不變量清單由人親自核准；刪除資料另開一個 approval Decision；暫存分支雲端檢查綠燈前，Task 停在 in_review |
| T4 AI／LLM 功能 | 高 | 多一個人核准的 Decision：評測集夠不夠代表真實使用；重跑 3 次的最低值以產出物附上；改提示詞時 Task 退回 in_progress 重跑 G4 |
| T5 效能與負載 | 中 | 效能預算由人以 input Decision 填數字（快取與未快取兩組）；負載腳本結果與測試環境描述是產出物 |
| T6 錯誤修復 | 低 | 少一道：不派 G5 審查者；重現測試在修正前的紅燈輸出留在 transcript；實作者可綁本地模型（Ollama） |
| T7 重構與架構 | 中 | 多一個 choice Decision 選切法；短決策紀錄寫成 accepted 記憶；特徵測試列為驗收條件，任何一條被改都算未通過 |
| T8 研究實驗 | 中 | 事先登記的指標與門檻在 G1 以 approval Decision 定下；原始結果與重算腳本是產出物；遠端運算見 [範例 38](38-remote-compute.md) |

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 人的三道關從對話裡搬到待決面板與看板欄位，一眼看出每張卡停在哪一關 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 八道關卡是一整套工作模式，要從規則檔與 hook 升成可重複的體系；類型模組就是「工作模式抽出」的一個實例 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 寫條件、寫檢查、實作、審查分給不同 Worker，審查者的上下文刻意只放任務卡與 diff |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 只換指揮流程層（關卡模組），迴圈層沿用 `builtin.focus`，見 [D-0015](../decisions/0015-harness-modules-and-contracts.md) |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 任務卡＝Task，含子任務、驗收條件、`blockedBy`、類型標籤 | 部分已有（M2 程式） | F-07；`packages/protocol/src/entities.ts` 的 `labels`；`blockedBy` 欄位有型別，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列 |
| 驗收條件未全達成時，in_review 轉 done 必須附理由 | 已有（M2 程式） | F-07 AC-4；`apps/server/src/core/services.ts` |
| agent 經 MCP 只能標記條件達成，不能改條件文字 | 已有（M2 程式） | `apps/server/src/mcp/tools.ts` 的 `pactui_update_task` |
| 人的關卡用 approval、choice、input Decision | 已有（M2 程式） | F-09；`pactui_request_decision` |
| transcript 留工具呼叫、指令輸出與 diff | 已有（M2 程式） | F-11 AC-2 |
| 檢查報告與截圖以產出物附在 Task | 規劃於 M4 | `pactui_attach_artifact`；`packages/protocol/src/mcp.ts` 註明產出物工具隨 M4 |
| 驗收條件綁一條檢查指令、通過時自動接受 | 規劃於 M4 | F-36 AC-11（懸賞的驗收條件）；目前條件只有文字與達成標記 |
| 四個 Worker 的職責與個人記憶、summary 記憶 | 規劃於 M4 | F-10、F-12、F-15 AC-4 |
| 每 Run worktree 與允許改動的路徑宣告 | 規劃於 M4 | F-45 |
| 自訂關卡流程模組上傳 | 部分已有（M2 程式） | F-14；註冊框架已有，但目前只登記內建 harness（`apps/server/src/harness/builtin.ts`） |
| 實作與審查用不同 agent 來源、退回 3 次轉 Decision | 規劃於 M5 | F-16 AC-3、AC-4 |
| 審查者 Worker 只讀、不能寫檔 | 規劃於 M7 | F-34 AC-4 |
| G4 檢查不開 agent session，由確定性步驟跑 | 規劃於 M7.5 | F-39 |
| 從 Team 範本繼承、把檢查規則沉澱回 Team | 規劃於 M6 | F-06、F-13 |
| 依類型自動帶入關卡與條件的流程範本 | 規劃書未排入 | 問題二「工作模式抽出」的解法還沒定 |

## 生產力

- **實質生產力**：每張卡都以「通過（附證據）」或「明確停下（附嘗試與錯誤）」結束，合併進 Kallopis main 的功能都帶檢查報告。可觀察的證據：done 的 Task 數與各自的檢查報告產出物、blocked 且附三項資訊的 Task 數、各類型的重跑紀錄。
- **潛在生產力**：人的注意力從逐行審 diff 移到審條件與抽查；每次漏網問題變成新條件，沉澱後新專案繼承就有。可觀察的證據：每張卡由人回答的 Decision 數、Team 檢查規則的版本數、新 Project 第一張卡沿用的檢查條數。
