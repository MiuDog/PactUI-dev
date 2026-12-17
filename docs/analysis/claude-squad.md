# Claude Squad：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Claude Squad

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | smtg-ai 的終端機 TUI，用 tmux＋git worktree 在一個視窗裡管理多個 Claude Code、Codex、Gemini、Aider 等 agent | [README][readme] |
| 授權與費用 | AGPL-3.0，免費 | [README][readme] |
| 規模 | 約 8.8k stars、222 commits（GitHub 頁面 2026-11-10 存檔） | [GitHub][gh] |
| 執行環境 | Homebrew 或安裝腳本，指令名 `cs`；需要 tmux 與 gh；設定在 `~/.claude-squad/config.json` | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CS1 | 隔離 session | 每個 agent 一個 tmux session，各自在 git worktree 的 branch 上工作 | 只在本機一台機器 | 免費 | [README][readme] | P5 | |
| CS2 | Session 管理 | `n`／`N` 新增（N 附 prompt）、`D` 刪除、`↵` 進入繼續下指令、`ctrl-q` 離開 | 只有 TUI | 免費 | [README][readme] | P2 | |
| CS3 | 暫停與恢復 | `c` 先 commit 再暫停 session，`r` 恢復 | — | 免費 | [README][readme] | — | |
| CS4 | 審查與推送 | `tab` 切換預覽與 diff 分頁；`s` commit 並 push 到 GitHub | 沒有留言或核准流程 | 免費 | [README][readme] | P6 | |
| CS5 | 任意程式 | 預設 `claude`；`-p` 指定任意指令，例如 `codex`、`gemini`、`aider --model ollama_chat/gemma3:1b` | 只要能在終端機跑；沒有協定層的整合 | 自備 agent | [README][readme] | P3 | |
| CS6 | Profiles | config 的 `profiles` 陣列定義多組命名的啟動指令，建立 session 時左右切換 | — | 免費 | [README][readme] | P3 | |
| CS7 | 自動接受 | `-y`／`--autoyes`（實驗性）自動接受 Claude Code 與 Aider 的確認提示，讓任務在背景完成 | 實驗性；只列 Claude Code 與 Aider | 免費 | [README][readme] | P6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **形態**：單機 TUI，沒有伺服器、網頁或多人功能。
- **共享狀態**：只有 session 清單與 worktree；文件沒有描述共享上下文或記憶。
- **人的介入**：在 diff 分頁看結果；確認提示可以全部自動接受。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 GitHub 頁面存檔（2026-11-10）。

[readme]: https://github.com/smtg-ai/claude-squad/blob/main/README.md
[gh]: https://github.com/smtg-ai/claude-squad
