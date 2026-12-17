# Sculpt

> 類型：舊版前作 · 狀態：已說明（2026-12-07） · 最後更新：2026-12-07

## 它是什麼

專門為程式開發設計的 **harness**。

## 目的

- 學習 harness 的實作。
- 讓本地模型服務（Ollama）也能做長期工作。
- 實驗不同的工作細節，逐步優化開發流程，或延伸成更標準化的開發工作流（例如加入專案開發 SOP）。

## chiayu 自己指出的問題

- **上下文控管能力極為複雜**。
- **許多底層設施沒有通用的接口規範**。

## 和 PactUI 構想的對應

| Sculpt 概念 | PactUI 對應 | 說明 |
|-------------|-------------|------|
| 開發用 harness | 內建 harness「單 agent 高專注」的候選實作 | 也可以是第一個「自建 agent 迴圈」形式的 harness |
| 本地模型長期工作 | Agent 來源：本地模型 | 初稿已列「本地模型」為 agent 來源之一，但 MVP 只規劃 Claude Agent 與 Codex CLI |
| 實驗工作細節 | 研究者情境 | 對應 [04](../../concept/04-personas.md) 的研究者：同一組任務比較不同 harness |
| 開發 SOP | Team 資產 | 與 Orkist 的 SOP 沉澱是同一件事 |
| 上下文控管 | PactUI 核心提供的記憶讀寫 | 若核心提供有 scope 與來源標記的記憶，harness 只需決定「取什麼」，不必自己管儲存 |
| 底層設施沒有通用接口 | Harness 規格 | PactUI 若定義 harness ↔ 核心的接口規範，就是在補這個缺口 |

## 對構想的影響

- Sculpt 是 [Q4](../../decisions/open-questions.md#q4) 裡「自建 agent 迴圈」形式的具體案例：Ollama 本地模型多半沒有 ACP agent 可以包，只能靠自建迴圈驅動。若要支援本地模型長期工作，自建迴圈就不能只放在「研究者的後續功能」。
- Sculpt 遇到的「沒有通用接口」，是 PactUI 「harness 規格」存在的理由，應該寫進產品價值，而不只是技術細節。
- 上下文控管的複雜度是 [07 可行性](../../concept/07-feasibility.md) 的一項風險。

## 要帶走的

- 程式開發 harness 的實驗經驗與流程設計。
- 「harness 該依賴哪些底層接口」的清單（待 chiayu 補充 Sculpt 實際卡住的接口）。

## 決定（2026-12-07）

- [D-0007](../../decisions/0007-local-models.md)：MVP 支援 Ollama 本地模型。

## 原本對應的待決問題

- [Q4](../../decisions/open-questions.md#q4)：Harness 實作形式（已補充 Sculpt 的情況）
- [Q16](../../decisions/open-questions.md#已決定)：MVP 是否支援本地模型（Ollama）
