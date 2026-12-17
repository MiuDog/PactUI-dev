# 問題四：實驗 harness 缺少共通協定，只能依賴現成工具

## 問題

對開發者而言，想實驗一個 harness 卻缺少 ACP 時，往往只能依賴現成工具；但 ACP 在生態系中難以取得共識。

## 解法

使用者可以設計一個環境，透過 API 與本產品溝通，自己只關注想改變的部分，就能設計出自己的一套能力層並實際使用。

## 現有產品的覆蓋

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [ACP Agent Client](../analysis/acp-agent-client.md) | 從官方 ACP registry 安裝 agent；client 在初始化時宣告能力，agent 才會送對應內容；協定沒有的 8 項要由 client 自己做；各家另有私有擴充；線上協定是 v1，v2 仍是草案 | AC5、AC9–AC13 |
| [Zed](../analysis/zed.md) | 已接 ACP 的 client 與約 60 個 agent；ACP Registry 讓 agent 註冊一次就出現在所有支援的 client；可自訂 agent 的啟動指令；MCP 與權限可能經 ACP 轉送 | ZD1–ZD4、ZD6 |
| [Hermes Agent](../analysis/hermes-agent.md) | 同一個 agent 可當 ACP server、OpenAI 相容 API、MCP client 或 MCP server；外掛可加工具、hook、記憶 provider、context engine | H24–H26、H28 |
| [goose](../analysis/goose.md) | 以 `goose acp` 當子行程，讓別的應用把 goose 當 agent；可做預設好供應商與擴充的自家發行版 | GS9、GS11 |
| [AG-UI](../analysis/ag-ui.md) | 應用與 agent 之間的事件協定，已整合多個 agent 框架 | AU1、AU9 |
| [Dify](../analysis/dify.md) | 應用可發佈成 API；Agent Strategy 外掛可換掉推理迴圈 | DF6–DF7 |
| [Open WebUI](../analysis/open-webui.md) | Pipe 把自訂 agent 加進模型選單，可以不接 LLM；Open Terminal 讓它成為 agent harness 的執行層 | OW1、OW7 |
| [Codex](../analysis/codex.md) | hooks 涵蓋十多個事件，可拒絕或改寫工具呼叫 | CX7 |

## 結論

<!-- 由 chiayu 填寫 -->
