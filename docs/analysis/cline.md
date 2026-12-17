# Cline 與 Cline Kanban：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Cline README、Kanban README 與發表文（2026-03-26）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Cline

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Cline Bot Inc. 的開源 coding agent，有 CLI、桌面 app（macOS、Windows）、VS Code 擴充、JetBrains plugin 與 SDK。Cline Kanban 是另一個 repo 的多 agent 看板，標為 research preview | [README][readme]、[Kanban README][kanban] |
| 授權與費用 | 兩者都是 Apache-2.0，免費；JetBrains plugin 不開源；模型費依所選供應商 | [README][readme]、[Kanban README][kanban] |
| 模型 | Anthropic、OpenAI、Google、OpenRouter、Vercel AI Gateway、Bedrock、Azure、Vertex、Cerebras、Groq、Ollama、LM Studio、任何 OpenAI 相容 API | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Cline agent

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CL1 | Plan／Act 模式 | Plan 模式探索程式、問釐清問題、提出策略；切到 Act 才執行；每次改檔與終端機指令都要核准 | 核准在 Cline 自己的介面 | 免費 | [README][readme] | P6 | |
| CL2 | 規則與 skills | `.clinerules` 寫專案規則，CLI、擴充、桌面 app 都會讀 | — | 免費 | [README][readme] | P8 | |
| CL3 | Plugins 與 MCP | SDK 以程式註冊工具與生命週期 hook（記錄、稽核、政策）；也可接 MCP server | — | 免費 | [README][readme] | T3 | |
| CL4 | 多 agent 團隊 | 協調者 agent 拆任務交給專家 agent；團隊狀態跨 session 保留（`--team-name`） | — | 模型費 | [README][readme] | P5 | |
| CL5 | 排程 agent | cron 排程，重開機後保留，不依附終端機 | — | 模型費 | [README][readme] | — | |
| CL6 | 訊息平台 | Telegram、Slack、Discord、Google Chat、WhatsApp、Linear；每個對話串對應一個 agent session；可設存取控制 | — | 免費 | [README][readme] | P2 | |
| CL7 | Headless CLI | 無互動、JSON 輸出，可放進 CI/CD | — | 模型費 | [README][readme] | — | |

### 2.2 Cline Kanban

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CL8 | 看板 | 在 git repo 根目錄 `npx kanban`，偵測已裝的 CLI agent，開本機網頁；每張卡是一個執行中的 agent 任務，顯示執行中、完成、卡住 | research preview；會用 CLI agent 的實驗功能，例如略過權限 | 免費 | [Kanban README][kanban]、[發表文][blog] | P2、P5 | |
| CL9 | 支援的 agent | Cline、Claude Code、Codex 等 | — | 自備 agent | [發表文][blog] | P3 | |
| CL10 | 拆任務 | 手動建卡，或在側邊聊天請 agent 拆任務；Kanban 會在該 session 注入管理看板的指示 | — | 免費 | [Kanban README][kanban] | P5 | |
| CL11 | 相依與自動開始 | 連結兩張卡；卡完成並移到垃圾桶時，連結的任務自動開始；配合自動 commit 形成連鎖 | — | 免費 | [Kanban README][kanban] | P5 | |
| CL12 | Worktree 隔離 | 每個任務開一個臨時 worktree；gitignore 的檔案（如 `node_modules`）用 symlink | — | 免費 | [Kanban README][kanban] | P5 | |
| CL13 | 即時狀態 | 用 hook 在卡片上顯示最新訊息或工具呼叫 | — | 免費 | [Kanban README][kanban] | — | |
| CL14 | 審查 | 點卡片看 agent 的 TUI 與 worktree 的 diff；自有 checkpoint 可看上次訊息後的 diff；點行留言送回 agent | — | 免費 | [Kanban README][kanban] | P6 | |
| CL15 | 出貨 | Commit 或 Open PR：送動態 prompt 請 agent 轉成 commit 或 PR 分支並處理衝突；可開自動 commit 略過審查 | — | 免費 | [Kanban README][kanban] | — | |
| CL16 | git 介面 | 瀏覽 commit 歷史、切分支、fetch、pull、push | — | 免費 | [Kanban README][kanban] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.1 節的出入**：02 依發表文寫「文章沒提 worktree」。Kanban README 寫明每個任務一個 worktree（CL12），也有行內留言回給 agent（CL14）。README 沒有提共享記憶。
- **人的介入**：Cline 的 Plan／Act 核准；Kanban 的 diff 留言與 Commit／PR 按鈕，可改成自動 commit。
- **形態**：Kanban 是本機網頁，不需要帳號。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 Cline README、Kanban README 與發表文。

[readme]: https://github.com/cline/cline/blob/main/README.md
[kanban]: https://github.com/cline/kanban/blob/main/README.md
[blog]: https://cline.bot/blog/announcing-kanban
