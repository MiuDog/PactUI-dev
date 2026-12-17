# 待決問題

> 最後更新：2026-12-07

以下問題會改變範圍或架構，需要 chiayu 定奪。每題附撰寫者的建議。拍板後依 [README 維護規則](README.md#維護規則) 移到「已決定」並新增決策紀錄。

## 未決

### Q4
**Harness 的實作形式：以 ACP proxy 為主，還是 PactUI 自建 agent 迴圈，或兩者並存？**
- 建議：兩者並存。MVP 先做 proxy（包裝外部 agent），研究者需要的深層控制放後續。
- 補充（2026-12-07）：舊版 [Sculpt](prior-art/legacy/sculpt.md) 就是自建迴圈形式的開發 harness。MVP 已決定支援 Ollama（[D-0007](decisions/0007-local-models.md)），本地模型多半沒有 ACP agent 可包，所以自建迴圈要提前到 MVP。
- 更新後建議：兩種形式都進 MVP，共用同一份 harness 規格。ACP proxy 用來包外部 agent（Claude Agent、Codex CLI），自建迴圈用來驅動 Ollama；自進化編排策略（D-0004）也建在這份規格上。
- 影響：[06 架構](06-architecture.md)、[07 可行性](07-feasibility.md)。

### Q5
**Project「完全隔離」的程度：只到資料層，還是連執行環境（容器、憑證）都要分開？**
- 建議：資料與憑證必分開；執行環境預設用獨立目錄，容器為選配。
- 影響：[03 Scope](03-scope-model.md)。

### Q6
**沉澱是否一律需要人工審核？**
- 建議：是，防止專案專屬資訊外洩與記憶污染。
- 影響：[03 Scope](03-scope-model.md)。

### Q7
**共享狀態的衝突策略：事件溯源（append-only log）還是 CRDT？**
- 建議：事件溯源，同時提供稽核與研究重播所需的完整歷史。
- 更新（2026-12-07）：Team 模式需要多人即時協作（[D-0013](decisions/0013-product-modes.md)），建議改為分層：結構化狀態用事件溯源、長文字用 CRDT（Yjs）並在編輯結束時寫成事件、執行中的工作用租約。待 chiayu 確認。
- 影響：[06 架構](06-architecture.md) 的核心資料模型。

### Q9
**舊版構想中有哪些已確定、不可推翻的決策（技術棧、名詞、資料格式）？**
- 現況（2026-12-07）：舊版為 Orkist、Sculpt、Panergo 三個專案，chiayu 已說明，見 [prior-art/](prior-art/README.md)；衍生問題 Q13–Q17 已決定。線上參考專案 AcpAgentClient、AionUi、open-tag 已分析，各文件末尾的落差待討論。
- 尚待確認：舊版是否有已定的技術棧、名詞或資料格式必須沿用（例如 Panergo 的資料模型）。

### Q12
**開源授權要用哪一種？**（由 D-0003 帶出）
- 選項：寬鬆授權（Apache-2.0、MIT）方便他人整合與二次開發；copyleft（GPL、AGPL）確保衍生版本也開源。
- 建議：Apache-2.0。與 ACP、AionUi、open-tag 相同，對想接入 PactUI 的介面與 harness 開發者最友善；代價是不能直接沿用 GPL 的 AcpAgentClient 程式碼。
- 注意：D-0004 提到日後可能 adapt n8n，但 n8n 採 Sustainable Use License（fair-code，非 OSI 開源），不論 PactUI 選哪種開源授權都可能無法直接沿用其程式碼。
### Q18
**執行環境（D-0010）在 MVP 做到哪裡？**
- 背景：chiayu 要求能連接 SSH 遠端與 Colab 等運算資源。三種接法的工作量與風險不同：`ssh` 由 Host Runner 代理、不需對外開放；`runner`（含 Colab）需要 PactUI 能被遠端連到。
- 建議：MVP 做 `local`＋`ssh`（P1）；`runner` 協定在 MVP 定好，Colab 等遠端 Runner 放在 MVP 之後的第一個版本，因為 Colab 執行階段會被回收（約 12 小時上限），且需要使用者自備通道。
- 影響：[spec/06 F-26](spec/06-features.md#f-26-執行環境ssh遠端與可用資源)、[spec/08 里程碑](spec/08-milestones.md)。

## 已決定

| # | 問題 | 決定 | 日期 | 紀錄 |
|---|------|------|------|------|
| Q1 | 部署形態 | 本機自架（Docker） | 2026-12-07 | [D-0002](decisions/0002-deployment.md) |
| Q2 | MVP 的首要使用者是哪一類？ | 開發者＋PM 一起 | 2026-12-07 | [D-0001](decisions/0001-mvp-users.md) |
| Q8 | 開源與商業模式 | 先保持開源；授權待定（Q12） | 2026-12-07 | [D-0003](decisions/0003-open-source.md) |
| Q13 | 工作流如何進入 PactUI | 自進化編排策略屬於可插拔的 harness；n8n 開源核心的 adapt 留待之後 | 2026-12-07 | [D-0004](decisions/0004-orchestration-in-harness.md) |
| Q14 | 工作流與 Project 生命週期 | Harness 可涵蓋 Team 與 Project；工作流形態由 harness 設計者決定 | 2026-12-07 | [D-0005](decisions/0005-harness-spans-scopes.md) |
| Q15 | Agent 是否為長期成員 | 長期 agent 稱為 Worker，是比 agent 更高層的角色 | 2026-12-07 | [D-0006](decisions/0006-worker.md) |
| Q16 | MVP 是否支援本地模型 | 要，底層需要豐富全面的能力 | 2026-12-07 | [D-0007](decisions/0007-local-models.md) |
| Q10、Q11 | 編輯器與 agent 如何接上容器 | 主機放一個 Host Runner | 2026-12-07 | [D-0009](decisions/0009-host-runner.md) |
| （新需求） | 連接 SSH 遠端與可用運算資源 | 採用；新增「執行環境」概念 | 2026-12-07 | [D-0010](decisions/0010-execution-environments.md) |
| （新需求） | 三種部署模式 | 同一個伺服器映像＋三種設定檔；Runner 主動往外連 | 2026-12-07 | [D-0011](decisions/0011-deployment-profiles.md) |
| Q19 | 前端框架 | React＋TypeScript，行動端先做 PWA | 2026-12-07 | [D-0012](decisions/0012-frontend.md) |
| Q3 | Team 的意義 | 人 × Worker 的團隊＋資產庫；Personal／Team 兩大產品模式 | 2026-12-07 | [D-0013](decisions/0013-product-modes.md) |
| Q29 | 高風險自動化 | 列入範圍外 | 2026-12-07 | [D-0024](decisions/0024-high-risk-out-of-scope.md) |
| Q28 | harness 沙盒網路 | 不開放，一律經 `ctx.tools.run` | 2026-12-07 | [D-0023](decisions/0023-harness-no-network.md) |
| Q27 | 懸賞獎勵語意 | 屬於 `builtin.bounty` 模組；priority＋budget＋capability；信譽延後 | 2026-12-07 | [D-0022](decisions/0022-bounty-reward.md) |
| Q26 | 多 session 工作區隔離 | `isolation: project｜run`，預設 `project` | 2026-12-07 | [D-0021](decisions/0021-workspace-isolation.md) |
| Q25 | 外部 session 接入 | session 範圍 MCP token | 2026-12-07 | [D-0020](decisions/0020-external-sessions.md) |
| Q24 | 對外動作必經人 | 是不變式；`effect: external` 預設 `ask_human` | 2026-12-07 | [D-0019](decisions/0019-external-effects.md) |
| Q23 | 首要驗證情境 | D-0001 不變；vibe coder 為第一個驗證情境，F-36 提前到 M4 | 2026-12-07 | [D-0018](decisions/0018-vibe-coder-first.md) |
| Q22 | 資料集是否為核心實體 | 是，MVP 後實作；資料列不進事件日誌 | 2026-12-07 | [D-0017](decisions/0017-dataset.md) |
| Q21 | 系統發起的工作（觸發器） | 新增 M7.5 自動化基礎；MVP 預留接口 | 2026-12-07 | [D-0016](decisions/0016-triggers-m7-5.md) |
| Q30 | harness 與工作介面的綁定 | 三層模組組合；以契約綁定 UI；Personal 由本人、Team 由 Project lead 設定模組；Project 預設不裝任何模組 | 2026-12-07 | [D-0015](decisions/0015-harness-modules-and-contracts.md) |
| Q20 | 白板與懸賞的語意 | 白板（上下文層）與懸賞（指揮流程層）都屬於 harness；核心只提供共享狀態原語 | 2026-12-07 | [D-0014](decisions/0014-whiteboard-and-bounty-are-harness.md) |
| Q17 | 擴充套件生態的定位 | 定義所有暴露能力的邊界並設計 API | 2026-12-07 | [D-0008](decisions/0008-capability-api.md) |

### 附：Q19 前端框架比較（2026-12-07）

| 面向 | React＋TypeScript | Flutter |
|------|-------------------|---------|
| 網頁 | DOM 原生，大量文字、Markdown、程式碼、diff 呈現成熟 | canvas 繪製，適合 app 型介面，文字密集內容較弱 |
| 行動裝置 | 響應式 PWA＋Web Push；需要原生時用 Capacitor 或 React Native | 原生品質最好，一份程式碼 |
| 開發工具元件 | xterm.js、Monaco、Mermaid 皆可直接用 | 需自行包裝或以 WebView 嵌入 |
| 執行時載入外掛 | 可以（Web Components、iframe、動態 import） | 不行（Dart 無法執行時載入第三方程式碼），只能做資料型擴充 |
| Theme 擴充 | CSS 變數＋design tokens，執行時切換 | ThemeData＋tokens，可做但外掛 theme 只能是資料 |
| 與 SDK 共用 | 可直接共用 TypeScript SDK 與型別 | 需另寫 Dart SDK |
| AI 輔助開發 | 訓練資料最多，Claude 出錯最少 | 可用，但較常需要修正 |

