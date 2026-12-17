# Zed：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README、zed.dev/acp、官方文件（External Agents、Agent Panel、Collaboration）與部落格（ACP Registry、Parallel Agents、Delta）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Zed

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Zed Industries 的高效能多人程式編輯器（Atom 與 Tree-sitter 作者）；Agent Client Protocol（ACP）的發起者 | [README][readme]、[ACP][acp] |
| 授權與費用 | 編輯器以 GPL-3.0-or-later 為主，部分元件 Apache-2.0；ACP 是 Apache 授權的開放標準 | [README][readme]、[ACP][acp] |
| 平台 | macOS、Linux、Windows；網頁版還在討論 | [README][readme] |
| 相關產品 | Delta：Zed 團隊做的多人＋agent 協作 app，2026-08-12 宣布，私人 beta | [Delta][delta] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 ACP 生態

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| ZD1 | ACP client 清單 | 已接 ACP 的編輯器或 client：Zed、JetBrains IDE、VS Code、AionUi、Emacs、marimo、Neovim、Obsidian、DeepChat、Tidewave、Web Browser（AI SDK）等 | — | 免費 | [ACP][acp] | P2、P10 | |
| ZD2 | ACP agent 清單 | 約 60 個：Claude Agent、Codex CLI、Gemini CLI、GitHub Copilot、Cursor、Cline、Goose、OpenCode、OpenHands、Devin、Amp、Qwen Code 等 | 部分標「ACP Registry」、部分標「Via Adapter」，頁面沒有說明差別 | 自備各家訂閱或 key | [ACP][acp] | P3、P10 | |
| ZD3 | ACP Registry | 2026-01-28 上線；agent 註冊一次就出現在所有支援 registry 的 client；以 PR 提交上架；JetBrains 推動了 registry 規格，Zed 與 JetBrains IDE 內建支援 | 公告沒有列 agent 數量 | 免費 | [Registry][registry] | P3、T3 | |

### 2.2 External Agents（Zed 當 ACP client）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| ZD4 | 安裝與自訂 | `zed: acp registry` 或設定頁安裝；也可在 `agent_servers` 自訂 `command`、`args`、`env` | 以擴充套件提供 agent 的方式已棄用、遷到 registry；移除 agent 不會解除安裝或登出 | 免費 | [External Agents][external] | P3 | |
| ZD5 | 責任切分 | agent 在自己的程序跑，自己負責 runtime、認證、模型、工具、設定；Zed 在 Agent Panel 與 Threads Sidebar 主持對話 | Zed 的 Agent Profiles 與 Skills 一般不適用外部 agent；Zed 設定的 API key 不會自動給外部 agent | 自備 | [External Agents][external] | P10 | |
| ZD6 | MCP 與權限轉送 | Zed 設定的 MCP servers 可能經 ACP 轉給 agent；Zed 的 ACP 轉送權限可能套用 | 文件寫「可能」：agent 也可能讀自己的 MCP 設定，原生權限依 agent 而定 | 免費 | [External Agents][external] | P6、P10 | |
| ZD7 | 匯入歷史 | 可把外部 agent 既有的 thread 匯入 Thread History | 沒有工作目錄的 session 會略過 | 免費 | [External Agents][external] | P1 | |

### 2.3 Agent Panel 與平行 agent

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| ZD8 | Threads | 多個 thread 同時跑，Threads Sidebar 依專案分組；Thread History 跨專案保存，可封存還原 | — | 免費 | [Agent Panel][panel] | P2、P5 | |
| ZD9 | 平行 agent（2026-04-22） | 一個視窗多個 agent；每個 thread 可選不同 agent；可控制每個 agent 能存取的資料夾與 repo；一個 thread 可跨多個 repo；可為單一 thread 開獨立 worktree | 文件沒有描述 thread 之間共享上下文 | 免費 | [Parallel][parallel] | P5 | |
| ZD10 | 工具與權限 | Agent Profiles 決定 Zed Agent thread 可用的內建與 MCP 工具；Tool Permissions 設定 gated 工具允許、拒絕或確認 | Profiles 只適用 Zed 自家 agent | 免費 | [Agent Panel][panel] | P6 | |
| ZD11 | 審查變更 | 列出編輯的檔案與行數，多檔 review 逐 hunk 接受或拒絕；「跟隨 agent」讓編輯器跳到 agent 碰到的檔案 | — | 免費 | [Agent Panel][panel] | P7 | |
| ZD12 | 對話操作 | 編輯後重送、排隊或中途引導訊息、`@` 引用檔案、thread、skill、URL；自動壓縮；切模型；通知 | — | 免費 | [Agent Panel][panel] | — | |

### 2.4 多人協作

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| ZD13 | 即時協作 | 多人即時編輯；Channels（持久的團隊房間，含共享專案與語音）；聯絡人與私人通話 | 分享專案會讓協作者存取你的本機檔案；需要登入 | 免費 | [Collaboration][collab] | P2 | |
| ZD14 | Delta | 多人一起和 agent 寫程式並審查：留言錨定在程式碼行上；thread 私有直到分享；每人有即時同步的本機副本；雲端 runner 讓 agent 在筆電關掉後繼續；瀏覽器直接開分享的 thread；Claude Code session 即時同步進 Delta thread；DeltaDB 與 git 並存，記錄 commit 之間的編輯 | 私人 beta，獨立 app；以程式碼與 thread 為中心 | 未公開 | [Delta][delta] | P1、P2、P9 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **角色**：Zed 是 ACP client 與協定發起者；agent 的認證、模型、工具由 agent 自己負責。
- **ACP 行為**：External Agents 文件中 MCP 轉送與權限都寫「可能」，實際依 agent 而定。
- **共享狀態**：平行 agent 各自為 thread；跨人協作在 Channels 與 Delta，Delta 以程式碼與 thread 為中心。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、zed.dev/acp、文件三頁、部落格三篇。[02](../02-product-overlap-analysis.md) 2.1 的「Zed 等 ACP 編輯器」以本文件為準。

[readme]: https://github.com/zed-industries/zed/blob/main/README.md
[acp]: https://zed.dev/acp
[registry]: https://zed.dev/blog/acp-registry
[external]: https://zed.dev/docs/ai/external-agents
[panel]: https://zed.dev/docs/ai/agent-panel
[parallel]: https://zed.dev/blog/parallel-agents
[collab]: https://zed.dev/docs/collaboration/overview
[delta]: https://zed.dev/blog/introducing-delta
