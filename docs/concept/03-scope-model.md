# 03 Team 與 Project 兩層 Scope

Team 是長期累積能力的資產層，Project 是為單一目標服務且彼此完全隔離的執行單位。一個 Team 底下有多個 Project；資訊只能「由上而下繼承」與「經審核由下而上沉澱」，Project 之間沒有橫向通道。

## 兩層比較

| 項目 | Team 層 | Project 層 |
|------|---------|-----------|
| 目的 | 沉澱大量子專案的能力與優化 | 針對單一長／短期目標，可持續服務 |
| 存放內容 | harness 範本（含泛用 SOP）、Worker 範本、技能、角色定義、通用知識、協作慣例、評估基準、成員與憑證政策 | 目標、任務、session、產出物、專案記憶、Project 內的 Worker、專案專用設定 |
| 生命週期 | 長期存在 | 建立 → 運行 → 結案（封存），可重開 |
| 對 Project 的影響 | 提供預設值；Project 建立時「繼承」指定版本 | 可覆寫繼承來的設定，不影響 Team 與其他 Project |

## 隔離機制（建議）

- **資料隔離**：每個 Project 的工作狀態與記憶有獨立命名空間；agent 在 Project A 的 session 讀不到 Project B 的任何東西，只看得到自己 Project 與所屬 Team 的共享層。
- **執行隔離**：每個 Project 有獨立的工作目錄（或 git worktree）、獨立的工具與 MCP 授權清單、獨立的憑證映射。
- **版本鎖定**：Project 繼承 Team 資產時記下版本；Team 資產更新不自動波及運行中的 Project，由 Project 主動升級，以確保長期專案穩定。

隔離要做到哪一層仍待決，見 [Q5](../decisions/open-questions.md#q5)。

## 沉澱機制（Promotion，建議）

1. Project 內的記憶、harness 調整或技能被標記為「候選沉澱」，可由人手動標記，或由 harness 在結案回顧時提議。
2. 系統自動去除專案專屬資訊（路徑、客戶名、憑證），並附上來源與效果證據（例如評估分數變化）。
3. Team 管理者審核後合併為 Team 資產的新版本；沉澱紀錄可追溯到來源 Project，但不暴露其內容。
4. 其他 Project 在下次升級時取得新版本。

這個流程讓「完全隔離」與「能力累積」不衝突：知識只在經過去識別與審核後才離開 Project。是否一律人工審核待決，見 [Q6](../decisions/open-questions.md#q6)。

## Harness 與 scope

Harness 可以同時涵蓋 Team 與 Project（[D-0005](../decisions/0005-harness-spans-scopes.md)）。實際上，harness 由模組分層組合：上下文層與指揮流程層模組可以裝在 Project（或 Team）上，由該 scope 底下的所有 Run 共用；迴圈層模組屬於單一 Run。Project 預設不裝任何模組；Personal 模式由使用者本人安裝，Team 模式由 Project lead 安裝，Team maintainer 可以提供預設組合（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）。工作流形態由 harness 設計者決定，常見三種：

1. 單一 Worker 執行任務的編排（Project 內）
2. 單一 Project 中，指揮者指揮不同 Worker 的編排（Project 內）
3. 沉澱到 Team 的泛用流程（Team 資產，由 Project 繼承執行）

不論哪一種，隔離規則不變：在 Project 內執行時只能讀寫該 Project 與所屬 Team 的共享層，寫回 Team 一律走沉澱流程。自進化的編排策略（[D-0004](../decisions/0004-orchestration-in-harness.md)）也是這樣把改良後的 SOP 送回 Team。

Worker 屬於 Team 或 Project（[D-0006](../decisions/0006-worker.md)）；Team 層的 Worker 範本可被 Project 繼承。

## 相關待決問題

- [Q3](../decisions/open-questions.md#q3)：Team 是人的團隊，還是資產庫容器？
- [Q5](../decisions/open-questions.md#q5)：隔離程度
- [Q6](../decisions/open-questions.md#q6)：沉澱審核
