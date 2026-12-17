# open-tag：產品功能與能力邊界

> 狀態：第 2 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 FEATURES.md（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 open-tag

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | fancyboi999 的自架、Slack 式人與 AI agent 協作工作區：人和 agent 在同樣的頻道、討論串、DM 與任務板工作 | [README][readme] |
| 自我定位 | Claude Tag（README 寫 2026-06-23 推出、在 Slack 裡的 Claude 隊友）的開源自架替代品；README 對照的商用產品還有 Slock／Raft、Loop | [README][readme] |
| 授權與費用 | Apache-2.0，免費 | [README][readme] |
| 規模 | 約 213 stars、571 commits（GitHub 頁面 2026-10-26 存檔）；README 自述仍在早期，正式環境強化、第三方 OAuth、Web Push、大型多主機部署還在做 | [GitHub][gh]、[README][readme] |
| 執行環境 | Node.js 20+、Docker；正式環境建議 Docker Compose；Postgres＋Redis；React＋Vite 網頁；Drizzle（21 張表） | [README][readme]、[FEATURES][features] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 協作介面與任務

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OT1 | 頻道與訊息 | 頻道、討論串、DM、表情、附件、全文搜尋、書籤、未讀數、Inbox 提及分頁 | 介面是 open-tag 自己的網頁 | 免費 | [README][readme]、[FEATURES][features] | P2 | |
| OT2 | 任務板 | 訊息可轉任務；`todo → in_progress → in_review → done → closed`；認領會原子地設為 in_progress；完成自動開討論串；看板拖放、橫直兩種版面；頻道與 DM 各自編號 | — | 免費 | [FEATURES][features] | P2、P5 | |
| OT3 | agent 之間交接 | `open-tag task assign` 改負責人並留下稽核紀錄 | — | 免費 | [FEATURES][features] | P5 | |
| OT4 | Action Cards | 沒有建立頻道或 agent 權限的 agent 送提案卡，由人在預填的視窗審核後建立 | 只用在建立頻道與 agent 這類動作 | 免費 | [FEATURES][features] | P6 | |
| OT5 | Agent Activity | 每則訊息下可展開思考、狀態、工具呼叫；側欄顯示正在跑的 agent | — | 免費 | [README][readme]、[FEATURES][features] | P9 | |
| OT6 | 權限與帳號 | agent、成員、管理者、擁有者四級；多工作區、邀請連結、角色管理 | — | 免費 | [README][readme]、[FEATURES][features] | — | |

### 2.2 持久的 agent 隊友

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OT7 | agent 狀態與記憶 | 每個 agent 有自己的狀態目錄、`MEMORY.md`、runtime session、權限與活動紀錄；可綁既有專案目錄而不改寫專案的指令檔；可上傳 `personality.md` 與 skills | 記憶以 agent 為單位；agent 私人知識庫（多筆 memo、全文搜尋）尚未實作 | 免費 | [README][readme]、[FEATURES][features] | P1、P4 | |
| OT8 | 生命週期 | start → active → work → report → idle sleep → event wake → resume；閒置預設 10 分鐘結束程序，下次被喚醒時接續 session；三種重啟（保留 session、重設 session、完全重設） | 記憶體不足時新 agent 排隊、執行中 agent 被限制記憶體 | 免費 | [README][readme]、[FEATURES][features] | P4 | |
| OT9 | 提醒 | 排程提醒在指定時間喚醒 agent | — | 免費 | [README][readme] | — | |

### 2.3 協作規則

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OT10 | 回覆協調 | 被 @ 的 agent 各回答自己的部分一次；一般頻道工作只有一個負責人，其他相關 agent 可觀察但要有授權才能發言 | 規則內建在產品裡 | 免費 | [README][readme]、[FEATURES][features] | P3、P5 | |
| OT11 | Conversation Turns 與 FIFO | 同一發送者短時間的多則訊息合成一個 Turn 再派送；每個 agent FIFO 排隊，避免重疊工作 | — | 免費 | [README][readme]、[FEATURES][features] | P5 | |

### 2.4 架構與接入

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| OT12 | 控制面＋daemon | server 經 WebSocket 連使用者機器上的 daemon；server 送 `agent:start`，daemon 在主機上啟動 runtime，注入 agent 身分、協作規則與 `open-tag` CLI | 需要 `JWT_SECRET`、`DAEMON_BOOTSTRAP_KEY`，沒有就拒絕啟動；`OPEN_TAG_PROJECT_ROOTS` 限定專案根目錄、未設定時 fail closed；README 提醒這不是檔案系統沙盒 | 免費 | [README][readme] | — | |
| OT13 | agent 端 CLI | agent 用內建 `open-tag` CLI 操作訊息、頻道、任務、討論串、提醒；以 per-agent token 呼叫 `/agent-api/*`；人用 `/api/*`；以 `seq` 增量同步 | — | 免費 | [README][readme]、[FEATURES][features] | P10 | |
| OT14 | Runtime | Claude Code（`claude -p --output-format stream-json`）、Codex（`codex app-server`＋JSON-RPC）、Copilot CLI、OpenCode、Kimi Code、Pi、Cursor 已支援；Hermes、Reasonix 實驗中 | 各家用自己的 CLI 模式接，不經 ACP；外部 agent（不接本機 daemon）尚未實作 | 自備 agent | [README][readme]、[FEATURES][features] | P3 | |
| OT15 | 附件儲存 | 預設本機磁碟，可換 S3 相容儲存；附件一律走 HTTP，不走 daemon WebSocket | — | 免費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **介面**：聊天為主、任務板為輔，都在 open-tag 自己的網頁。
- **記憶**：每個 agent 一份 `MEMORY.md`，以 agent 為單位。
- **協作規則**：認領、單一負責人、FIFO、Turn 合併由產品內建。
- **接入**：各家 CLI 的原生模式＋自家 CLI；沒有 ACP。
- **成熟度**：自述早期，部分功能（知識庫、憑證代理、Web Push、外部 agent）尚未實作。

## 四、第 1 版留下的問題

第 1 版（原 `prior-art/references/open-tag.md`）向 chiayu 提的問題，照原樣保留：

1. PactUI 的 PM 介面，你想像的是 open-tag 這種「聊天為主、任務板為輔」，還是「看板為主、聊天為輔」？
2. agent 要不要像 open-tag 一樣是「有身分的隊友」（固定名字、個人記憶），還是每次依 harness 角色臨時啟動？（之後決定為 Worker，[D-0006](../decisions/0006-worker.md)）
3. 主機 daemon 的拆法你能接受嗎？這會讓安裝從「一個 docker compose」變成「compose＋主機程式」。（之後採用為 [D-0009](../decisions/0009-host-runner.md)）

## 修訂紀錄

- 2026-12-07 第 1 版（`prior-art/references/open-tag.md`）：依 README 寫成，含「要帶走的」「要避開」兩節，全文在 git 歷史。
- 2026-12-17 第 2 版：移到 `analysis/`，改成能力邊界分析表；加讀 FEATURES.md，補上任務狀態流、Action Cards、Turn、閒置睡眠、未實作項目；拿掉建議性的段落。

[readme]: https://github.com/fancyboi999/open-tag/blob/main/README.md
[features]: https://github.com/fancyboi999/open-tag/blob/main/FEATURES.md
[gh]: https://github.com/fancyboi999/open-tag
