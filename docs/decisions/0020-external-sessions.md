# D-0020 外部 session 以 session 範圍 MCP token 接入

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q25（待審清單 V5）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- 使用者以個人 token 換發 **session 範圍的 MCP token**：只限一個 Project，可以撤銷，actor 標示為 `external_session` 並帶名稱。
- 登記後，這個 session 會以「外部 session」的身分出現在 Run 清單。
- 外部 session 保證能讀寫記憶，也能呼叫 Project 已安裝模組開放給 agent 的動作（例如白板）。但不保證會自動注入上下文或被喚醒。
