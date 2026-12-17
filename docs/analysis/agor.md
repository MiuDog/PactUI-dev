# Agor：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）與 agor.live 官方文件（Features Overview、SDK Comparison、Teammates、Unix Isolation）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Agor

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Preset 的「多人 AI 工作區」：以 git branch 為工作單位，放在即時共享的 2D 白板上，讓團隊與多家 coding agent 一起工作 | [README][readme] |
| 開發者 | Preset, Inc.；README 寫由 @mistercrunch（Apache Superset、Airflow 作者）主導 | [README][readme] |
| 授權與費用 | BUSL-1.1（source-available）：允許內部與自架的商業使用；不允許把它的 agent 編排功能當產品或服務提供給第三方；2029-01-15 起各版本轉為 Apache-2.0。另有託管的 Agor Cloud（Open Beta） | [README][readme] |
| 規模 | 約 1.4k stars、2,787 commits（GitHub 頁面 2026-10-13 存檔） | [GitHub][gh] |
| 執行環境 | Node.js ≥ 22.12、Git；`npm install -g agor-live`，或 Docker Compose；資料庫 LibSQL 或 Postgres | [README][readme] |
| 技術 | FeathersJS daemon（REST、WebSocket、MCP）、React（Ant Design＋React Flow）、oclif CLI、Drizzle ORM；executor 是獨立程序 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 工作單位與畫面

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AG1 | Branch | 每件工作是一個 git worktree，有自己的開發環境、對話歷史與 PR；慣例 1 branch＝1 功能／PR | 工作單位是 git branch；非程式工作要用 Cards（AG13） | 免費自架 | [README][readme] | P2 | |
| AG2 | Board 與 Zone | 2D 畫布上 branch 是卡片；Zone 是畫布上的區域，代表工作階段；把 branch 拖進 Zone 可觸發樣板 prompt | Board 預設私人，設成 Shared 才看得到 | 免費 | [Features][features]、[Teammates][teammates] | P2、P5 | |
| AG3 | Session 與 Session Tree | fork 複製上下文試另一條路；spawn 開新上下文的子 session 處理子任務並回報；文件示範協調者同時 spawn 8 個安全審查子 session | fork 只有 Claude 與 Codex 支援（AG6） | 免費（耗 token） | [Features][features]、[SDK][sdk] | P5 | |
| AG4 | 多人協作 | 即時游標、facepile、可定位的留言、完成提示、共用多人終端機 | 多人協作限於 Agor 自己的網頁 | 免費 | [Features][features] | P2 | |
| AG5 | Rich Chat UX | 每個 prompt 的 token 與金額統計、模型與 effort 選擇、上下文用量、結構化工具區塊、todo、訊息排隊；對話內可嵌入可編輯小工具（例如套用前審閱環境變數） | — | 免費 | [Features][features] | P6 | |

### 2.2 Agent 接入

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AG6 | 多 runtime | 每個 session 可選 Claude Code（Claude Agent SDK）、Codex（`@openai/codex-sdk`）、Gemini（Beta）、GitHub Copilot（SDK 技術預覽）、OpenCode（`opencode serve`＋REST／SSE）、Cursor（Beta） | 走各家 SDK，不是 ACP；能力不一：只有 Claude 有原生 interrupt，Codex 文字不串流，Gemini 沒有手動核准，Cursor 沒有核准與費用資料 | 自備各家訂閱或 key | [SDK][sdk] | P3、P10 | |

### 2.3 長期 agent 與知識

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AG7 | Teammates | 從框架 repo 建立的特殊 branch；`SOUL.md`（個性與原則）、`IDENTITY.md`、`USER.md` 定義身分；每個 Teammate 有自己的 Board 與 `BOARD.md`；任何 session 可用 `agor_teammates_list` 找到隊友 | 文件沒有描述工作怎麼在 Board 之間移動 | 免費（耗 token） | [Teammates][teammates] | P4 | |
| AG8 | Teammate 記憶 | branch 內的 markdown，每日寫 `memory/YYYY-MM-DD.md`，新 session 讀身分檔與近期記憶；新版以 Knowledge 為主要記憶庫 | Git 備份不含 Knowledge | 免費 | [Teammates][teammates] | P1、P4 | |
| AG9 | Heartbeat | `HEARTBEAT.md` 寫每次排程觸發要做的事（檢查 branch、分診 issue、寫每日記憶），頻率由排程器設定 | — | 免費（耗 token） | [Teammates][teammates] | P4 | |
| AG10 | Knowledge | 工作區共享、可搜尋的 markdown 知識庫，放決策、runbook、prompt、隊友記憶與筆記，可跨 branch、session、成員連結 | 存在 Agor 內 | 免費 | [Features][features] | P1 | |

### 2.4 自動化與對外

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AG11 | Scheduler | cron 式觸發樣板 prompt，驅動 heartbeat、站會、稽核、backlog 整理 | — | 免費 | [Features][features] | — | |
| AG12 | Message Gateway | Slack DM 或 GitHub PR 上 `@agor` 會在對應 branch 用對應 agent 開 session，回覆送回原討論串 | 文件列出 Slack 與 GitHub | 免費 | [Features][features] | P2 | |
| AG13 | Agor MCP Server | daemon 以 MCP 提供 sessions、branches、boards、zones、users、environments 工具；agent 用和 UI 相同的 API，權限等於它代表的使用者；每個 session 自動拿到 MCP token | — | 免費 | [Features][features] | P10 | |
| AG14 | Cards（Beta） | 看板上的通用工作實體（客服單、銷售名單、內容稿），隊友可經 MCP 建立與更新 | Beta | 免費 | [Features][features] | P2 | |
| AG15 | Artifacts | agent 經 MCP 產生小型互動 app（儀表板、mockup、計算機），直接畫在 Board 上，不需部署 | 只畫在 Board 上 | 免費 | [Features][features] | Q3 | |
| AG16 | Environments | 每個 repo 設定一次啟停指令，依 branch ID 推導唯一 port；一鍵啟停、健康檢查、日誌 | — | 免費 | [Features][features] | — | |

### 2.5 權限與隔離

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AG17 | RBAC | 以 Board／branch 為範圍，永遠開啟；有 Collaborator、Manager 角色與 `read`、`read/write` 檔案權限 | 和執行隔離是兩件事：給了角色不會讓 `simple` 模式變成沙盒 | 免費 | [Isolation][isolation] | P6 | |
| AG18 | 執行模式 | `simple`：只有 daemon 使用者的權限；`sandbox`：bubblewrap 逐使用者檔案系統隔離、fail-closed；`delegated`：營運者提供外部啟動器 | `sandbox` 只隔離檔案系統、不隔離網路；`delegated` 的隔離由營運者負責；`simple` 模式下網頁終端機以 daemon 使用者執行 | 免費 | [Isolation][isolation] | — | |
| AG19 | 權限持續檢查與憑證 | sandbox 模式執行中持續對 PostgreSQL 重新檢查權限，權限被降低會結束任務；憑證以呼叫者為範圍，不複製進共享 branch | 權限提高只對之後的啟動生效 | 免費 | [Isolation][isolation] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **介面**：工作都呈現在 Agor 自己的 Board 與網頁；對外有 Slack、GitHub 通道與 MCP server。
- **agent 接入**：走各家 SDK，每家支援的串流、中斷、fork、權限不同；沒有使用 ACP。
- **記憶**：Teammate 的身分與每日記憶是 branch 內的檔案，工作區另有 Knowledge；記憶以 Teammate 和工作區為單位。
- **協作規則**：fork／spawn、Zone 觸發、heartbeat 由產品內建。
- **授權**：BUSL-1.1，不允許拿它的編排功能提供給第三方。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與官方文件四頁、GitHub 頁面存檔（2026-10-13）。原本 [07-feasibility](../concept/07-feasibility.md) 與 [02](../02-product-overlap-analysis.md) 2.1 的 Agor 描述以本文件為準。

[readme]: https://github.com/preset-io/agor/blob/main/README.md
[gh]: https://github.com/preset-io/agor
[features]: https://agor.live/guide/features-overview
[sdk]: https://agor.live/guide/sdk-comparison
[teammates]: https://agor.live/guide/teammates
[isolation]: https://agor.live/guide/multiplayer-unix-isolation
