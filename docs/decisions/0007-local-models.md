# D-0007 MVP 支援本地模型（Ollama）

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q16

## 決定

MVP 要支援本地模型（Ollama）。chiayu：「底層需要有豐富全面的能力。」

## 影響

- 本地模型多半沒有現成的 ACP agent 可以包，因此 MVP 需要 PactUI 自建的 agent 迴圈，至少能驅動 Ollama。這讓 [Q4](open-questions.md#q4) 的「自建迴圈」從後續版本提前到 MVP。
- 舊版 [Sculpt](../prior-art/legacy/sculpt.md) 的經驗（上下文控管複雜）直接適用，核心要提供好用的記憶查詢接口。
- [05 範圍](../concept/05-product-scope.md) 的 MVP agent 來源從兩個改為三個：Claude Agent、Codex CLI、Ollama 本地模型。
