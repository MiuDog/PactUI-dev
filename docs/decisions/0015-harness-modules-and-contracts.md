# D-0015 harness 分層組合、以契約綁定介面；Project 預設不裝任何模組

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q30（harness 與工作介面的綁定）
- 分析：[analysis/01](../analysis/01-harness-interface-binding.md)
- 前置：[D-0014](0014-whiteboard-and-bounty-are-harness.md)

## 背景

白板屬於 harness，而編輯器（ACP）和 CLI session 無法顯示白板，所以單一 harness 無法應付所有工作介面。

## 決定

chiayu：「一律採用建議」「專案預設沒裝任何東西，只有核心底層能力」。

1. **分層組合。** 一個 Run 實際使用的 harness 由三層模組組合而成：
   - 上下文層，例如 `builtin.whiteboard`。
   - 指揮流程層，例如 `builtin.bounty`、`builtin.trio`。
   - 迴圈層，例如 `builtin.focus`、Ollama loop。

   上下文層與指揮流程層可以掛在 Project 或 Team 上，讓多個 Run 共用。
2. **以契約綁定。** harness 模組宣告 `provides`（共享集合、記錄類型、契約）、`interfaces`（各介面的適配程度與必需介面）和 `actions`；UI 套件宣告 `requires`。兩者只透過核心的共享狀態與動作溝通。
3. **核心原語。** 核心提供共享集合（Collection／Record）、動作（Action）、通用租約、上下文貢獻（`onBuildContext`）和契約註冊。
4. **跨介面一致。** 狀態只有一份（事件日誌）；寫入只走一條路（動作）；讀取只有一種模型（投影加 `seq` 增量）。
5. **誰設定 Project 層模組。** Personal 模式是使用者本人。Team 模式是 Project lead；Team maintainer 可以設定 Team 的預設模組組合，供新 Project 選用。
6. **Project 預設不裝任何模組。** 新建的 Project 只有核心底層能力：任務、記憶、決策、產出物、事件、租約、在線狀態等。白板、懸賞與任何流程都要另外安裝。

## 沒有安裝模組時的行為

- **Run**：沒有迴圈層模組時，核心直接連接 agent（直通）。agent 只拿到核心的 MCP 工具，prompt 由核心預設組裝（目標、任務、相關記憶）。
- **Inspector**：只顯示選中對象的詳情。要等某個模組提供了 `context.board@1`，白板分頁才會出現，並固定在第一個。
- 安裝與移除都寫成事件（`project.module_installed`／`project.module_removed`）。移除模組不刪除它的記錄；記錄保留，並以唯讀方式顯示。

## 影響

- [D-0014](0014-whiteboard-and-bounty-are-harness.md) 中「每個 Project 預設安裝白板」一句作廢。
- 規格中標示「依 Q30 建議」的欄位與原語轉為正式內容：[spec/02](../spec/02-data-model.md)、[spec/04](../spec/04-protocols.md)、[spec/05](../spec/05-harness-spec.md)、[spec/06 F-36](../spec/06-features.md)、[sdk/harness](../sdk/harness.md)、[sdk/ui](../sdk/ui.md)、[sdk/collaboration](../sdk/collaboration.md)、[sdk/mcp](../sdk/mcp.md)。
- 新增 F-37「Project 模組管理」。
