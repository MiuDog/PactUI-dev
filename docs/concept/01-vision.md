# 01 問題陳述與核心理念

> 狀態：草稿 · 最後更新：2026-12-07

## 核心主張

工作狀態與記憶屬於使用者，而不屬於任何一個介面或 agent 服務。

對外的一句話：**PactUI 是人與多個 agent 長期共用的工作記憶與分工機制。**

現成產品把三件事綁在一起賣：介面、agent（模型與工具迴圈）、以及驅動 agent 的 harness（提示、角色、流程、記憶策略）。使用者換介面就丟失上下文，換 agent 就得換整套工作方式。

## 現況的三個綁定

- **介面綁定**：Claude Code、Cursor、Codex 等各有自己的 UI 與 session 格式，對話與決策記錄留在各自產品內。
- **Agent 綁定**：多數編排工具（Agor、Vibe Kanban、Claude Squad 等）雖可切換 agent CLI，但記憶與狀態仍是各工具私有，沒有跨工具的共享格式。
- **Harness 綁定**：角色分工、審核流程、記憶策略寫死在產品裡，使用者無法替換或實驗。

## PactUI 的四個理念

1. **共享工作狀態與記憶池是唯一真相來源。** 任務、決策、產出物、對話摘要與長期知識都存在 PactUI，任何介面與 agent 都讀寫同一份。
2. **介面可插拔。** 看板、聊天、IDE、終端機、文件都只是同一份狀態的不同視圖；使用者依角色與習慣選用。
3. **Agent 來源與 harness 自選。** agent 可來自 Claude、Codex、Gemini、本地模型或自製 agent；harness 是可替換的獨立元件，也可以為某個介面專門設計。
4. **以開放協定對外。** PactUI 提供 ACP（Agent Client Protocol）等標準接口，讓既有編輯器與 agent 不用改寫即可接入，工作方式不受限於單一服務。

## 從前作延續的主張

以下來自前身 [Panergo](prior-art/legacy/panergo.md)：

- **共享 context，而不是塞滿上下文**：主流服務注重單一對話的上下文，PactUI 注重人與多個 agent 共享同一份 context。這與理念 1 一致。
- **長期責任由 Worker 承擔**，不是可定期更迭的 chat；Worker 底下的 agent 來源與 harness 仍可替換（[D-0006](decisions/0006-worker.md)）。
- **小核心＋擴充**：現階段的重點是定義好所有暴露能力的邊界並設計 API（[D-0008](decisions/0008-capability-api.md)）。

## 相關文件

- 名詞定義：[02-concepts.md](02-concepts.md)
- 協定與競品現況：[07-feasibility.md](07-feasibility.md)
