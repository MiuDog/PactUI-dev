# 應用範例總覽

這組範例模擬真實使用情境，看 PactUI 的核心價值「工作空間」在各種專案開發、接案與先前提過的場景中怎麼用。PactUI 的定位是實驗性專案，開發來適應 chiayu 自己的開發模式（見 [README](../README.md#專案定位)），所以範例以 chiayu 一人使用為主，多人或接案情境另外標明。

## 怎麼讀

每份範例的章節固定：

| 章節 | 內容 | 性質 |
| :--- | :--- | :--- |
| 情境 | 誰、在做什麼、有什麼限制 | 假設 |
| 工作空間怎麼搭 | 七個層各接上什麼（見下表） | 假設 |
| 流程 | 誰在哪個介面做什麼，工作狀態怎麼變 | 假設 |
| 對應的問題與層 | 碰到 [問題一到四](../README.md#現有問題分析與需求定義) 的哪些地方 | 對照 |
| 現況對照 | 這個情境需要的每項能力，現在程式有沒有、排在哪個里程碑 | 事實，依據寫在表內 |
| 生產力 | 這個情境的實質生產力與潛在生產力，以及可觀察的證據 | 對照 chiayu 的定義 |

假設段落裡特別需要提醒的推測，另外標【假設】。範例只描述用法、碰到的層與現況，不判斷適不適合。

### 工作空間的七個層

| 層 | 指什麼 |
| :--- | :--- |
| AI 能力 | agent 來源：Claude Agent、Codex CLI、Ollama 本地模型等 |
| 互動介面 | Web 看板、待決面板、Run transcript、編輯器（ACP）、CLI 外部 session、手機 PWA、UI 外掛、agent 即時產生的介面 |
| 工作模式 | harness 模組的三層：上下文層、指揮流程層、迴圈層（[D-0015](../decisions/0015-harness-modules-and-contracts.md)） |
| agent 編組 | Worker（身分＋職責＋記憶）與臨時 Run，誰指揮誰 |
| 共享工作狀態 | 任務、驗收條件、Decision、訊息、產出物、記憶 |
| 範本 | 從 Team 資產繼承什麼、結束後打包或沉澱什麼 |
| 執行環境與外部連接 | 本機、SSH、遠端 Runner、worktree、連接器、觸發器 |

### 現況欄的字樣

- **已有（M2 程式）**：目前程式已實作。
- **部分已有（M2 程式）**：型別、端點或一部分行為已在程式中，規劃書的驗收條件還沒全部做到；依據欄寫出缺的部分。
- **規劃於 M3 至 M8**：規劃書已排入該里程碑（[里程碑](../spec/08-milestones.md)）。
- **規劃書未排入**：規劃書沒有對應功能，例如 agent 即時設計介面、自動抽出工作模式、整個工作空間的範本格式。

## 範例一覽

下表由各範例的「對應的問題與層」與「現況對照」整理而成。「最晚里程碑」是該範例現況對照中排得最晚的里程碑；「未排入」是規劃書沒有對應功能的項目數。

| # | 範例 | 碰到的問題 | 已有 | 部分已有 | 最晚里程碑 | 未排入 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | [個人全端 Web 應用](01-personal-web-app.md) | 一、三、四 | 6 | 1 | M5 | 1 |
| 02 | [行動 App（跨平台或 PWA）](02-mobile-app.md) | 一、三、四 | 4 | 0 | M6 | 1 |
| 03 | [設計系統與 UI 元件庫（以 Kallopis 為例）](03-design-system.md) | 一、二、四 | 5 | 0 | M7.5 | 1 |
| 04 | [開源函式庫與 SDK 維護](04-open-source-library.md) | 二、三、四 | 4 | 1 | M7.5 | 1 |
| 05 | [CLI 與開發者工具](05-cli-dev-tool.md) | 一、三、四 | 3 | 1 | M7.5 | 0 |
| 06 | [後端 API 服務](06-backend-api.md) | 二、三、四 | 2 | 0 | M6 | 1 |
| 07 | [資料管線與爬蟲](07-data-pipeline.md) | 二、四 | 3 | 1 | M8 | 2 |
| 08 | [AI／LLM 應用（RAG、agent 功能）](08-llm-application.md) | 二、三、四 | 3 | 1 | M8 | 2 |
| 09 | [研究型專案與演算法實驗（大學專題、研究計畫）](09-research-project.md) | 二、三、四 | 3 | 0 | M8 | 1 |
| 10 | [遊戲開發](10-game-development.md) | 一、二、三、四 | 6 | 0 | M7.5 | 2 |
| 11 | [軟硬體結合的產品原型](11-hardware-prototype.md) | 一、二、三、四 | 5 | 1 | M7 | 1 |
| 12 | [瀏覽器擴充與編輯器外掛](12-extension-plugin.md) | 一、二、三、四 | 4 | 0 | M7.5 | 0 |
| 13 | [文件站、部落格與內容網站](13-docs-content-site.md) | 一、二、三 | 4 | 0 | M7.5 | 0 |
| 14 | [接手舊專案：重構與遷移](14-legacy-refactor.md) | 二、三、四 | 5 | 2 | M6 | 1 |
| 15 | [以協作者身分參與他人 repo](15-contribute-others-repo.md) | 二、三、四 | 6 | 1 | M7.5 | 0 |
| 16 | [黑客松與快速原型](16-hackathon-prototype.md) | 一、二、三 | 3 | 1 | M7 | 1 |
| 17 | [課程作業與學習型專案](17-coursework-learning.md) | 一、二、三、四 | 5 | 1 | M7.5 | 1 |
| 18 | [形象網站與一頁式網站接案](18-freelance-landing-site.md) | 一、二、三 | 6 | 0 | M7.5 | 2 |
| 19 | [電商網站接案](19-freelance-ecommerce.md) | 二、三、四 | 4 | 0 | M8 | 1 |
| 20 | [客製內部系統接案（需求訪談到驗收）](20-freelance-internal-system.md) | 一、二、三 | 3 | 2 | M6 | 1 |
| 21 | [App 接案](21-freelance-app.md) | 一、三 | 3 | 1 | M7.5 | 0 |
| 22 | [長期維運合約（修錯與小改版）](22-maintenance-contract.md) | 一、二、三 | 4 | 0 | M7.5 | 0 |
| 23 | [技術顧問與評估報告](23-tech-consulting.md) | 一、三、四 | 6 | 1 | M6 | 1 |
| 24 | [資料分析與報表接案](24-freelance-data-report.md) | 一、二、四 | 2 | 1 | M8 | 1 |
| 25 | [AI 導入接案（客服機器人、內部自動化）](25-freelance-ai-adoption.md) | 一、二、三 | 3 | 0 | M7.5 | 2 |
| 26 | [同時接多個案子（多客戶隔離）](26-multiple-clients.md) | 二、三 | 8 | 0 | M7.5 | 1 |
| 27 | [和其他接案者組小團隊](27-freelance-small-team.md) | 一、二、三 | 3 | 0 | M7.5 | 1 |
| 28 | [簽約前的需求釐清與範圍界定](28-presales-scoping.md) | 一、二、四 | 5 | 1 | M7.5 | 2 |
| 29 | [流程化開發：AI 穩定開發流程八道關卡](29-stable-dev-process.md) | 一、二、三、四 | 4 | 2 | M7.5 | 1 |
| 30 | [專案管理自動化](30-pm-automation.md) | 一、二、三 | 3 | 3 | M7.5 | 0 |
| 31 | [養 AI 團隊（長期 Worker）](31-ai-team.md) | 二、三、四 | 2 | 0 | M7 | 1 |
| 32 | [PM 與開發者共用同一張卡](32-pm-and-developer.md) | 一、三、四 | 3 | 2 | M7 | 0 |
| 33 | [vibe coder：12 個 session 以白板與懸賞協作](33-vibe-coder.md) | 一、二、三、四 | 2 | 1 | M4 | 0 |
| 34 | [AI 研究者比較 harness 策略](34-harness-research.md) | 二、三、四 | 5 | 1 | M6 | 1 |
| 35 | [自動化：信件分診與早安摘要](35-email-triage-digest.md) | 一、二、四 | 2 | 0 | M7.5 | 0 |
| 36 | [領域研究者：資料採集與可追溯報告](36-domain-research.md) | 一、二、四 | 2 | 0 | M8 | 1 |
| 37 | [Worker 換 agent 來源不失憶（含本地模型）](37-worker-swap-agent.md) | 二、三、四 | 3 | 2 | M7 | 0 |
| 38 | [本機改程式、遠端跑訓練](38-remote-compute.md) | 二、三、四 | 5 | 4 | M8 | 0 |
| 39 | [兩週驗證：Claude Code 與 Codex 共用任務、Decision、驗收，再複製到第二個專案](39-two-week-validation.md) | 二、三、四 | 6 | 0 | M7.5 | 2 |
| 40 | [需求收斂與驗收條件產生器當模組（prototyper）](40-requirement-convergence.md) | 一、二、四 | 3 | 2 | M8 | 1 |
| 41 | [把工作模式抽出成範本並沉澱到 Team](41-extract-work-pattern.md) | 二、三、四 | 2 | 1 | M6 | 2 |
| 42 | [agent 即時設計介面（多模態介面）](42-agent-generated-ui.md) | 一、三、四 | 4 | 1 | M8 | 1 |
| 43 | [用 API 實驗自己的能力層（含本地模型長期工作）](43-own-capability-layer.md) | 二、三、四 | 4 | 2 | M6 | 1 |
| 44 | [情報收集與議題探討（筆記庫工作流）](44-research-notes-workflow.md) | 一、二、三 | 5 | 0 | M6 | 1 |
| 45 | [學習新領域（例如資訊背景學行銷）](45-learning-new-domain.md) | 一、二、三 | 6 | 0 | M6 | 2 |
| 46 | [用手機處理決定佇列](46-mobile-decision-queue.md) | 一、三 | 5 | 1 | M7.5 | 0 |
