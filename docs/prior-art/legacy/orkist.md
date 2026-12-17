# Orkist

> 類型：舊版前作 · 狀態：已說明（2026-12-07） · 最後更新：2026-12-07

## 它是什麼

「工作流自編排能力層」。概念上接近 n8n：用節點組成工作流，但可以加入**評估節點**，並由一個**督察 agent** 調整工作 SOP 與工具，讓長期任務逐漸演化成完整的標準化工作流。同時提供視覺化介面讓使用者分析工作流。

## 核心構想

- 工作流不是寫死的，而是在長期執行中被督察 agent 依評估結果自我調整（自編排）。
- 技術可行性有 ADAS（Automated Design of Agentic Systems）論文支持：由 meta agent 依評估自動設計與改進 agent 系統。
- 最終產物是一份「標準化工作流／SOP」。

## chiayu 自己指出的限制

- 無法取代 n8n 的全部能力（大量整合節點、觸發器、後台服務）。
- PactUI 提供的「Project」生命週期和這種長期演化的工作流怎麼對應，有待考量。
- 如果 PactUI 要包攬其他服務的後台，會過於臃腫。

## chiayu 的理想方向

兩條路，不互斥：

1. **把 n8n 的邊界與互動介面完全整合進 PactUI**，讓「工作流」成為 PactUI 的一種工作方式／介面，並共享 PactUI 的記憶。
2. **把 SOP 沉澱到 Team scope**，成為 Team 資產的一種。

## 和 PactUI 構想的對應

| Orkist 概念 | PactUI 對應 | 說明 |
|-------------|-------------|------|
| 工作流（節點圖） | 一種**介面**＋一種 **harness** | 編輯與檢視是介面；執行時的流程控制是 harness |
| 評估節點 | Harness 的「評估點」 | [02 名詞](../../concept/02-concepts.md) 已把評估點列為 harness 的一部分 |
| 督察 agent 調整 SOP | 沉澱流程的自動提案者 | 對應 [03 沉澱機制](../../concept/03-scope-model.md) 第 1 步「由 harness 提議」，以及後續版本的「自動沉澱提案」 |
| 標準化 SOP | Team 資產（harness 範本的一種） | 與方向 2 一致 |
| 視覺化分析 | 研究者／PM 的分析介面 | 事件溯源（Q7）提供可分析的歷史 |
| n8n 整合節點 | 不重做，接外部 | 符合「不包攬其他服務後台」 |

## 要帶走的

- 「評估 → 督察調整 → 沉澱」的演化迴圈，是 Team 層「能力累積」最具體的機制。
- SOP 作為一級 Team 資產。

## 要避開的

- 自己重做 n8n 的整合節點與觸發器生態。

## 決定（2026-12-07）

- [D-0004](../../decisions/0004-orchestration-in-harness.md)：自進化編排策略屬於可插拔的 harness；n8n 開源核心的 adapt 留待之後。
- [D-0005](../../decisions/0005-harness-spans-scopes.md)：harness 可涵蓋 Team 與 Project，工作流形態由 harness 設計者決定。

## 原本對應的待決問題

- [Q13](../../decisions/open-questions.md#已決定)：工作流（Orkist／n8n）如何進入 PactUI
- [Q14](../../decisions/open-questions.md#已決定)：長期演化的工作流和 Project 生命週期如何對應
- [Q6](../../decisions/open-questions.md#q6)：督察 agent 的 SOP 調整是否一律人工審核
