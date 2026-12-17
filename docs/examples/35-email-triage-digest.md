# 範例 35：自動化：信件分診與早安摘要

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

這是 [構想 04](../concept/04-personas.md) 的「自動化使用者」，對應 E2E-10。 chiayu 的信箱混著學校通知、專案的自動通知、課堂組員與客戶來信，chiayu 常常為了「看有沒有新東西」打斷工作。 chiayu 要一套系統：每 10 分鐘分診一次，重要的人來信 1 分鐘內推到手機，要回的信先擬草稿等 chiayu 核准，每天 08:30（台北時間，假日略過）收一份早安摘要。限制：任何寄出動作都要 chiayu 按過；信件內容只送本地模型；每天的 token 用量有上限。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | 本地模型（Ollama）負責判斷與擬草稿，因為信箱連接器標為 confidential；抓信、比對寄件人、去重不用 agent，由確定性步驟做 |
| 互動介面 | 手機 PWA（推播、決定佇列、早安摘要）；Web 待決面板（回信草稿逐封核准或修改）；Run transcript（查某封信為什麼被分到某一類） |
| 工作模式 | 上下文層：記憶池（VIP 名單、分類規則、 chiayu 對草稿語氣的修正紀錄）；指揮流程層：自訂的「分診」流程模組【假設】，先跑確定性步驟，只有需要判斷的信才開 agent session；迴圈層：Ollama 迴圈 |
| agent 編組 | 一個長期 Worker「信件秘書」，職責是分類、擬草稿、寫摘要；沒有其他 agent |
| 共享工作狀態 | 每封要處理的信成為一張 Task；回信草稿是 approval Decision，核准前沒有任何寄出；摘要是產出物；分類規則與 VIP 名單是記憶 |
| 範本 | 從 Team 的「信件秘書」Worker 範本與分診模組開；chiayu 修過的分類規則經去識別後沉澱回範本 |
| 執行環境與外部連接 | IMAP 連接器（confidential）【假設：學校信箱開放 IMAP】；兩個觸發器：每 10 分鐘的排程、每天 08:30 的摘要（使用者時區、略過假日）；通知通道是 Web Push；預算設每日上限 |

## 流程

1. chiayu 授權信箱連接器，連接前畫面列出授權範圍，chiayu 核准後連接器上線；chiayu 把連接器標為 confidential（E2E-10 步驟 1）。
2. 每 10 分鐘排程觸發器建一個 Run。分診模組以 `ctx.tools.run` 抓新信、比對 VIP 名單與規則、以版本號去重，這一段不開 agent session。
3. 20 封新信裡，16 封是自動通知與電子報，直接歸類進摘要；只有 4 封需要判斷，才交給信件秘書（步驟 2）。
4. 其中 2 封來自 VIP（指導老師與一位客戶），以 urgent 等級在 1 分鐘內推到手機；勿擾時段內一般信延後，urgent 照送。
5. 1 封要求回覆。信件秘書擬草稿，建 approval Decision；寄信是 `effect: external`，核准前沒有任何對外呼叫。 chiayu 在手機改一句後核准，才寄出。
6. 08:30 摘要觸發器建 Run，信件秘書整理前一天到現在的信：要回的、要讀的、已自動歸檔的，以 digest 等級送一次。
7. 某天 IMAP 斷線，依重試政策重試；第 3 次失敗後通知 chiayu，摘要註明哪段時間的信沒抓到。
8. 當月用量到上限的 80% 時寫事件並通知；到 100% 時暫停新的分診 Run，建 Decision 問 chiayu 要不要提高上限。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 人的介面不是對話，而是推播、決定佇列與摘要 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「確定性步驟先篩、agent 只處理要判斷的」是一套固定模式，要能存成範本 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 分診模組在沙盒裡不能直接上網，外部資料一律經 `ctx.tools.run`（[D-0023](../decisions/0023-harness-no-network.md)）；寄信必經人（[D-0019](../decisions/0019-external-effects.md)） |

## 現況對照

E2E-10 的通過條件：分類以 `ctx.tools.run` 抓信，只有需要判斷的信才開 agent session；VIP 信 1 分鐘內推播；回信草稿以 Decision 等待核准，核准前沒有任何寄出動作；08:30 的摘要只送一次；IMAP 斷線依重試政策處理，第 3 次失敗後通知。

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| approval Decision 等人核准 | 已有（M2 程式） | F-09；`packages/protocol/src/agents.ts` 的 `DecisionKind` |
| agent 建 Task、寫訊息 | 已有（M2 程式） | `pactui_create_task`、`pactui_post_message` |
| Run 的 `origin` 帶觸發器 | 規劃於 M7.5 | [D-0016](../decisions/0016-triggers-m7-5.md) 預留；F-38 AC-1 |
| 「信件秘書」Worker 與記憶 | 規劃於 M4 | F-10、F-12 |
| Ollama 迴圈 | 規劃於 M5 | F-17 |
| 手機 PWA 與 Web Push 開 Decision | 規劃於 M6 | F-29 AC-3、AC-4 |
| 排程觸發器（時區、假日曆）、冪等鍵 | 規劃於 M7.5 | F-38 AC-1、AC-3、AC-5 |
| `ctx.tools.run` 不開 agent session | 規劃於 M7.5 | F-39 AC-1 |
| 通知等級、勿擾時段、彙整只送一次 | 規劃於 M7.5 | F-40 AC-1 至 AC-3 |
| 連接器 OAuth、confidential 只送本地來源 | 規劃於 M7.5 | F-41 AC-1、AC-4 |
| 預算上限與達標時的 Decision | 規劃於 M7.5 | F-42 AC-2 |
| `effect: external` 預設必經人 | 規劃於 M7.5 | F-43 AC-2、AC-3 |
| E2E-10 全部通過 | 規劃於 M7.5 | [spec/08](../spec/08-milestones.md) M7.5 展示 |

## 生產力

- **實質生產力**：每天準時寄出的回信，以及沒有漏掉的重要來信。可觀察的證據：approval Decision 從建立到核准的時間、VIP 信從收到到推播的時間、摘要送出紀錄（每天一次）。
- **潛在生產力**：chiayu 不必再定時翻信箱，注意力只留給真正要 chiayu 決定的幾封；信件內容不離開本機也能用 agent 幫忙。可觀察的證據：每天 chiayu 打開信箱的次數、需要判斷的信占全部信件的比例、開 agent session 的次數相對於信件數。
