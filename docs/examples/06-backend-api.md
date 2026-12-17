# 範例 06：後端 API 服務

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 為自己的研究專題做一個後端 API 服務，給網頁與手機兩個前端共用：帳號驗證、資料查詢、批次匯入。限制：API 合約先定（OpenAPI），前端照合約開工；資料表遷移是高風險，要在測試機上先跑過；回應時間有上限；命名慣例一律 snake_case。想試試讓 PM、開發、審查三個角色由 agent 分擔，人只定合約與核准遷移。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Claude Agent 擔任 pm 與 dev；Codex CLI 擔任 reviewer；Ollama 本地模型在後期接手同一個「後端開發」Worker，驗證慣例不會遺失 |
| 互動介面 | Web 看板看端點進度；待決面板處理遷移核准與 reviewer 退回超過上限的任務；Run transcript 看每個角色的 session |
| 工作模式 | 上下文層：記憶池放 snake_case、錯誤格式、分頁規則；指揮流程層：`builtin.trio`（pm 拆端點、dev 實作、reviewer 審）；迴圈層：各角色的 agent 來源 |
| agent 編組 | Worker「後端開發」（職責：依合約實作端點；記憶：命名與錯誤格式）；trio 的 pm 與 reviewer 是臨時角色 |
| 共享工作狀態 | 每個端點一張子任務，驗收條件「合約測試通過」「錯誤格式符合規則」「p95 回應時間低於上限」；遷移任務的 approval Decision；壓測報告當產出物 |
| 範本 | 從 Team 的「三角色」範本開 Project；結束後把錯誤格式與分頁規則提出沉澱到 Team |
| 執行環境與外部連接 | 本機 Host Runner 開發；一台測試機以 SSH 環境跑遷移演練與壓測 |

## 流程

1. chiayu 寫好 OpenAPI 合約放進 repo，在看板建父任務「實作 v1 API」，驗收條件：全部端點通過合約測試；遷移在測試機演練成功；三個查詢端點 p95 低於上限。
2. 以 `builtin.trio` 執行父任務。pm（Claude）讀合約，為每個端點建一張帶驗收條件的子任務，遷移單獨成一張。
3. dev 角色由 Worker「後端開發」承擔。第一個 prompt 帶入職責與記憶「API 一律 snake_case」，逐一實作端點並把子任務轉 `in_review`。
4. reviewer（Codex）對照合約與記憶審查；不符就退回 dev。某端點被退回三次，系統建 Decision 交給 chiayu，chiayu 在待決面板看完 transcript 後補一條規則到記憶。
5. 遷移子任務：dev 寫好遷移腳本後發 approval Decision，附「影響的資料表、可否回復、預估筆數」。 chiayu 核准後，agent 在 SSH 測試機上演練，結果寫回任務。
6. 壓測在測試機跑，報告當產出物連到三個查詢端點的子任務；p95 超標的端點退回 dev。
7. 後期把 Worker「後端開發」的 agent 來源換成 Ollama 本地模型，給新任務「新增匯出端點」；新 Run 的 prompt 仍帶 snake_case 記憶，產出的命名符合慣例。
8. 結束時 chiayu 把錯誤格式與分頁規則提出沉澱，看過去識別報告後核准，併入 Team 資產供下一個後端專案繼承。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 「合約先行、三角色、遷移演練」是一套可重用的後端工作模式，要靠沉澱與繼承帶到下一個專案 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 拆解、實作、審查由人選定的角色與來源分擔，退回上限交給人 |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 同一個 Worker 換 agent 來源後記憶不變，慣例屬於工作空間而不屬於某個 agent |

## 現況對照

功能編號見[功能規格](../spec/06-features.md)，里程碑見[里程碑](../spec/08-milestones.md)。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 父任務與帶驗收條件的子任務 | 已有（M2 程式） | F-07 AC-3、AC-4 |
| 遷移前 approval 的 Decision | 已有（M2 程式） | F-09、`pactui_request_decision` |
| `builtin.trio`：pm 拆任務、dev 實作、reviewer 審、退回三次交人 | 規劃於 M5 | F-16 AC-1 至 AC-4 |
| Worker「後端開發」的職責與個人記憶 | 規劃於 M4 | F-10、F-12 |
| Worker 換成 Ollama 後記憶仍帶入 prompt | 規劃於 M5 | F-10 AC-2（M4）、F-17（M5）、E2E-3 |
| 測試機當 SSH 執行環境 | 規劃於 M6 | F-26 AC-3 |
| 壓測報告當產出物 | 規劃於 M4 | packages/protocol/src/mcp.ts 註解：artifacts 在 M4 加入 |
| 從 Team 範本開 Project、提出沉澱 | 規劃於 M6 | F-06、F-13 |
| 沉澱前的去識別報告（路徑、憑證樣式字串） | 規劃於 M6 | F-13 AC-1、AC-2 |
| 合約測試由 PactUI 在 agent 外執行並判定 | 規劃書未排入 | F-39 只提供執行步驟（M7.5），沒有任務驗收條件自動判定的 AC |

## 生產力

- **實質生產力**：一個依合約完成、前端可直接串接的 API 服務，加上在測試機演練過的遷移。可觀察的證據：合約測試結果、遷移演練 transcript、壓測報告、reviewer 的審查紀錄。
- **潛在生產力**：一個人也能用「拆解、實作、審查」三段分工；慣例跟著 Worker 與 Team 資產走，換 agent 來源或開新專案不必重教。可觀察的證據：換成本地模型後第一個 Run 的 prompt 內容、退回交人的 Decision 次數、新 Project 繼承到的資產版本。
