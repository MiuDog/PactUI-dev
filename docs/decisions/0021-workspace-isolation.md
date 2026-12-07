# D-0021 工作區隔離：isolation project｜run

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q26（待審清單 V6）
- 依據：[validation/09](../validation/09-recommendations.md)、[待審清單](../review/validation-review.md)

## 決定

- workspace 新增 `isolation: project | run`。
- 新建 Project 預設為 `project`，也就是維持現狀。vibe coder 範本預設為 `run`，每個 Run 自動建立一個 worktree（F-45）。
- Task 和懸賞可以宣告 `paths`，認領時檢查是否與其他工作重疊。
- 範本只是建立 Project 時的選項。Project 預設仍然不裝任何模組（[D-0015](0015-harness-modules-and-contracts.md)）。
