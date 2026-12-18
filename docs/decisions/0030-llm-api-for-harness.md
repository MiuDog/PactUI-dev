# D-0030 伺服器提供 LLM 呼叫 API，模組的 harness 可以直接接

- 狀態：已採用（取代 [D-0029](0029-m2-5-design-choices.md) 的 W5）
- 日期：2026-12-18
- 對應問題：[spec/09](../spec/09-next-version-plan.md) 第三節 W5

## 背景

D-0029 的 W5 選了 A：這一版的 LLM 核心能力只存設定與檢查連線，實際呼叫留到之後。整理模組 API 文件時，chiayu 確認要「提供底層 LLM API 給 harness 接」，並在 2026-12-18 選了「現在實作（W5-B）」。

## 決定

1. 伺服器統一呼叫 LLM，金鑰只在伺服器的環境變數裡，不會回傳。支援 Anthropic Messages、OpenAI 形式的 chat completions（`openai`、`openai_compatible`）與 Ollama `/api/chat`。這一版不支援串流。
2. REST：`POST /llm-endpoints/{id}/complete` 指定端點；`POST /workspaces/{W}/llm/complete` 用工作空間核心能力的 LLM。兩者都需要可以寫入的工作空間角色。輸入 `{ system?, messages, maxTokens?, temperature? }`，回傳 `{ text, stopReason, usage, endpointId, provider, model, latencyMs }`。
3. 模組程式：`ctx.llm.complete(...)` 用工作空間核心能力的 LLM，需要被核准 `llm:invoke`，而且只能在宣告 `requiresCore: ["llm"]` 的動作裡呼叫。
4. 這類動作在寫入交易之外執行：每一次讀寫各自提交，所以動作不是原子性的；等待模型回應時不佔寫入鎖。期限是 180 秒，一般動作仍然是 10 秒。
5. 供應商失敗回新的錯誤碼 `llm_failed`（HTTP 502），`details.reason` 是 `key_missing`、`base_url_missing`、`timeout`、`unreachable`、`http_<狀態碼>` 或 `bad_response`；供應商回應的內容不會轉出。

## 理由

模組是小型 harness（[產品定位](../concept/product-positioning.md)），需要模型能力才能把使用者的操作轉成資料、或把資料轉成內容。統一由伺服器呼叫，金鑰不必交給模組，也只需要在一個地方設定模型。

伺服器的寫入是序列化的單一交易；如果在交易裡等模型回應幾十秒，整個伺服器的寫入都會卡住。所以只有宣告需要 LLM 的動作才放到交易外，其他動作維持原子性。

## 影響

- [spec/09](../spec/09-next-version-plan.md) 的 W5 改為 B，第八節的 complete 端點改為已實作。
- 用量還沒有計費或記錄成事件；串流與用量統計留到之後。
- 模組 API 網站的「核心能力」分類有對應頁面。
