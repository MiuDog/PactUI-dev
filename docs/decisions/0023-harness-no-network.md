# D-0023 harness 沙盒不開放網路

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q28（待審清單 V8）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- harness 沙盒不開放網路。
- 需要外部資料時，一律經 `ctx.tools.run` 呼叫已註冊的連接器或工具。這樣權限、對外動作政策、預算和稽核都集中在核心處理。
