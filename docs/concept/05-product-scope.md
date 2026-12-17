# 05 產品範圍

PactUI 自己做「狀態、記憶、協定、harness 執行框架」，不做模型、不做 agent 本體、不重做編輯器。

MVP 首要使用者已決定為開發者與 PM 一起（[D-0001](../decisions/0001-mvp-users.md)）；其餘切法待 chiayu 確認。

## 範圍內：MVP（第一個可用版本）

- 工作狀態與記憶池的資料模型、儲存與即時同步，含 Team／Project 兩層 scope 與隔離。
- 協定閘道：
  - ACP agent 端（讓 Zed 等編輯器把 PactUI 當 agent 用）
  - ACP client 端（讓 PactUI 驅動外部 ACP agent）
  - MCP server（讓任何 agent 讀寫記憶與狀態）
- **能力邊界與 API 規格**：定義所有暴露能力的邊界並設計 API，第一方介面與內建 harness 也只透過它運作（[D-0008](../decisions/0008-capability-api.md)、[08](08-capabilities-api.md)）。
- Worker：建立長期 Worker、指定職責、綁定 agent 來源與 harness（[D-0006](../decisions/0006-worker.md)）。
- Harness 執行框架（同時支援 ACP proxy 與自建 agent 迴圈）與兩個內建 harness：「單 agent 高專注」與「多角色協作」。
- 第一方介面一個：PM 用的看板＋聊天網頁介面。
- 第一個驗證情境：vibe coder 同時管理約 12 個 session（[D-0018](../decisions/0018-vibe-coder-first.md)）；共享狀態原語與 `builtin.whiteboard`、`builtin.bounty` 模組在 M4 交付；外部 session 接入（[D-0020](../decisions/0020-external-sessions.md)）；每 Run worktree（[D-0021](../decisions/0021-workspace-isolation.md)）。
- 對外動作必經人（[D-0019](../decisions/0019-external-effects.md)）。
- 接入三類 agent 來源：Claude Agent、Codex CLI（經 ACP），以及 Ollama 本地模型（經自建迴圈，[D-0007](../decisions/0007-local-models.md)）。
- 手動沉澱流程：標記、審核、合併到 Team。
- 執行環境：本機與 SSH 遠端（[D-0010](../decisions/0010-execution-environments.md)；範圍待 [Q18](../decisions/open-questions.md#q18) 確認）。

## 範圍內：後續版本

- 研究者 SDK（Python／TypeScript）：程式化建立 project、替換 harness、重播與評估。
- 自動沉澱提案、Team 資產版本升級流程。
- 更多第一方介面（時間軸、目標樹、研究儀表板）；開放第三方外掛（API 邊界在 MVP 先定好）。
- 自進化編排策略的 harness（評估節點、督察 agent 調整 SOP），以及評估是否 adapt n8n 開源核心（[D-0004](../decisions/0004-orchestration-in-harness.md)）。
- 遠端 Runner：Colab、雲端 VM 等可用運算資源（D-0010）。
- A2A 接口：讓外部組織的 agent 以對等身分參與 project。
- 遠端多人協作、權限與稽核。
- **M7.5 自動化基礎**（[D-0016](../decisions/0016-triggers-m7-5.md)）：觸發器與排程、確定性步驟、通知路由、連接器框架與 OAuth、預算與配額、對外動作政策。MVP 先預留接口。
- 資料集（[D-0017](../decisions/0017-dataset.md)）。
- 瀏覽器執行環境。
- 依完成率累積的 agent／Worker 信譽（[D-0022](../decisions/0022-bounty-reward.md)）。

## 範圍外

- 自訓或託管模型；PactUI 只接 agent，不提供推理。
- 自製編輯器或 IDE；開發者端靠 ACP 接既有編輯器。
- 重寫各家 agent 的工具迴圈；外部 agent 視為黑盒，只透過協定互動。
- 舊版程式碼與構想的遷移（構想定稿後另案處理）。
- 計費、市集、企業 SSO 等商業化功能（已決定先保持開源，見 [D-0003](../decisions/0003-open-source.md)）。
- 高風險自動化（[D-0024](../decisions/0024-high-risk-out-of-scope.md)）：自動交易下單、醫療診斷、法律意見的最終判斷、繞過網站存取限制的爬取。PactUI 只提供提醒、分析與草稿，由人執行最終行動；官方擴充上架規範同步此條。
- 節點式工作流編輯器（[D-0004](../decisions/0004-orchestration-in-harness.md)；自動化只提供觸發與確定性步驟原語）。

## 受待決問題影響的部分

- 部署形態已決定為 Docker 自架（[D-0002](../decisions/0002-deployment.md)），因此 MVP 含一個常駐容器服務；主機端放 Host Runner（[D-0009](../decisions/0009-host-runner.md)）。
- Harness 形式（[Q4](../decisions/open-questions.md#q4)）：D-0007 已讓自建迴圈進入 MVP，Q4 只剩兩種形式如何共用規格。
