# PactUI 規劃書（MVP）

> 版本：v0.1（草案） · 日期：2026-12-07 · 依據：[構想文件](../README.md) 與決策 D-0001 至 D-0013

本規劃書把構想文件轉成可實作、可驗收的規格：涵蓋 MVP 的所有功能、對外契約（API、協定、資料模型、harness 規格），以及每項功能的驗收條件。構想文件回答「為什麼、做什麼」，本規劃書回答「做成什麼樣子、怎麼算完成」。

## 文件結構

| # | 文件 | 內容 |
|---|------|------|
| 01 | [系統總覽與部署](01-system-overview.md) | 元件、部署拓撲、執行流程 |
| 02 | [資料模型與事件](02-data-model.md) | 實體、欄位、事件型別、投影、ID 與版本規則 |
| 03 | [PactUI API](03-api.md) | REST 資源、WebSocket 訂閱、錯誤、驗證、版本 |
| 04 | [協定契約](04-protocols.md) | ACP agent 端、ACP client 端、MCP server、Host Runner 協定 |
| 05 | [Harness 規格](05-harness-spec.md) | Manifest、生命週期、Hook、兩種形式、Ollama 迴圈、內建 harness |
| 06 | [功能規格與驗收條件](06-features.md) | 全部 MVP 功能（F-xx），每項附驗收條件 |
| 07 | [非功能需求、安全與權限](07-nfr-security.md) | 效能、可靠性、權限矩陣、憑證、稽核 |
| 08 | [里程碑與端到端驗收](08-milestones.md) | 里程碑切分、E2E 驗收情境、測試策略 |

開發者向的 API 與 SDK 完整參考見 [sdk/](../sdk/README.md)；本規劃書定義「做什麼、怎麼驗收」，SDK reference 定義「每個邊界的確切簽章與實作要點」。

## 假設

以下待決問題尚未拍板，規劃書暫採建議值。推翻任一項時，依「影響」欄修訂對應章節。

| 編號 | 假設 | 來源 | 影響章節 |
|------|------|------|----------|
| A-2 | 分層同步：結構化狀態採**事件溯源**（append-only 事件日誌為真相來源，查詢用投影）；長文字採 CRDT（Yjs）共同編輯，編輯結束寫成事件；執行中的工作採租約（D-0013） | Q7 | 02、03 |
| A-4 | Harness 兩種形式（ACP proxy、自建迴圈）共用同一份 harness 規格 | Q4 | 05 |
| A-5 | Project 資料與憑證必定隔離；執行環境預設為獨立目錄或 git worktree，容器隔離為選配（MVP 不做） | Q5 | 01、07 |
| A-6 | 沉澱一律需要人工審核 | Q6 | 06 |
| A-7 | 授權 Apache-2.0；不直接沿用 GPL 或 fair-code 程式碼 | Q12 | — |
| A-8 | 不沿用舊版資料格式 | Q9 | 02 |
| A-9 | 執行環境：MVP 做 `local`＋`ssh`；遠端 Runner（Colab 等）協定先定好，實作放 MVP 之後 | Q18 | 01、04、06、08 |

## 規格用語

- **必須（MUST）**、**應該（SHOULD）**、**可以（MAY）**：依 RFC 2119 語意。
- 功能編號 `F-xx`、驗收條件編號 `F-xx.AC-n`、E2E 情境 `E2E-n`。
- 所有時間為 UTC、ISO 8601；所有 ID 為帶前綴的 ULID（見 [02](02-data-model.md#id-規則)）。

## 參照的外部協定版本

| 協定 | 目標版本 | 備註 |
|------|----------|------|
| ACP | v1（穩定版，`protocolVersion: 1`） | v2 為預覽；閘道以轉接層隔離，v2 定案後新增轉接 |
| MCP | 撰寫時的最新穩定版 | Streamable HTTP 傳輸 |
| Ollama | `/api/chat`（含 tools、stream） | 本地模型推理 |
