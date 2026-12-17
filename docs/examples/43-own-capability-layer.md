# 範例 43：用 API 實驗自己的能力層（含本地模型長期工作）

> 分類：先前提過的場景。本文是模擬情境，「情境」「工作空間怎麼搭」「流程」是假設；「現況對照」的程式與里程碑是事實，依據寫在表內。

## 情境

chiayu 想延續前作 Sculpt 的實驗：寫一個程式開發用的 harness，讓 Ollama 本地模型也能做長時間的工作，並試不同的上下文控管做法。前作卡在兩件事：上下文控管很複雜，底層設施沒有共通介面。這次只寫自己想改的部分（迴圈與上下文策略），任務、Decision、事件、介面與 agent 接入都交給 PactUI。限制：本地模型的上下文短、工具呼叫不穩；實驗要能在同一組任務上重跑並比較；一個人、一台有 GPU 的桌機。

## 工作空間怎麼搭

| 層 | 這個情境接上什麼 |
| :--- | :--- |
| AI 能力 | Ollama 本地模型（支援工具呼叫的程式模型）跑長時間工作；Claude Agent 當對照組，跑同一組任務【假設】 |
| 互動介面 | Run transcript 看每回合的 prompt 組裝與工具呼叫；CLI 與 SDK 腳本批次建立任務、啟動 Run、收集 usage；Web 看板看實驗任務的完成狀態 |
| 工作模式 | 上下文層：自己寫的「分層摘要」模組（固定區放目標與驗收條件，其餘依相關度取記憶）；指揮流程層：自己寫的「計畫、實作、自檢」三段流程；迴圈層：Ollama 自建迴圈，另一組用 `builtin.focus`＋Claude Agent |
| agent 編組 | 兩個 Worker：「本地實作」（Ollama＋自訂模組）與「對照實作」（Claude Agent＋`builtin.focus`），職責相同，記憶分開 |
| 共享工作狀態 | 一個實驗 Project，裡面是 20 張固定的開發任務，每張有驗收條件；每次 Run 的 usage、耗時、人介入次數；模型摘要寫成 `proposed` 記憶 |
| 範本 | 從空 Project 開；實驗結束後把勝出的上下文策略打包成 harness 模組，提出沉澱到 Team，經人審核才合併 |
| 執行環境與外部連接 | 本機 Host Runner；Ollama 在同一台桌機；無連接器（harness 沙盒本身不開網路） |

## 流程

1. chiayu 用 SDK 腳本建立實驗 Project，批次建立 20 張任務與驗收條件（取自已結案專案的真實修錯與小功能）。
2. 在設定頁新增 Ollama 來源，`check` 確認模型存在且支援工具呼叫。
3. 依 harness 規格寫兩個模組：上下文層實作上下文貢獻，指揮流程層用 hook 決定每回合結束後要繼續、等人還是完成；打包上傳到 Team。
4. 腳本讓兩個 Worker 各跑一輪 20 張任務。Ollama 對話接近上下文上限時迴圈自動壓縮，固定區內容保留。
5. chiayu 在 Run transcript 逐回合看「這回合注入了哪些記憶、哪些被丟掉」，找出失敗任務是缺上下文還是模型能力不足。
6. 調整上下文模組的取用規則，以新版本號重新上傳（同一版本號不能覆蓋），兩個版本在同一組任務上重跑。
7. 腳本從 Run 的 usage 與任務狀態算出完成率、token 數與人介入次數；結果寫成一張總結 Task 的討論串。
8. 勝出的版本由 harness 經 `ctx.promotion.propose` 提出沉澱，chiayu 在審核佇列看去識別報告後核准，成為 Team 的 harness 資產。

## 對應的問題與層

| 現有問題 | 這個情境碰到的地方 |
| :--- | :--- |
| [問題四 能力層與協定](../concept/problem-4-harness-protocol.md) | 只寫迴圈與上下文策略，其餘經 harness 規格與 API 取得，補上前作「底層設施沒有共通介面」的缺口 |
| [問題二 工作模式](../concept/problem-2-work-patterns.md) | 實驗勝出的上下文策略沉澱成 Team 資產，變成可重用的工作模式 |
| [問題三 多 agent](../concept/problem-3-multi-agent.md) | 上下文由自己控制，而不是交給 agent 內部的 orchestrator |

模組分三層、怎麼掛在 Project 上見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)；沙盒不開網路見 [D-0023](../decisions/0023-harness-no-network.md)。同一組任務比較多種 harness 的研究者情境另見 [範例 34](34-harness-research.md)。

## 現況對照

| 這個情境需要的能力 | 現況 | 依據 |
| :--- | :--- | :--- |
| 用 SDK 建立 Project、任務、Run | 已有（M2 程式） | `packages/sdk/src/client.ts`；F-07、F-11 |
| Run 結束記錄 usage（token、耗時） | 已有（M2 程式） | F-11 AC-5 |
| Run transcript 含工具呼叫與 diff | 已有（M2 程式） | F-11 AC-2 |
| harness hook 介面（組 prompt、回合結束、權限、Decision） | 已有（M2 程式） | F-14；`apps/server/src/harness/types.ts` |
| 上傳自訂 harness 套件、沙盒執行、版本不可變 | 部分已有（M2 程式） | F-14 AC-1、AC-2、AC-5；目前只註冊內建 harness |
| Ollama 來源型別 | 部分已有（M2 程式） | 型別在 `packages/protocol/src/agents.ts`；可用狀態檢查與迴圈見下列 |
| Ollama 自建迴圈、上下文壓縮 | 規劃於 M5 | F-17 AC-1 至 AC-5 |
| 同一 harness 分別以 proxy 與 loop 形式跑同一任務 | 規劃於 M5 | F-14 AC-6；F-17 |
| 上下文貢獻、共享集合等核心原語 | 規劃於 M4 | F-36 AC-1 至 AC-4 |
| 記憶池（`proposed`、來源標記） | 規劃於 M4 | F-12 |
| Worker 與分開的個人記憶 | 規劃於 M4 | F-10 AC-4 |
| harness 提出沉澱、人工審核 | 規劃於 M6 | F-13 AC-5 |
| 批次比較多個 harness 的指標報表 | 規劃書未排入 | AI 研究者情境在構想中列為後續版本，里程碑沒有對應功能 |

## 生產力

- **實質生產力**：一個能讓本地模型完成真實開發任務的 harness 模組，以及一份在固定任務集上的比較結果。可觀察的證據：兩組 Worker 在 20 張任務上的完成率、token 數與人介入次數，模組的每個版本都能重跑出相同的任務集。
- **潛在生產力**：實驗 harness 時不必自己重做任務管理、事件紀錄與介面；本地模型讓長時間實驗不受雲端額度限制。可觀察的證據：模組程式只包含迴圈與上下文策略；新增一種策略到能重跑實驗所需的時間。
