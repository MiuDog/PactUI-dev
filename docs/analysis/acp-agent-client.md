# AcpAgentClient：產品功能與能力邊界

> 狀態：第 2 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 `docs/acp-projection.md`（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 AcpAgentClient

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | ClickPM 的多 agent 桌面客戶端，所有 agent 都只經 ACP 接入；Claude Agent、Codex、Cursor、pi、DeepSeek Harness 共用同一套對話卡片、檔案與終端機面板、權限與登入流程 | [README][readme] |
| 狀態 | **已停止維護並封存**。README 頂端寫明原因是對 ACP 生態現況失望：標準碎片化嚴重、各 upstream 實作有細微差異、維護與相容成本遠超過業務價值；前作 `gpui-pi` 同樣封存 | [README][readme] |
| 授權與費用 | GPL-3.0-or-later（有 10 個檔案改寫自 Zed 原始碼），免費、不商用 | [README][readme] |
| 版本 | v1.5.2，Windows x64；macOS 原始碼與建置腳本已就緒；Linux 未做；安裝檔未簽章 | [README][readme] |
| 技術 | Flutter 殼＋Rust 核心（同程序 cdylib，經 flutter_rust_bridge v2）；核心建在官方 ACP rust-sdk 上；agent 以子程序經 stdio 跑 ACP JSON-RPC | [README][readme] |
| 資料 | `%APPDATA%\AcpAgentClient\`：`settings.json`、session 索引、已安裝 agent、日誌 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 客戶端功能

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AC1 | 對話紀錄 | markdown（程式碼高亮、表格、Mermaid、數學式）、思考摺疊、工具呼叫卡（含失敗與取消）、diff、嵌入式終端機、子 agent 委派、計畫、上下文壓縮、圖片 | 前端只吃原始 ACP 訊息，不為個別 agent 寫特例 | 免費 | [README][readme] | P2、P10 | |
| AC2 | 輸入框 | `@` 引用、`/` 指令、貼圖與附件；mode、model、thought level 由 agent 自己宣告；上下文用量浮窗 | — | 免費 | [README][readme] | — | |
| AC3 | 權限與互動 | 權限授權卡（可選範圍）、表單與連結兩種 elicitation、「等待確認」狀態 | 綁在本 app 的介面 | 免費 | [README][readme] | P6 | |
| AC4 | Session 管理 | 只列目前專案的 session，依最後發訊排序；執行中動畫、完成未讀點；依回合跳轉；Restore／Regenerate；可「掛起」（`session/close`）轉唯讀；側欄分 ACTIVE、PINNED、HISTORY | session 以本機專案分組 | 免費 | [README][readme] | — | |
| AC5 | Agent 安裝 | 從官方 ACP registry 安裝（截圖時 43 筆），`npx` 與 `binary` 兩種發佈，binary 驗 sha256；沒有 Node 時下載受管理的 Node；有新版時並排安裝、通過才切換 | — | 免費 | [README][readme] | P3 | |
| AC6 | 認證 | Agent Auth（agent 自己開瀏覽器）與 Terminal Auth（內建終端機跑登入指令）；重點驗證 Claude Agent、Codex、Cursor、pi、DeepSeek Harness 五個 | — | 自備各家訂閱或 key | [README][readme] | P3 | |
| AC7 | ACP 流量面板 | 逐行檢視去敏後的原始 JSON-RPC，同步寫入 `logs/acp-*.log` | — | 免費 | [README][readme] | P9 | |

### 2.2 ACP 研究結果（`docs/acp-projection.md`，2026-09-11）

作者對 ACP spec 與 rust-sdk 做的源碼級研究。這一節列的是 ACP 本身的事實與邊界。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AC8 | 會話流的種類 | 可投影 15 種 `session/update`：穩定 v1 有 11 種，rust-sdk `unstable` 再開 4 種（`plan_update`、`plan_removed`、`compaction_update`、`compaction_summary_chunk`） | `notice` 存在於協定 repo 但 sdk 不轉發，收到會被靜默丟棄 | — | [研究][projection] | P10 | |
| AC9 | 能力門 | client 在 `initialize` 宣告什麼能力，agent 才會送什麼 | 不宣告就收不到 | — | [研究][projection] | P10 | |
| AC10 | 協定沒有的部分 | client 必須自己做 8 項：工具呼叫的「已取消」狀態、訊息邊界與分組、時間戳、先到的 `tool_call_update`、終端機釋放後的輸出保留、思考區塊的摺疊單位、每回合邊界、使用者訊息的本機回顯 | — | — | [研究][projection] | P10 | |
| AC11 | 工具呼叫與計畫的語意 | 工具狀態只有 `pending`、`in_progress`、`completed`、`failed`；集合欄位（`content`、`locations`）更新是整體取代；穩定版 `plan` 整份取代、沒有 id | 沒有 `cancelled`；Rust 端遇到未知狀態整則通知反序列化失敗 | — | [研究][projection] | P10 | |
| AC12 | 私有擴充 | claude-agent-acp 與 codex-acp 另有 JetBrains AIR 的 `_meta` 擴充（子 agent session、非同步任務、配額、檔案變更回報），只有 client 宣告才會送 | 不在任何 ACP schema 裡 | — | [研究][projection] | P10 | |
| AC13 | 版本 | 線上協定 v1，JSON Schema 1.21.0；v2 仍是草案 | — | — | [研究][projection] | P10 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **狀態**：已封存，原因是 ACP 實作碎片化與相容成本。
- **角色**：純 ACP client；沒有共享狀態、多 agent 協作或伺服器形態。
- **ACP 本身**：穩定 v1 的會話流有 11 種更新；client 要自己補 8 項呈現狀態；部分 agent 功能在私有 `_meta` 擴充裡。

## 四、第 1 版留下的問題

第 1 版（原 `prior-art/references/acp-agent-client.md`）向 chiayu 提的問題，照原樣保留：

1. 你參考它，是看中它的介面呈現（對話卡片、diff、終端機），還是它的 ACP client 實作？如果是前者，PactUI 的 PM 網頁介面要不要也有「開發者式」的對話視圖？
2. 它的「多 agent 並排」是你想像中多 agent 的樣子，還是你要的是 agent 之間會互相溝通的協作？

## 修訂紀錄

- 2026-12-07 第 1 版（`prior-art/references/acp-agent-client.md`）：依 README 寫成，含「要帶走的」「要避開」兩節，全文在 git 歷史。
- 2026-12-17 第 2 版：移到 `analysis/`，改成能力邊界分析表；記下專案已封存與原因；加讀 `docs/acp-projection.md`；拿掉建議性的段落。

[readme]: https://github.com/ClickPM/AcpAgentClient/blob/main/README.md
[projection]: https://github.com/ClickPM/AcpAgentClient/blob/main/docs/acp-projection.md
