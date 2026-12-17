# Emdash：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Emdash Classic README（2026-12-17）、emdash.com 首頁與文件（Tasks、Providers、Automations）、v1 發佈文、YC 頁面；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Emdash

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | General Action 的「Agentic Development Environment」：每個任務一個 git worktree，平行跑多家 agent CLI，在 app 內審 diff、看 CI、開 PR | [README][readme] |
| 產品線 | **Emdash Classic**：開源桌面 app（macOS、Windows、Linux），仍會修 bug；**Emdash 2.0**：cloud-first 團隊產品，搶先體驗，新開發集中在這裡 | [首頁][site] |
| 公司 | YC W26，舊金山，YC 頁面列 4 人 | [YC][yc] |
| 授權與費用 | Classic 為 Apache-2.0、免費；Emdash 2.0 首頁沒有列價格 | [README][readme]、[首頁][site] |
| 規模 | 約 6.0k stars、10,459 commits（GitHub 頁面 2026-10-21 存檔） | [GitHub][gh] |
| 版本 | v1 穩定版 2026-04-24 發布 | [v1][v1] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Emdash Classic

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| EM1 | 任務與 worktree | `⌘N` 新增任務，可從 branch、issue 或 PR 開始；預設每個任務一個 worktree（`~/emdash/worktrees`），也可選既有 workspace 或不用 worktree | 不用 worktree 時變更不隔離（app 會警告）；文件建議用 tmux 讓終端機 session 持久 | 免費 | [Tasks][tasks] | P5 | |
| EM2 | 35 家 agent | 自動偵測 PATH 上的 CLI：Claude Code、Codex、Cursor、Amp、Devin、Goose、Kiro、OpenCode、Qwen Code、Copilot、Hermes Agent 等；Chat UI 或 TUI | 各家能力不同（EM3）；遠端主機上的 CLI 要在該機器安裝登入 | 自備各家訂閱或 key | [Providers][providers] | P3 | |
| EM3 | 能力矩陣 | 文件逐家標示 Auto-approve（略過檔案操作確認）、Resume（接續 session）、Hooks（回報工作中、等待輸入、完成以發通知） | hooks 是 Emdash 寫進 agent 使用者設定的標記項目，只在 Emdash 啟動的 session 生效 | 免費 | [Providers][providers]、[README][readme] | P6 | |
| EM4 | issue 來源 | 把 Linear、GitHub、Jira、GitLab、Asana、Notion、Featurebase、Monday.com、Forgejo、Plain、YouTrack 的 issue 送給 agent | — | 免費 | [README][readme]、[文件][docs] | — | |
| EM5 | 審查與合併 | diff 檢視、檔案編輯器、內建瀏覽器、CI/CD 檢查、建立與合併 PR；可並排跑多個 agent 比較 diff | 文件沒有描述核准或驗收條件 | 免費 | [README][readme]、[文件][docs] | P7 | |
| EM6 | 遠端開發 | SSH／SFTP 連遠端機器；SSH agent、金鑰、密碼、OpenSSH 憑證；憑證存作業系統 keychain | — | 免費 | [README][readme] | — | |
| EM7 | Library | 管理可重用的 prompts、skills、MCP servers | — | 免費 | [文件][docs] | Q2、T3 | |
| EM8 | Automations | cron 排程跑 agent prompt；可選新 worktree、既有 workspace 或 repo 根目錄；有歷史、狀態、錯誤，可把一次執行轉成一般任務；遠端專案由 Workspace Server 排程 | 只有 cron 與手動 Run now；文件沒有描述自動重試 | 免費 | [Automations][auto] | — | |
| EM9 | 隱私 | 本機 SQLite，不把程式碼或對話送到 Emdash 伺服器；遙測可關 | agent CLI 本身會把資料送到各自的供應商 | 免費 | [README][readme] | P1 | |

### 2.2 Emdash 2.0（搶先體驗）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| EM10 | 團隊雲端 | 任務可從 Emdash、Slack、Linear、GitHub、手機發起；筆電關掉後 agent 繼續跑；可測 app、修 CI、附視覺證據開 PR；首頁提到可經 ACP 接自訂 agent | 搶先體驗，沒有公開價格 | 未公開 | [首頁][site] | P2、P10 | |
| EM11 | 共享設定與管控 | 團隊共享開發環境、skills、MCP servers、密鑰；共享 session、即時預覽、SSO、角色、用量、跨供應商花費上限 | 同上 | 未公開 | [首頁][site] | P6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **共享狀態**：平行 agent 各在自己的 worktree；文件沒有描述 agent 之間共享上下文。
- **人的介入**：在 diff、CI、PR；文件沒有描述核准流程，Auto-approve 是逐 agent 的選項。
- **產品方向**：新開發轉到雲端團隊版，開源桌面版維持修 bug。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README、首頁、文件三頁、v1 發佈文（2026-04-24）、YC 頁面、GitHub 頁面存檔（2026-10-21）。

[readme]: https://github.com/generalaction/emdash/blob/main/README.md
[gh]: https://github.com/generalaction/emdash
[site]: https://emdash.com/
[yc]: https://www.ycombinator.com/companies/emdash
[v1]: https://emdash.com/blog/emdash-v1-stable
[docs]: https://emdash.com/docs
[tasks]: https://emdash.com/docs/tasks
[providers]: https://emdash.com/docs/providers
[auto]: https://emdash.com/docs/automations
