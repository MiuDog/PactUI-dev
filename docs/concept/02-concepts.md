# 02 核心概念與名詞

PactUI 由七個概念組成，其中「工作狀態」、「記憶池」與「Worker」的身分與記憶由 PactUI 擁有，其餘都是可替換的外掛。英文名稱用於程式與協定。

## 七個核心概念

| 概念 | 定義 | 由誰擁有 | 舉例 |
|------|------|----------|------|
| 工作狀態（Workspace State） | 結構化、可即時同步的當下狀態：目標、任務、指派、進度、產出物、session 與事件紀錄 | PactUI 核心 | 任務卡、某 agent 正在跑的 session、待審核的 PR |
| 記憶池（Memory Pool） | 跨 session 留存的知識：決策、慣例、技能、摘要、教訓；有 scope 與來源標記 | PactUI 核心 | 「本專案 API 一律用 snake_case」、一份 runbook |
| 介面（Interface） | 讀寫工作狀態與記憶的任何前端 | 外掛（第一方或第三方） | 看板、聊天、Zed／JetBrains 經 ACP、CLI |
| Agent 來源（Agent Source） | 實際執行推理與工具呼叫的 agent | 外部 | Claude Agent、Codex CLI、Gemini CLI、自製 agent |
| Worker | 長期存在、負有責任的角色，比 agent 更高層：有身分、職責範圍、個人記憶與工作歷史；底下的 agent 來源與 harness 可替換（[D-0006](../decisions/0006-worker.md)） | 身分與記憶由 PactUI 核心擁有 | 「後端開發 Worker」、「審查 Worker」 |
| Harness | 決定 agent 怎麼工作的策略層：角色、提示組裝、流程與編排、工具權限、記憶讀寫策略、評估點；可涵蓋 Worker、Project、Team 層級，也包含自進化的編排策略（[D-0004](../decisions/0004-orchestration-in-harness.md)、[D-0005](../decisions/0005-harness-spans-scopes.md)） | 外掛，可版本化 | 「PM＋開發＋審查」三角色流程、單 agent 高專注模式、會依評估調整 SOP 的編排策略 |
| 協定閘道（Protocol Gateway） | PactUI 對外的標準接口，把協定訊息轉成對工作狀態與記憶的操作 | PactUI 核心 | ACP agent 端、ACP client 端、MCP server、SDK |

## 組合單位

一次執行＝**介面 × harness 組合 × agent 來源**，綁在某個 scope（Team 或 Project）底下。換掉任何一個，工作狀態與記憶都不變。

harness 組合由三層模組組成：上下文層、指揮流程層、迴圈層。上下文層和指揮流程層可以掛在 Project 或 Team 上，讓多個 Run 共用；迴圈層屬於單一 Run。模組與 UI 之間以契約綁定，所以同一份工作可以從桌面、行動版、編輯器或 CLI 介面進入，介面能力不足時由模組降級（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）。Project 預設不裝任何模組，只有核心底層能力。

若工作需要長期責任，就由 **Worker** 承擔：Worker ＝ 身分＋職責＋記憶，執行時再搭配某個 harness 與 agent 來源。換掉 harness 或 agent 來源，Worker 的身分、職責與記憶不變。

## 名詞表

| 名詞 | 說明 | 參見 |
|------|------|------|
| Org | 公司或個人的最上層容器 | [D-0011](../decisions/0011-deployment-profiles.md) |
| Personal 模式／Team 模式 | 產品模式；Team 模式支援多人 × 多 Worker、嚴格協作與權限 | [D-0013](../decisions/0013-product-modes.md) |
| Team | Org 底下的團隊（例如部門）：人類成員 × Worker 的集合，也是長期累積能力的資產層；底下有多個 Project。注意：不等於「多 agent 協作」 | [03](03-scope-model.md)、[D-0013](../decisions/0013-product-modes.md) |
| Project | 為單一目標服務、彼此完全隔離的執行單位 | [03](03-scope-model.md) |
| Scope | 狀態與記憶的歸屬範圍，分 Team 與 Project 兩層 | [03](03-scope-model.md) |
| 繼承（Inherit） | Project 建立時取用 Team 資產的指定版本 | [03](03-scope-model.md) |
| 沉澱（Promotion） | Project 內的知識經去識別與審核後併入 Team | [03](03-scope-model.md) |
| ACP | Agent Client Protocol，編輯器／介面與 agent 之間的協定 | [07](07-feasibility.md) |
| MCP | Model Context Protocol，agent 與工具、資料之間的協定 | [07](07-feasibility.md) |
| A2A | Agent2Agent，獨立 agent 之間的協定 | [07](07-feasibility.md) |
| Worker | 長期存在的角色，比 agent 更高層 | [D-0006](../decisions/0006-worker.md) |
| 指揮者 | 在 Project 內編排多個 Worker 的角色，由 harness 定義 | [D-0005](../decisions/0005-harness-spans-scopes.md) |
| SOP／工作流 | harness 的一種設計，可在 Worker、Project 或 Team 層級；可沉澱為 Team 資產 | [D-0004](../decisions/0004-orchestration-in-harness.md) |
| 執行環境（Execution Environment） | agent、工具、終端機、檔案操作實際發生的地方：本機、SSH 遠端、遠端 Runner（如 Colab） | [D-0010](../decisions/0010-execution-environments.md) |
| Host Runner | 裝在使用者主機上的小程式，驅動本機與 SSH 執行環境，並轉接編輯器 ACP | [D-0009](../decisions/0009-host-runner.md) |
| Inspector | 桌面四區殼層的右側區域（原稱右 sidebar）：顯示選中對象的詳情與上下文，並承載共享上下文白板 | [sdk/ui](../sdk/ui.md#1-版面shell) |
| 共享上下文白板（Whiteboard） | harness 的上下文層模組（`builtin.whiteboard`），掛在 Project 上，是所有 agent 與人共用的上下文板；需另外安裝；裝了之後 inspector 第一個分頁顯示它 | [D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md) |
| 懸賞（Bounty） | harness 的指揮流程層模組（`builtin.bounty`）：工作張貼在白板上，由 agent 自行認領，而不是由上層指派 | [D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md) |
| 指揮流程 | harness 決定工作如何分派的那一層，例如由上而下指派（`builtin.trio`）或自主認領（`builtin.bounty`） | [D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md) |
| 共享集合（Collection） | 核心原語：由 harness 模組擁有、帶 scope 和 schema、存進事件日誌的記錄集合；白板項目就是一種記錄 | [D-0015](../decisions/0015-harness-modules-and-contracts.md) |
| 模組（Harness module） | harness 的組成單位，分上下文、指揮流程、迴圈三層；以 `provides`／`requires` 契約與 UI 綁定 | [D-0015](../decisions/0015-harness-modules-and-contracts.md) |
| 動作（Action） | 核心原語：harness 模組宣告的操作；UI 按鈕、REST、agent 工具都呼叫同一個動作 | [D-0015](../decisions/0015-harness-modules-and-contracts.md) |
| 觸發器（Trigger） | 由系統發起工作的來源：排程、入站 webhook、連接器事件、監看。只建立 Run，不執行 agent；觸發來源是擴充點 | [D-0016](../decisions/0016-triggers-m7-5.md) |
| 監看狀態（Watch State） | 觸發器或連接器的小型游標與快照（`cursor`、`lastHash`、有上限的 `seenIds`），用來判斷「與上次相比有沒有新東西」 | [D-0016](../decisions/0016-triggers-m7-5.md) |
| 確定性步驟（Tool Step） | harness 以 `ctx.tools.run` 在執行環境或連接器中執行已註冊的工具或腳本，不開 agent session | [D-0016](../decisions/0016-triggers-m7-5.md)、[D-0023](../decisions/0023-harness-no-network.md) |
| 連接器（Connector） | 對外部服務（信箱、日曆、API）的已授權連線；伺服器負責 OAuth 與 token 更新，以 MCP 或工具形式提供給 agent 與 harness | [D-0016](../decisions/0016-triggers-m7-5.md) |
| 通知路由 | 依等級（info、digest、important、urgent）、通道、勿擾時段與彙整頻率送出通知；通道是擴充點 | [D-0016](../decisions/0016-triggers-m7-5.md) |
| 資料集（Dataset） | 持續累積的結構化資料；資料列不進事件日誌，每列帶來源 | [D-0017](../decisions/0017-dataset.md) |
| 外部 session | 使用者自己開的 CLI 或編輯器 session，以 session 範圍的 MCP token 接入某個 Project | [D-0020](../decisions/0020-external-sessions.md) |
| 對外動作 | 宣告 `effect: external` 的工具或連接器動作，例如寄信、發文、付款；預設必須經人核准，harness 無法覆寫 | [D-0019](../decisions/0019-external-effects.md) |
| ACP proxy | 插在 client 與 agent 之間、可修改訊息的元件；harness 實作的首選候選 | [06](06-architecture.md) |
