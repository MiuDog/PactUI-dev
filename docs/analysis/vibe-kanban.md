# Vibe Kanban：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）、官網、停運公告、文件索引與 MCP server 文件；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Vibe Kanban

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | BloopAI 的開源工具：在看板上規劃 issue，再為 issue 開 workspace 讓 coding agent 執行，人審 diff 與合併 | [README][readme] |
| 營運狀態 | 2026-04-10 公告：Bloop 因找不到商業模式結束營運；遠端服務（看板 issue、留言、專案、組織）保留 30 天後移除，本機 workspace 繼續可用；專案轉為社群維護的開源版 | [停運公告][shutdown] |
| 授權與費用 | Apache-2.0，免費；原有付費訂閱已終止 | [GitHub][gh]、[停運公告][shutdown] |
| 規模 | 約 28.1k stars（GitHub 頁面 2026-09-20 存檔） | [GitHub][gh] |
| 執行環境 | `npx vibe-kanban`；需先在本機登入各家 agent CLI；Rust 後端＋Node 前端；團隊功能要用 Docker Compose 自架 Self-Hosted Cloud | [README][readme]、[文件索引][docs] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 規劃

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| VK1 | 看板 issue | 建立、排優先度、指派；子 issue、標籤、issue 關聯；看板與清單檢視、篩選排序、自訂看板 | 組織、成員、共享 issue 在停運後要自架 Self-Hosted Cloud 才有 | 免費 | [README][readme]、[文件索引][docs] | P2 | |
| VK2 | issue 狀態自動更新 | agent 開始、PR 建立或合併時 issue 狀態自動改變 | — | 免費 | [官網][site] | P2、P7 | |

### 2.2 執行

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| VK3 | Workspace | 每個 workspace 給 agent 一個 branch（git worktree）、終端機與 dev server；自動建 worktree、跑 setup script | 文件沒有描述 workspace 之間共享上下文 | 免費 | [README][readme]、[官網][site] | P5 | |
| VK4 | 多 repo 與多 session | 一個 workspace 可含多個 repo、多個 session；斜線指令、指令列 | — | 免費 | [文件索引][docs] | P5 | |
| VK5 | 支援的 agent | Claude Code、Codex、Gemini CLI、GitHub Copilot、Amp、Cursor Agent CLI、OpenCode、Factory Droid、CCR、Qwen Code；以 Agent Profile 設定參數 | 直接啟動各家 CLI，不經 ACP | 自備各家訂閱或 key | [README][readme]、[文件索引][docs] | P3 | |
| VK6 | 從 PR 接手 | 從任一 PR 開專屬 worktree，讓 agent 繼續改 | — | 免費 | [官網][site] | — | |

### 2.3 審查與預覽

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| VK7 | Diff 審查 | 變更面板看 diff、逐行留言，留言直接送回 agent | 文件沒有描述核准機制 | 免費 | [README][readme] | P6 | |
| VK8 | 內建瀏覽器 | devtools、inspect mode、裝置模擬；點選元件要求修改 | — | 免費 | [README][readme]、[官網][site] | — | |
| VK9 | PR | AI 產生 PR 描述、建立並合併；整合 GitHub、Azure Repos、VS Code 擴充 | — | 免費 | [README][readme]、[文件索引][docs] | — | |

### 2.4 接入與部署

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| VK10 | Vibe Kanban MCP Server | 本機 stdio（`npx -y vibe-kanban@latest --mcp`）；工具分 context、組織、專案、issue（建立、更新、指派、標籤、關聯）、repo 腳本、workspace 與 session（`start_workspace`、`run_session_prompt`、`get_execution`）；外部 client 或 Vibe Kanban 內的 agent 都可用 | 只能本機用，沒有公開 URL；組織、issue、標籤類工具要連自架 cloud，否則回錯誤 | 免費 | [MCP 文件][mcp] | P10 | |
| VK11 | 遠端存取 | 預設綁 `127.0.0.1`；`VK_ALLOWED_HOSTS`、`VK_ALLOWED_ORIGINS` 防 DNS rebinding；可經 Cloudflare Tunnel、ngrok、Tailscale 開啟；遠端部署可設 Remote SSH 讓「Open in VSCode」接回本機編輯器 | 要手動設定允許的主機與來源 | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **營運**：公司已結束營運，專案轉社群維護；遠端團隊服務只能自架。
- **共享狀態**：狀態是 issue 與 workspace；文件沒有描述 workspace 之間共享上下文或記憶。
- **核准**：文件沒有描述 agent 執行時的核准機制；人的介入在 diff 留言與 PR。
- **接入**：直接啟動各家 CLI；MCP server 只能本機使用。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、官網、停運公告（2026-04-10）、文件索引、MCP server 文件、GitHub 頁面存檔（2026-09-20）。

[readme]: https://github.com/BloopAI/vibe-kanban/blob/main/README.md
[gh]: https://github.com/BloopAI/vibe-kanban
[shutdown]: https://vibekanban.com/blog/shutdown
[site]: https://www.vibekanban.com/
[docs]: https://www.vibekanban.com/docs/llms.txt
[mcp]: https://www.vibekanban.com/docs/integrations/vibe-kanban-mcp-server
