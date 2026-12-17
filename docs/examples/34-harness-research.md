# 範例 34：AI 研究者比較 harness 策略

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

這是 [構想 04](../concept/04-personas.md) 的情境 3。 chiayu 想知道在自己的專案上，哪種工作方式最省人力又不掉品質：「單 agent 專注」「三角色協作」，還是 chiayu 照 [範例 29](29-stable-dev-process.md) 寫的「關卡」流程。 chiayu 從已結案的 prototyper 第一階段挑 20 張 done 的卡當任務集，在隔離的實驗 Project 裡用三種 harness 各跑 3 次，比完成率、token 用量與人介入次數，結果要能重現。限制：實驗不能動到原 Project；agent 來源與模型三組一致；指標與門檻在開跑前寫死。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 三組都用同一套來源：實作一律 Claude Agent，審查角色一律 Codex CLI；不換模型，只換 harness |
| 互動介面 | 主要是程式：TypeScript 腳本用 `@pactui/sdk` 的 `createPactClient` 建 Project、建 Task、開 Run、讀 transcript；Web 看板只用來旁觀；抽查時開 Run transcript |
| 工作模式 | 三組只差一層：A 組迴圈層 `builtin.focus`、不裝指揮流程；B 組指揮流程層 `builtin.trio`；C 組指揮流程層換成自訂關卡模組【假設】。上下文層三組相同：每個實驗 Project 灌入同一批專案慣例記憶 |
| agent 編組 | 不用 Worker，全是臨時 Run；B、C 組的角色由 harness 決定，研究者不插手 |
| 共享工作狀態 | 任務集（標題、描述、驗收條件）逐張複製；Run 的 usage（token、耗時）；Task 終態與驗收條件達成數；每次 Run 建立的 Decision 數當「人介入次數」 |
| 範本 | 來源是已結案 Project；實驗結束後，勝出的 harness 組合以提案形式交 Team，人審核後才進 Team 資產 |
| 執行環境與外部連接 | 本機 Host Runner；每個實驗 Project 的 workspace 指向同一個 commit（原專案第一階段開工前）的獨立副本；無 |

## 流程

1. 開跑前，chiayu 在研究筆記寫下指標（完成率、平均 token、Decision 數）、重跑次數 3、比較方式（取三次中最差值），並寫明「原專案 done 之後的 commit 不可出現在 workspace」，避免答案外洩。
2. 腳本以 `tasks.list`、`tasks.get` 讀出 20 張卡的標題、描述與驗收條件，在三個實驗 Project 各建一份；workspace 都綁到開工前那個 commit 的副本。
3. A、B、C 三組各對 20 張卡開 Run，每張跑 3 次，共 180 個 Run；並行上限調高，避免排隊時間干擾耗時。
4. 權限請求一律以同一份 toolPolicy 處理，剩下真的要人回答的 Decision 由 chiayu 以固定規則回答，並計入人介入次數。
5. 每個 Run 結束，腳本讀 Run 的 usage、Task 終態、驗收條件達成數，存成原始結果檔；報告裡的每個數字都由另一支腳本從原始結果重算。
6. chiayu 從三組各抽 3 個 transcript 看，確認 C 組的審查者真的只拿到任務卡與 diff；也確認實驗 Project 的 agent 查不到原 Project 的資料。
7. 結果寫成報告產出物，附原始結果與重算腳本。勝出的組合提出沉澱，chiayu 以 Team owner 身分審核後發布成 Team 的 harness 範本新版本。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 比的就是工作模式本身；勝出的模式要能抽出來、變成範本 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 單 agent 與多角色在同一組任務上直接比較，上下文與分工由研究者控制 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 三組只換指揮流程層，其餘不動；研究者以 API 操作，不必改 PactUI 本體 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 以程式建 Project、Task、Run，讀 transcript、列 Decision | 已有（M2 程式） | `packages/sdk/src/client.ts` 的 `projects`、`tasks`、`runs`、`decisions` |
| Run 記錄 token 與耗時 | 已有（M2 程式） | F-11 AC-5；`apps/server/src/harness/execution.ts`（token 要 agent 有回報才有） |
| 並行上限可調 | 已有（M2 程式） | F-11 AC-6；`PACTUI_RUN_CONCURRENCY` |
| A 組 `builtin.focus` | 已有（M2 程式） | F-15 |
| 不同 Project 的 ID 一律回 not found | 已有（M2 程式） | F-21 AC-4 |
| 記憶依 Project 隔離 | 規劃於 M4 | F-12 AC-3 |
| B 組 `builtin.trio` | 規劃於 M5 | F-16 |
| C 組自訂關卡模組上傳 | 部分已有（M2 程式） | F-14；目前只登記內建 harness |
| 報告、原始結果與重算腳本存成產出物 | 規劃於 M4 | `pactui_attach_artifact`；`packages/protocol/src/mcp.ts` 註明產出物工具隨 M4 |
| 從已結案 Project 匯出事件再匯入成實驗 Project | 規劃於 M6 | F-24 AC-1 |
| Project 隔離的端到端驗收 | 規劃於 M6 | E2E-4（[spec/08](../spec/08-milestones.md)） |
| 勝出組合經人審核進 Team 資產 | 規劃於 M6 | F-13 AC-5 |
| 研究者 SDK 的「重播任務、彙整指標」 | 規劃書未排入 | 構想 05「產品範圍」列為後續版本，里程碑沒有對應的 F 編號 |

## 生產力

- **實質生產力**：一份可重現的比較報告，附原始結果與重算腳本；以及一個進了 Team 資產的 harness 範本版本。可觀察的證據：180 個 Run 的原始結果檔、報告數字與重算結果一致、Team harness 範本的新版本與它的來源 Project。
- **潛在生產力**：要不要換工作方式，從憑感覺變成看同一組任務上的數字；下一次比較只要換一層模組、重跑腳本。可觀察的證據：第二次比較從準備到出報告的時間、換一組 harness 時腳本改動的行數。
