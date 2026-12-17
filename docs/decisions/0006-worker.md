# D-0006 長期 agent 稱為「Worker」，是比 agent 更高層的角色

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q15

## 背景

前身 [Panergo](../prior-art/legacy/panergo.md) 主張「每個 agent 具有長期責任，不是可定期更迭的 chat」，初稿則把 agent 當成可替換的黑盒。

## 決定

需要長期存在、負有責任的 agent 時，稱為 **Worker**。Worker 是比 agent 更高層的角色。

## 定義（建議，依此決定展開）

- Worker 有身分、職責範圍、個人記憶與工作歷史，屬於某個 Team 或 Project。
- Worker 底下實際執行的 agent 來源與 harness 可以替換；換掉後 Worker 的身分、職責與記憶不變。
- 也可以不經 Worker，直接以 harness × agent 來源跑一次性的任務。

## 影響

- [02 核心概念](../concept/02-concepts.md) 新增 Worker，組合單位改寫。
- D-0005 的工作流形態以 Worker 為單位描述。
