# 08 能力邊界與 API

> 狀態：骨架（依 [D-0008](../decisions/0008-capability-api.md) 建立）；每個邊界的確切簽章見 [SDK reference](../sdk/00-overview.md) · 最後更新：2026-12-07

PactUI 的擴充性來自明確的能力邊界：每一種能力都只能透過公開 API 取得，第一方介面與內建 harness 也不例外。本文件列出所有暴露的能力，之後逐項細化成 API 規格。

## 擴充點

| 擴充點 | 誰來實作 | 透過什麼接入 | 相關決策 |
|--------|----------|--------------|----------|
| 介面 | 第一方、第三方 | PactUI API、ACP agent 端 | — |
| Harness | 第一方、第三方、研究者 | Harness 規格（ACP proxy 或自建迴圈） | D-0004、D-0005 |
| Agent 來源 | 外部 agent、本地模型 | ACP client、自建迴圈的模型接口 | D-0007 |
| Worker 範本 | Team 管理者 | Team 資產 API | D-0006 |
| 執行環境 | 第一方（local、ssh、runner）、外掛 | Runner Protocol | D-0009、D-0010 |
| Theme | 第一方、社群 | Theme 套件（語意 token）；格式見 [docs/ui/README.md](../ui/wireframes.md#theme-擴充建議)、[sdk/ui §2](../sdk/ui.md#2-theme) | D-0012 |
| 介面套件 | 第一方、社群 | 套件 manifest＋Host Bridge；`kind=ui` 佔一個 rail 項目並提供左 sidebar、stage、inspector，`kind=panel` 只加 inspector 分頁；格式見 [sdk/ui §3](../sdk/ui.md#3-介面套件ui-外掛)，設計規範見 [docs/ui/design-guidelines.md](../ui/design-guidelines.md) | D-0008、D-0012 |
| 驗證提供者 | 第一方（本機、OIDC、LDAP） | Auth Provider 介面 | D-0011 |
| 儲存後端 | 第一方（SQLite、PostgreSQL、volume、S3） | Storage 介面 | D-0011 |
| Harness 模組 | 第一方、第三方 | 模組 manifest（`layer`、`provides`、`requires`、`interfaces`、`actions`） | D-0014、D-0015 |
| 觸發來源 | 第一方（排程、webhook）、外掛 | Trigger Source 介面 | D-0016 |
| 連接器 | 第一方、社群 | Connector 介面（以 MCP server 或工具形式提供） | D-0016 |
| 通知通道 | 第一方（Web Push）、外掛 | Notification Channel 介面 | D-0016 |
| 工具 | 第一方、社群 | 工具註冊（宣告 `effect`），經 `ctx.tools.run` 執行 | D-0016、D-0019、D-0023 |

## 能力清單（初稿，建議）

| 能力 | 內容 | 主要呼叫者 | 接口 |
|------|------|-----------|------|
| Scope 管理 | 建立、封存、重開 Team／Project；成員與權限 | 介面 | PactUI API |
| 工作狀態 | 讀寫目標、任務、指派、進度、產出物；訂閱變更 | 介面、harness、agent | PactUI API、MCP |
| 事件紀錄 | 寫入與查詢事件；重播 | harness、研究者 | PactUI API |
| 記憶池 | 依 scope 寫入、查詢、標記來源與過期 | harness、agent | PactUI API、MCP |
| Worker | 建立 Worker、指定職責、綁定 agent 來源與 harness、讀寫個人記憶 | 介面、harness | PactUI API |
| Harness 執行 | 註冊 harness、宣告作用層級與所需權限、啟動與停止執行 | 介面、harness | Harness 規格 |
| Agent 來源 | 註冊、安裝、登入、啟動 agent；轉送權限請求 | harness | ACP client、模型接口 |
| 沉澱 | 標記候選、去識別、審核、合併成 Team 資產新版本 | 介面、harness | 沉澱 API |
| 繼承與版本 | Project 繼承 Team 資產指定版本、升級 | 介面 | PactUI API |
| 執行環境 | 註冊、配對、檢查可用性；在環境中啟動 agent、執行指令、讀寫檔案 | harness、介面 | Runner Protocol、PactUI API |
| 外觀與介面擴充 | 註冊與選用 theme；註冊 UI 外掛的 contribution；外掛經 Host Bridge 呼叫 SDK | 介面 | Theme 套件、UI 外掛 API |
| 人的決定 | 把需要人決定的事送到介面、收回答覆 | harness | PactUI API、ACP |
| 共享狀態原語 | 共享集合、動作、通用租約、上下文貢獻、契約註冊 | harness 模組、介面、agent | PactUI API、MCP、Harness 規格 |
| 觸發器（M7.5） | 排程、入站 webhook、連接器事件、監看；重試與補跑；冪等 | 介面、harness | PactUI API |
| 通知（M7.5） | 依等級與通道送出、勿擾時段、彙整 | harness、核心 | `ctx.notify`、PactUI API |
| 預算與配額（M7.5） | Org／Team／Project／Worker／Trigger 的 token 與金額上限 | 介面 | PactUI API |
| 隱私分級 | `sensitivity: normal｜confidential`；confidential 只送往 local agent 來源 | 介面、核心 | PactUI API |
| 保留政策 | 事件類別與資料集的保留期限；墓碑事件 | 介面 | PactUI API |
| 資料集（MVP 後） | schema、批次追加、來源、查詢 | harness、agent、介面 | PactUI API、MCP |

## 待細化

- 每項能力的權限模型（哪些呼叫者在哪個 scope 可以做什麼）。
- API 形式（REST／WebSocket／gRPC）與版本策略。
- Harness 規格：自建迴圈與 ACP proxy 兩種形式共用哪些接口（[Q4](../decisions/open-questions.md#q4)）。
