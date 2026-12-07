# D-0017 資料集（Dataset）列為核心實體，MVP 後實作

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q22（待審清單 V2）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- Dataset 是核心實體，在 MVP 之後實作（F-46）。
- 資料列不進事件日誌，存在資料集儲存裡；事件 `dataset.batch_appended` 只記錄批次的中繼資料。
- 每一列都帶 `provenance {sourceUrl?, connectorId?, runId, fetchedAt}`。
- 提供查詢 API 和 MCP 工具。
- Team 可以沉澱資料集的 schema，但不沉澱資料本身。

## 理由

持續累積的結構化資料（市場調查、價格追蹤等）放在事件、記憶或產出物裡都不合適。
