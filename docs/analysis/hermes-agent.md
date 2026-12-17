# Hermes Agent：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 範圍：analysis 目錄改成「一個產品一份分析表」後的第一份。
> 依據：讀 Hermes Agent 官方 repo 的文件原文（`apps/docs/content/en/`，commit `2f1169e`，2026-12-16）；沒有安裝、沒有執行，程式碼沒有逐行查。版本與星數另外標日期。「對應」欄的 P、Q 編號指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節與第四節的對照表，只標相關，不評估。

## 一、是哪一個 Hermes Agent

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Nous Research 的開源 agent「Hermes Agent」，自稱「self-improving AI agent」：會從經驗建立技能、使用中改進技能、跨 session 累積對使用者的了解 | [README][readme] |
| 為什麼是這一個 | 搜尋「Hermes Agent」的結果多數指向 Nous Research 這套；結果裡另有個人帳號的同名 repo，不是官方來源。官方文件明列只有 `hermesagent.com`、`nousresearch.com` 及其子網域、GitHub `NousResearch/hermes-agent` 是官方來源 | [官方網域][domains] |
| 授權與費用 | MIT，可免費自架；模型與工具費用另計（自備各家 API key，或訂 Nous Portal 一個帳號包 300 多個模型和網搜、生圖、TTS、雲端瀏覽器；Portal 價格文件沒寫） | [README][readme]、[Nous Portal][portal] |
| 版本 | 最新正式版 v0.23.6，2026-12-02 打 tag（2026-12-17 用 `git ls-remote` 查）；repo 裡的版本號固定是 0.0.0，由發佈流程決定 | [發佈流程][releases] |
| 規模 | GitHub 約 26.4 萬星、5.95 萬 fork（GitHub 頁面 2026-11-16 的存檔）；文件提到因為熱門而出現冒名網站 | [GitHub][gh]、[官方網域][domains] |
| 網址變動 | 文件 2026-12 從 `hermes-agent.nousresearch.com` 搬到 `hermesagent.com`，舊址轉址 | [官方網域][domains] |
| 執行環境 | Python 3.14 為主；Linux、macOS、WSL2、原生 Windows、Android Termux、Docker、Nix；桌面版 macOS（Apple Silicon）、Windows | [README][readme]、[Desktop][desktop] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 02 的目標 → 重疊率與價值（chiayu 評估）。

### 2.1 記憶與跨 session

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H1 | 內建記憶 `MEMORY.md`、`USER.md` | agent 用 `memory` 工具自己新增、修改、刪除條目；session 開始時整份注入系統提示 | 字數上限 2,200 與 1,375 字元（約 800、500 token），滿了會報錯要 agent 自己整併，不自動壓縮；注入的是 session 開始時的快照，中途寫入要下一個 session 才看得到；小模型常說「記住了」卻沒呼叫工具 | 免費，本機檔案 | [記憶][memory] | P1 | |
| H2 | 記憶寫入審核 | `memory.write_approval: true` 時，前景與背景的寫入都先暫存，用 `/memory pending`、`/memory approve` 核准 | 預設關閉（agent 自由寫入）；只有開／關，沒有分類規則 | 免費 | [記憶][memory] | P6 | |
| H3 | session 紀錄與搜尋 | 所有介面的對話都存進 `~/.hermes/state.db`（SQLite，FTS5 全文搜尋），agent 用 `session_search` 找過去的對話並由模型摘要 | 以單一 Hermes 安裝（agent 目錄）為範圍；文件要求不要讓兩個 agent 程序共用同一個目錄 | 免費，本機 | [Sessions][sessions]、[記憶][memory] | P1、P9 | |
| H4 | 外部記憶 provider | 外掛 Honcho、Hindsight、Supermemory、Mem0、OpenViking 等做跨 session 的使用者模型 | 同時只能啟用一個外部 provider；Hermes Labs 的 ByteRover、RetainDB 外掛標示「不支援、可能不再維護」 | 依 provider，免費到付費 | [記憶 provider][memprov] | P1 | |
| H5 | 多個 agent（profiles） | 每個 agent 是獨立目錄，有自己的設定、API key、記憶、session、技能、排程與 `SOUL.md`（人格檔），每個 agent 自動變成一個指令 | 記憶以 agent 為單位，agent 之間不共用記憶；共用要靠外部 provider 或 Kanban 留言 | 免費 | [Agents][profiles] | P4 | |

### 2.2 技能（自我改進迴圈）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H6 | agent 自建技能 `skill_manage` | 系統提示要求 agent 在「摸出多步驟流程、踩坑後找到解法、被使用者糾正」時寫成技能（`SKILL.md` ＋ `references/`）；可建立、修改、刪除；回合後另有背景 review 提議或暫存修改 | 寫入時的 linter 只警告不擋（流水帳、檔案太多、內文過長）；技能是自然語言程序，文件沒有描述執行前驗證技能是否仍成立 | 免費（耗 token） | [技能][skills] | P8 | |
| H7 | 技能寫入審核 | `skills.write_approval: true` 時所有技能寫入先暫存 | 預設關閉；不涵蓋用一般檔案工具或終端機直接改技能檔 | 免費 | [技能][skills] | P6 | |
| H8 | Curator 技能維護 | 背景定期整理 agent 建的技能：14 天沒用標 stale、30 天沒用封存；可選 LLM 合併重疊技能；釘選與被排程引用的技能不動；有備份與回滾 | 判斷依據是使用次數與閒置時間，不是技能內容是否仍正確；LLM 合併預設關閉，一次約 50～100 次 API 呼叫 | 免費（合併時耗 token） | [Curator][curator] | — | |
| H9 | `/learn` 從資料學技能 | 從本機目錄、網頁、對話中剛做過的流程、整本書或文件庫產生技能；大型來源變成「知識庫技能」（索引＋每章一檔） | 由 agent 當下讀取並蒸餾，品質取決於模型；不保留原文 | 免費（耗 token） | [技能][skills] | — | |
| H10 | 技能生態 | 相容 agentskills.io 標準；Skills Hub 安裝有安全掃描（另可跑 NVIDIA SkillEvaluator，僅建議性）；可掛外部技能目錄、repo 內的專案技能（需信任該專案）、技能組合（bundle） | 外部目錄可寫時 agent 也能改它，文件明說不是防寫邊界 | 免費 | [技能][skills] | Q2 | |

### 2.3 自主執行與多 agent

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H11 | `/goal` 持續目標 | 每回合後由輔助模型（judge）判斷目標是否達成，沒達成就自動續跑；judge 可回 done、blocked、needs_user、continue、wait | 單一 session，不分派給其他 agent；judge 讀的是 agent 最後回覆的約 4 KB 文字；judge 出錯時視為 continue（fail-open），上限預設 250 回合 | 免費（耗 token） | [Goals][goals] | P7 | |
| H12 | 完成契約（completion contract） | 目標可附五個欄位：outcome、verification、constraints、boundaries、stop_when；可用 `/goal draft` 讓模型把一句話擴成契約再給使用者改；執行中可 `/goal add` 追加條件 | 契約仍由 LLM judge 讀文字判斷；存在 session 的狀態裡，不是獨立檔案 | 免費 | [Goals][goals] | P7 | |
| H13 | 品質關卡（quality gate）與凍結 | 指定 shell 指令，exit 0 才准完成；關卡先於 judge 執行，失敗輸出回饋給 agent；`--freeze` 對測試檔與設定做雜湊，被改就直接判失敗 | 文件寫明凍結擋的是「改測試走捷徑」，不是對抗 agent 競速改檔的沙箱；每個關卡預設重試 3 次、逾時 5 分鐘；凍結是逐關卡選用 | 免費 | [Goals][goals] | P7 | |
| H14 | `/loop` 與排程 | `/loop` 在目前 session 內定時重跑；cron 在 session 外定時執行，可附技能、結果送到任一訊息平台 | `/loop` 綁在 session 內；排程遇到危險指令預設拒絕 | 免費 | [Loops][loops]、[總覽][overview] | — | |
| H15 | 子 agent 委派 `delegate_task` | 開隔離 context 的子 agent，可平行（預設最多 10 個，可調）、可指定較便宜的模型、可要求結構化輸出 | 子 agent 不能問使用者問題；只有最後摘要回到主對話；預設沒有逾時也沒有回合上限 | 免費（耗 token） | [委派][delegation] | P5 | |
| H16 | Kanban 多 agent 看板 | 持久任務板（`kanban.db`），每張卡派給一個具名 agent 的獨立程序；任務相依、留言是 agent 間的協作協定、阻塞與解除、崩潰回收；多個看板；看板與事件可稽核（`task_runs`、`task_events`） | 單機 SQLite；工作者預設只能是 Hermes agent，接 Claude Code、Codex 等外部 CLI 當工作者「還不是現成路徑」（相關 PR 未合併） | 免費 | [Kanban][kanban]、[工作者通道][lanes] | P2、P4、P5、P9 | |
| H17 | 卡片審查交接 | 實作完可 `kanban_request_review` 進 review 狀態，預設派給內建 `sdlc-review` 技能審查；可設成只由人核准 | 審查者預設是另一個 agent；人審要關掉自動派送 | 免費 | [工作者通道][lanes] | P6、P7 | |
| H18 | PR 完成契約 | 卡片可綁 GitHub repo 或 PR；完成時讀分支保護與 ruleset 的必要檢查，必要檢查缺、等待中或失敗都不准完成，結果存成 `pr_acceptance` 事件 | 只讀完成當下的快照，不持續監看；沒有必要檢查的 repo 要改用 local-only；不支援 GitHub Enterprise；文件寫明是單一使用者的生命週期防護，不是隔離 | 免費（需 `gh` 登入） | [Kanban][kanban] | P7 | |

### 2.4 人的介入與核准

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H19 | `clarify` 提問工具 | agent 一次問 1～5 題；單選（最多 4 個選項＋「其他」）、多選、開放題；桌面版一張卡一起確認，訊息平台一題一張卡；逾時保留已答的題 | 選項依好壞排序，第一個固定標「(Recommended)」並預設選取；回答回到 agent 當次的工具結果，文件沒有描述另存成可回頭修改的決策紀錄（本次沒查程式碼） | 免費 | [工具參考][tools] | P6、U3 | |
| H20 | 危險指令核准 | 指令比對危險樣式；`smart` 模式用輔助模型判斷風險（低風險自動放行、明顯危險自動拒、不確定才問人）；群組可限定誰能核准；有永久允許清單與從核准紀錄建議規則 | 對象是 shell 指令；排程、單次 `-q`、webhook／API 等無人情境預設拒絕；透過 ACP 接入時要看宿主怎麼處理權限請求（文件舉例某宿主會自動核准） | 免費 | [安全][security]、[ACP][acp] | P6 | |
| H21 | 檔案寫入防護與 checkpoint | 受保護路徑一律擋；可設寫入沙箱根目錄；開啟 checkpoint 後在寫檔前用獨立的影子 git 快照，`/rollback` 還原 | checkpoint 預設關閉（v2 起改成選用） | 免費 | [安全][security]、[Checkpoints][checkpoints] | P9 | |

### 2.5 介面與接入

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H22 | 多個前端共用同一個 agent | CLI、TUI、桌面版、瀏覽器 Webapp 共用設定、session、技能、記憶 | 舊的 web dashboard 標示棄用中；Linux 桌面版還沒有下載頁 | 免費 | [Desktop][desktop]、[Dashboard][dashboard] | P2、Q3 | |
| H23 | 訊息平台閘道 | 一個 gateway 程序接 Telegram、Discord、Slack、WhatsApp、Signal、Email、Matrix、Teams、LINE 等（文件的訊息平台目錄有 30 多頁）；跨平台延續對話；產出的檔案直接當附件送出 | 訊息平台上一個聊天是一個長 session，記憶要靠使用者 `/new` 切段才會更新 | 免費 | [README][readme]、[記憶][memory]、[Deliverable][deliverable] | P2 | |
| H24 | ACP | 當 ACP server，在 VS Code、Zed、JetBrains 裡用，顯示工具活動、diff、終端機、核准提示 | 核准行為受宿主影響（見 H20） | 免費 | [ACP][acp] | P10 | |
| H25 | OpenAI 相容 API | 把 agent 暴露成 OpenAI 格式端點，Open WebUI、LobeChat 等前端可直接接 | 無人情境遇危險指令預設拒絕 | 免費 | [API Server][apiserver]、[安全][security] | P2 | |
| H26 | MCP | 當 MCP client 接任意 stdio／HTTP 的 MCP server；裝 `mcp-serve` 外掛後自己也能當 MCP server，讓 Claude Code、Codex、Cursor 讀寫它連的訊息平台對話 | 當 MCP server 時開放的是訊息平台的對話（列出、讀取、等待、傳送），以及選用的網搜、瀏覽器、視覺、生圖、技能、TTS 工具；文件列出的範圍不含記憶與 Kanban | 免費 | [MCP][mcp] | P10、Q2 | |
| H27 | 從其他 agent 匯入與專案上下文 | `hermes import-agent` 匯入 OpenClaw、Claude Code、Codex、Cursor 等的設定、記憶、技能；自動讀 `.hermes.md`、`AGENTS.md`、`CLAUDE.md`、`.cursorrules` 等專案檔並掃描提示注入 | 匯入是一次性搬移，不是持續同步 | 免費 | [匯入][import]、[總覽][overview]、[安全][security] | P1 | |

### 2.6 擴充、模型與執行環境

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| H28 | 外掛與 hook | 外掛可加工具、hook、記憶 provider、context engine；外掛目錄（catalog）；四種 hook：gateway 事件、外掛 hook、shell hook（`pre_tool_call` 可擋）、對外簽章 webhook | 外掛之間的相依、組成工作模式的方式文件沒有描述（本次沒細查） | 免費 | [外掛][plugins]、[Hooks][hooks] | Q2 | |
| H29 | 模型 | 任意供應商（Nous Portal、OpenRouter、OpenAI、Anthropic、自訂端點、本機 Ollama／llama.cpp）；`/model` 隨時切換；備援供應商、金鑰池；可選把 OpenAI 系模型的回合交給 Codex CLI app-server 執行 | Codex runtime 選用、不會自動切換 | 依模型計費 | [README][readme]、[總覽][overview]、[Codex runtime][codex] | P3 | |
| H30 | 執行環境 | 六種終端機後端：本機、Docker、SSH、Modal、Daytona、Vercel Sandbox；Modal、Daytona 閒置時休眠 | 雲端後端各自計費 | 本機免費；雲端依用量 | [README][readme] | — | |
| H31 | 批次與軌跡 | 對大量提示平行執行，輸出 ShareGPT 格式軌跡，可做評測或訓練資料；有軌跡壓縮 | 目的在產生資料，不是對使用者的驗收 | 免費（耗 token） | [總覽][overview]、[README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **記憶**：內建記憶是兩個有字數上限、session 開始時注入的檔案；以 agent 目錄為單位，不跨 agent 共用；寫入預設不需核准。
- **自我改進**：技能由 agent 自己寫、自己改，curator 依使用頻率封存；文件沒有描述用測試或環境檢查來確認技能仍成立。
- **完成判定**：`/goal` 有 LLM judge、五欄完成契約、可凍結檢查檔的 shell 關卡；Kanban 的 PR 契約讀 GitHub 必要檢查。這些條件都存在 Hermes 的 session 狀態或 SQLite 裡，由 Hermes 自己的迴圈執行。
- **向人提問**：`clarify` 的選項有排序且第一個標推薦；回答回到當次工具結果。
- **多 agent**：Kanban 的工作者預設只有 Hermes agent；外部 CLI（Claude Code、Codex 等）當工作者還沒有現成做法。
- **接入**：可被 ACP 編輯器、OpenAI 相容前端、MCP client 使用，也能匯入其他 agent 的設定；前端都接同一個 Hermes 核心。

## 修訂紀錄

- 2026-12-17 第 1 版：讀官方 repo 文件（commit `2f1169e`，2026-12-16）、README、發佈 tag（v0.23.6，2026-12-02）與 GitHub 頁面存檔（2026-11-16）。

[readme]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/README.md
[gh]: https://github.com/NousResearch/hermes-agent
[domains]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/getting-started/official-domains.md
[releases]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/developer-guide/stable-releases.md
[portal]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/integrations/nous-portal.md
[overview]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/overview.md
[memory]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/memory.md
[memprov]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/memory-providers.md
[sessions]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/sessions.mdx
[profiles]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/profiles.md
[skills]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/skills.md
[curator]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/curator.md
[goals]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/goals.md
[loops]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/loops.md
[delegation]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/delegation.md
[kanban]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/kanban.md
[lanes]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/kanban-worker-lanes.md
[tools]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/reference/tools-reference.md
[security]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/security.md
[checkpoints]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/checkpoints-and-rollback.md
[desktop]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/desktop.md
[dashboard]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/web-dashboard.md
[deliverable]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/deliverable-mode.md
[acp]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/acp.md
[apiserver]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/api-server.md
[mcp]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/mcp.md
[import]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/import-from-other-agents.md
[plugins]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/plugins.md
[hooks]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/hooks.md
[codex]: https://github.com/NousResearch/hermes-agent/blob/2f1169e7ade21d319f296c38d0d5080d37cb34a5/apps/docs/content/en/user-guide/features/codex-app-server-runtime.md
