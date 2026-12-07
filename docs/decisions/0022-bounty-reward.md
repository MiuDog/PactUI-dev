# D-0022 懸賞獎勵語意屬於 builtin.bounty 模組，信譽延後

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q27（待審清單 V7）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- 依 [D-0014](0014-whiteboard-and-bounty-are-harness.md)，獎勵是 `builtin.bounty` 模組 schema 的一部分，不是核心欄位。
- 獎勵的內容：
  - 必填 `priority`。
  - 選用 `budget`：token 或金額上限。
  - 選用 `capability`：例如需要強模型或 GPU。
- 依完成率和退回率累積的「信譽」延到 MVP 之後再做。屆時由模組計算，提供給 harness 分派時參考。
