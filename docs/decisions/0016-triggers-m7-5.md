# D-0016 系統發起的工作：M7.5 自動化基礎，MVP 預留接口

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q21（待審清單 V1）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

chiayu 決定待審清單「全部照建議套用」。

- 觸發器、確定性步驟和通知路由組成新的里程碑 **M7.5「自動化基礎」**，排在 M7 之後、M8 之前。包含的功能是 F-38 到 F-43。
- MVP 先預留接口：
  - Run `origin` 加入 `trigger`，並帶 `triggerId`。
  - harness manifest 的 `permissions` 預留 `tools` 和 `notify`。
  - 資料模型預留 Trigger、Connector、Notification 三個實體。
- 觸發器只建立 Run，本身不執行 agent。觸發來源（排程、webhook、連接器事件、監看）是擴充點。

## 與既有決策的關係

[D-0004](0004-orchestration-in-harness.md) 說「n8n 能力之後再說」，這項決策沒有推翻它。PactUI 只提供觸發與確定性步驟的原語，不做節點編輯器。PactUI 在自動化類別的價值，來自 Worker 長期記憶、跨 agent 共享狀態、隱私分級和決定佇列（[validation/08 §3](../validation/08-value-assessment.md#3-差異化從哪裡來)）。
