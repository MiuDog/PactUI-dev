# 07 可行性評估

> 協定與競品資訊以 2026-12-07 為準。

**結論：可行，而且時機合適。** 接介面與接 agent 的協定已經存在且廣泛採用，市面上的編排工具也已證明「可切換 agent」有需求；尚未被做好的是「跨介面、跨 agent 的共享狀態與記憶」，這正是 PactUI 的定位。

## 協定現況

| 協定 | 解決什麼 | 現況 | 在 PactUI 的用途 |
|------|----------|------|-----------------|
| [ACP（Agent Client Protocol）](https://zed.dev/acp) | 編輯器／介面 ↔ agent | Zed 發起、Apache 授權；客戶端含 Zed、JetBrains、VS Code、Neovim、Emacs，agent 含 Claude Agent、Codex CLI、Gemini CLI、Copilot、Goose 等。傳輸以 stdio 為主，WebSocket／HTTP 由 2026 年 4 月成立的工作小組草擬中；v2 為預覽 | 主要對外接口：同時扮演 agent 端與 client 端 |
| [ACP Proxy Chains RFD](https://agentclientprotocol.com/rfds/proxy-chains) | 在 client 與 agent 之間插入可修改訊息的 proxy | Rust SDK 已實作 conductor 與 proxy；proxy 可注入上下文、提供 MCP 工具、過濾回應，但不能改 agent 內部系統提示 | Harness 實作方式的首選候選：harness＝一個或多個 proxy |
| MCP（Model Context Protocol） | agent ↔ 工具與資料 | 已是業界標準，交由 Agentic AI Foundation 託管；ACP 允許 client 把 MCP server 傳給 agent | 讓任何 agent 讀寫記憶池與工作狀態 |
| A2A（Agent2Agent） | 獨立 agent 之間的溝通 | 2026 年移入 Agentic AI Foundation，與 MCP 並列 | 後續：讓外部 agent 以對等身分加入 project |

## 現有產品比較

| 產品 | 做到什麼 | 缺什麼（相對 PactUI） |
|------|----------|----------------------|
| [Agor](https://raw.githubusercontent.com/preset-io/agor/main/README.md) | 網頁白板、多人即時協作、可切換 Claude Code／Codex／Gemini 等，有知識庫與排程 | 介面固定為自家白板；harness 不可替換；BSL 授權（[詳細](../analysis/agor.md)） |
| [Vibe Kanban](../analysis/vibe-kanban.md)、[Claude Squad](../analysis/claude-squad.md)、[Emdash](../analysis/emdash.md) 等 | 在 worktree 中平行跑多個 agent CLI，支援 10 到 30 多種 agent | 多數沒有共享記憶；各自單一 UI（[比較來源](https://www.augmentcode.com/tools/open-source-agent-orchestrators)） |
| [AionUi](https://github.com/iOfficeAI/AionUi) | 本機 Cowork app，20 多種 CLI agent；Team Mode 以 MCP 讓 Leader 委派 Teammates，共用任務板與信箱 | 協作狀態綁在自家 UI；harness 固定（[詳細](../analysis/aionui.md)） |
| [open-tag](https://github.com/fancyboi999/open-tag) | 自架 Slack 式人與 agent 工作區；Docker 控制面＋主機 daemon；agent 有持久記憶 | 記憶以 agent 為單位；不走 ACP；介面固定（[詳細](../analysis/open-tag.md)） |
| [AcpAgentClient](https://github.com/ClickPM/AcpAgentClient) | Flutter＋Rust 的多 agent ACP 桌面客戶端 | 只是 client，沒有共享狀態與協作；已因 ACP 實作碎片化封存（[詳細](../analysis/acp-agent-client.md)） |
| [Zed](../analysis/zed.md) 等 ACP 編輯器 | 任一 agent 接任一編輯器 | 沒有專案層的共享狀態、沒有多 agent 協作與沉澱 |
| [n8n](../analysis/n8n.md) 等自動化平台、開源自架 agent 平台（[OwnPilot](../analysis/ownpilot.md)、[Gobii](../analysis/gobii.md)） | 排程、連接器、AI agent 節點、信件分診與網頁監看都已成熟 | agent 多是一次性節點，沒有長期身分與記憶、跨 agent 共享狀態與隱私分級。PactUI 在這一類只做觸發與確定性步驟原語，不做節點編輯器，價值放在 Worker 記憶、共享狀態與決定佇列（[validation/08](../validation/08-value-assessment.md#3-差異化從哪裡來)） |

## 主要風險

| 風險 | 說明 | 緩解 |
|------|------|------|
| ACP 仍在變動、實作碎片化 | v2 為預覽、遠端傳輸未定；各家 agent 的 ACP 實作差異大，AcpAgentClient 因此封存，重要功能（子 agent、非同步任務）在私有 `_meta` 擴充裡（[詳細](../analysis/acp-agent-client.md)） | 協定閘道保持薄轉接層，內部用自己的事件模型 |
| 外部 agent 是黑盒 | proxy 只能改提示與工具，不能改 agent 內部策略，harness 的控制力有上限 | 研究者若需更深的控制，需要「自建 agent 迴圈」作為第二種 harness 形式（[Q4](../decisions/open-questions.md#q4)） |
| 記憶品質 | 共享記憶變多後會污染上下文 | 來源標記、過期與審核機制，也是沉澱流程的用意 |
| 狀態同步衝突 | 人與多個 agent 同時改同一份狀態 | 在資料模型階段決定衝突策略（[Q7](../decisions/open-questions.md#q7)） |
| 上下文控管 | 舊版 Sculpt 的經驗：harness 自行管理上下文極為複雜，底層設施缺乏通用接口 | 由核心提供有 scope 與來源標記的記憶查詢，harness 只決定「取什麼」；把 harness ↔ 核心接口寫成規格 |
| 安全 | 第三方 harness／proxy 可看到全部對話；ACP RFD 指出 WebAssembly 沙盒尚未就緒 | 待設計：harness 權限模型與沙盒 |

## 待補的可行性驗證（建議）

- 以 Rust ACP SDK 做一個最小 proxy，驗證能否把 PactUI 記憶注入 Claude Agent 與 Codex CLI 的 session。
- 驗證同一個 Project 同時從 Zed（ACP）與網頁看板讀寫時的同步延遲與衝突處理。
- 用 claude-agent-acp、codex-acp、Gemini CLI 各跑一輪完整流程（安裝、認證、工具呼叫、權限、取消、重開載入歷史），記錄 ACP 實作差異；可用 AcpAgentClient 的 [ACP 可投影內容清單](https://github.com/ClickPM/AcpAgentClient/blob/main/docs/acp-projection.md) 當檢查表。
