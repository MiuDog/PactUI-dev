# 決策紀錄

已由 chiayu 拍板的決策，一題一份檔案，編號遞增，不刪除；若決策被推翻，新增一份紀錄並把舊紀錄狀態改為「已取代」。

| 編號 | 標題 | 狀態 | 日期 |
|------|------|------|------|
| [D-0001](0001-mvp-users.md) | MVP 首要使用者為開發者＋PM | 已採用 | 2026-12-07 |
| [D-0002](0002-deployment.md) | 部署形態：本機自架（Docker） | 已採用 | 2026-12-07 |
| [D-0003](0003-open-source.md) | 先保持開源 | 已採用 | 2026-12-07 |
| [D-0004](0004-orchestration-in-harness.md) | 自進化編排策略歸在可插拔的 harness | 已採用 | 2026-12-07 |
| [D-0005](0005-harness-spans-scopes.md) | Harness 可涵蓋 Team 與 Project，工作流形態由設計者決定 | 已採用 | 2026-12-07 |
| [D-0006](0006-worker.md) | 長期 agent 稱為 Worker | 已採用 | 2026-12-07 |
| [D-0007](0007-local-models.md) | MVP 支援本地模型（Ollama） | 已採用 | 2026-12-07 |
| [D-0008](0008-capability-api.md) | 定義所有暴露能力的邊界並設計 API | 已採用 | 2026-12-07 |
| [D-0009](0009-host-runner.md) | 主機放一個 Host Runner | 已採用 | 2026-12-07 |
| [D-0010](0010-execution-environments.md) | 連接 SSH 遠端與各種可用運算資源（執行環境） | 已採用 | 2026-12-07 |
| [D-0011](0011-deployment-profiles.md) | 三種部署模式，同一個伺服器映像 | 已採用 | 2026-12-07 |
| [D-0012](0012-frontend.md) | 前端用 React＋TypeScript，行動端先做 PWA | 已採用 | 2026-12-07 |
| [D-0013](0013-product-modes.md) | Personal 與 Team 兩大產品模式 | 已採用 | 2026-12-07 |
| [D-0014](0014-whiteboard-and-bounty-are-harness.md) | 白板與懸賞都屬於 harness，核心只提供共享狀態原語 | 已採用 | 2026-12-07 |
| [D-0015](0015-harness-modules-and-contracts.md) | harness 分層組合、以契約綁定介面；Project 預設不裝任何模組 | 已採用 | 2026-12-07 |
| [D-0016](0016-triggers-m7-5.md) | 系統發起的工作：M7.5 自動化基礎，MVP 預留接口 | 已採用 | 2026-12-07 |
| [D-0017](0017-dataset.md) | 資料集列為核心實體，MVP 後實作 | 已採用 | 2026-12-07 |
| [D-0018](0018-vibe-coder-first.md) | vibe coder 為第一個驗證情境，F-36 提前到 M4 | 已採用 | 2026-12-07 |
| [D-0019](0019-external-effects.md) | 對外動作必經人，是 harness 不能覆寫的不變式 | 已採用 | 2026-12-07 |
| [D-0020](0020-external-sessions.md) | 外部 session 以 session 範圍 MCP token 接入 | 已採用 | 2026-12-07 |
| [D-0021](0021-workspace-isolation.md) | 工作區隔離：isolation project｜run | 已採用 | 2026-12-07 |
| [D-0022](0022-bounty-reward.md) | 懸賞獎勵語意屬於 builtin.bounty 模組，信譽延後 | 已採用 | 2026-12-07 |
| [D-0023](0023-harness-no-network.md) | harness 沙盒不開放網路 | 已採用 | 2026-12-07 |
| [D-0024](0024-high-risk-out-of-scope.md) | 高風險自動化列入範圍外 | 已採用 | 2026-12-07 |

## 範本

```markdown
# D-XXXX 標題

- 狀態：已採用／已取代（由 D-YYYY）
- 日期：YYYY-MM-DD
- 對應問題：QX

## 背景
## 決定
## 理由
## 影響
```
