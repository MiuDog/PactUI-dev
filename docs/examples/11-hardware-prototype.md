# 範例 11：軟硬體結合的產品原型

> 分類：自己的專案開發。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 做一個隨身錄音裝置的原型：夾在手機背面的小板子，按一下開始錄音，錄好的分段經 BLE 傳到手機 App，App 列出分段並可播放。【假設】韌體跑在一塊帶 I2S 麥克風與 microSD 的開發板上，App 用跨平台框架；一人開發，兩個 agent 分別負責韌體與 App；開發板以 USB 接在筆電上，只有一塊，燒錄與量測都要人在場。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Codex CLI 寫韌體（C 與廠商 SDK）；Claude Agent 寫手機 App 與兩邊共用的封包測試向量；Ollama 本地模型比對序列埠 log 與手機 log，找掉包模式 |
| 互動介面 | Web 看板、待決面板（燒錄、裝 App 到手機前的確認，契約變更核准）、Run transcript；實機量測的數字以待決面板的輸入表單填寫 |
| 工作模式 | 上下文層：`builtin.whiteboard` 張貼「BLE 連線參數」「音檔格式 16 kHz、16-bit、每段 30 秒」；指揮流程層：自訂流程「契約先行」（改介面契約要先核准，兩邊子任務才繼續）；迴圈層：`builtin.focus` |
| agent 編組 | Worker「韌體」（Codex CLI，路徑限 `firmware/`）、Worker「App」（Claude Agent，路徑限 `app/`）、Worker「log 分析」（Ollama，唯讀）；chiayu 指揮，契約檔 `protocol/ble.md` 只能經 Decision 改 |
| 共享工作狀態 | 父任務「端到端：錄 1 分鐘，手機看到 2 段並能播放」，下有韌體與 App 兩條子任務線；驗收條件分成可自動跑的（封包解析測試通過）與只能實機量的（連續錄音續航、掉包率）；Decision 為燒錄許可（permission）、契約變更（approval）、量測數值（input）；產出物為序列埠 log、手機 log、量測表 |
| 範本 | 從空白 Project 開；結束後把「契約先行＋共用測試向量＋實機數據以表單填寫」沉澱成 Team 的硬體原型慣例 |
| 執行環境與外部連接 | 本機（Host Runner），開發板與手機都以 USB 接在同一台筆電；無連接器 |

## 流程

1. chiayu 寫下原型的一句話目標與 BLE 介面契約（服務、特徵、封包格式），開父任務與兩條子任務線；契約檔與測試向量放在 repo 的 `protocol/`。
2. App Worker 先依契約寫出封包測試向量與手機端解析器，再用一個在筆電上模擬裝置的腳本開發 BLE 掃描與分段清單，這段不需要實體板子。
3. 韌體 Worker 在本機 Runner 編譯韌體並跑同一份測試向量的主機端單元測試；要燒錄時，`flash` 指令的權限請求出現在待決面板，chiayu 先確認板子接上、沒有在錄音，才允許這一次。
4. 韌體 Worker 發現每段 30 秒的檔案在 BLE 傳輸時太大，想把封包長度改大，於是發 approval Decision 說明改動；App 子任務先停在 `in_progress` 等這個結果，chiayu 核准後兩邊都更新測試向量。
5. 實機測試由 chiayu 親手做：錄一小時、看電量、在不同距離傳檔。agent 發 input Decision，chiayu 在表單填入續航分鐘數與掉包次數；序列埠 log 與手機 log 存成產出物。
6. log 分析 Worker 以本地模型比對兩邊時間戳，指出掉包集中在連線參數更新那幾秒，張貼到白板；韌體 Worker 下一個 Run 的 prompt 帶入這則項目。
7. 自動可驗的條件由 agent 標記達成；續航與掉包率由 chiayu 依量測表自己標記。 chiayu 錄一段真實對話，在手機上播放確認無誤，父任務才移到 `done`。
8. chiayu 把這次的硬體原型做法提出沉澱，去識別報告確認 log 中的裝置序號與本機路徑都被移除後 approve。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| 問題一 [互動介面](../concept/problem-1-interaction.md) | 實機數據以表單填寫，而不是在對話中打字描述；兩邊 log 對照需要並排檢視 |
| 問題二 [工作模式](../concept/problem-2-work-patterns.md) | 「契約先行」與「人量測、表單回填」是硬體專案特有的模式，下一個原型還會用 |
| 問題三 [多 agent](../concept/problem-3-multi-agent.md) | 韌體與 App 兩個 Worker 各守一個資料夾，靠契約與 Decision 同步，不互相改對方的程式 |
| 問題四 [能力層與協定](../concept/problem-4-harness-protocol.md) | 「契約先行」是自訂指揮流程，只替換流程層 |

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 父任務、子任務、驗收條件 | 已有（M2 程式） | F-07 |
| 子任務以 `blockedBy` 等待契約變更的 Decision，解決後自動回到 `in_progress` | 部分已有（M2 程式） | `packages/protocol/src/entities.ts` 有 `blockedBy` 欄位；自動恢復見 F-07 AC-5，伺服器端尚無對應程式 |
| 燒錄、安裝 App 的權限請求逐次確認 | 已有（M2 程式） | F-09、`apps/server/src/harness/execution.ts` |
| approval、input 兩種 Decision 由 agent 發起 | 已有（M2 程式） | `packages/protocol/src/agents.ts` 的 `DecisionKind`、`pactui_request_decision` |
| Codex CLI 與 Claude Agent 並用 | 已有（M2 程式） | F-18、F-19 |
| Host Runner 在本機執行編譯與燒錄指令 | 已有（M2 程式） | F-22 |
| Ollama 本地模型分析 log | 規劃於 M5 | F-17 |
| Worker 與路徑宣告，限制各自只動 `firmware/` 或 `app/` | 規劃於 M4 | F-10、F-45 AC-3 |
| 唯讀 Worker（權限交集） | 規劃於 M7 | F-34 AC-4 |
| 白板張貼連線參數，注入下一回合 prompt | 規劃於 M4 | F-36 AC-7 |
| log 與量測表以產出物掛在 Task | 規劃於 M4 | `packages/protocol/src/mcp.ts` 註解：artifacts 隨 M4 |
| 自訂「契約先行」流程模組 | 規劃於 M4 | F-37、[D-0015](../decisions/0015-harness-modules-and-contracts.md) |
| 兩邊 log 並排檢視的介面 | 規劃於 M6 | F-28（P1） |
| 硬體原型慣例沉澱到 Team，去識別報告 | 規劃於 M6 | F-13 |
| 實機量測自動回填（量測儀器接入） | 規劃書未排入 | 無對應 F 編號 |

## 生產力

- **實質生產力**：一個能錄音、經 BLE 傳到手機並播放的可用原型，附韌體與 App 原始碼、契約檔與量測表。可觀察的證據：父任務 `done`、量測表的續航與掉包數字、契約變更 Decision 的紀錄。
- **潛在生產力**：一個人同時處理韌體與手機兩種技術棧的難度下降，因為兩邊被同一份契約與測試向量綁住，改動有核准紀錄；韌體的除錯線索（log 比對）不用自己逐行看。可觀察的證據：因契約不一致而退回的次數、log 分析張貼的白板項目被採用的次數、下一個硬體原型繼承的 Team 資產版本。
