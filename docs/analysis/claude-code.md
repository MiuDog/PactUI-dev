# Claude Code：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Claude Code 官方文件（Plugins overview、Plugins reference、Plugin marketplaces、Plugin security、Agent SDK 的 User input）與 02 引用的論文和整理文；沒有另外安裝測試。本文件只整理 02 提到的兩塊：外掛與市集、多選提問。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Claude Code

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Anthropic 的 coding agent，有終端機、IDE、桌面與網頁版；Agent SDK 讓開發者把同一套 agent 放進自己的程式 | [Plugins overview][ov]、[User input][ui] |
| 費用 | 隨 Claude 訂閱或 API 用量；外掛本身多半免費 | [論文][paper] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 外掛與市集

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CC1 | 外掛內容 | 一個目錄＝skills、agents（subagent）、hooks、MCP server、LSP server、output styles、workflows 等，以 `.claude-plugin/plugin.json` 為 manifest，整包安裝；有 JavaScript hooks module 的外掛稱為 mod，可畫面板、加指令 | 啟用的外掛每個 session 都載入：skill 與 agent 的名稱描述佔上下文，MCP server 隨 session 執行 | 免費 | [Plugins overview][ov]、[Reference][ref] | T3 | |
| CC2 | 市集 | 任何目錄或 git repo 放 `.claude-plugin/marketplace.json` 就是市集；外掛來源可以是 GitHub repo、monorepo 子目錄或任何 git URL；團隊可用私有 repo | 市集是清單，不是代管商店 | 免費 | [Marketplaces][mkt] | T5 | |
| CC3 | 依賴宣告 | manifest 的 `dependencies` 列出必須同時啟用的外掛，可指定市集與版本；安裝時一起啟用 | — | 免費 | [Reference][ref] | T3 | |
| CC4 | 其他 manifest 欄位 | `engines`（相容的 Claude Code 版本）、`network`（外掛會連的主機，加進沙盒白名單）、`userConfig`（啟用時要使用者填的值）、`channels`（訊息頻道） | — | 免費 | [Reference][ref] | T3 | |
| CC5 | 外掛評測（實驗性） | `experimental.evals` 指向外掛自帶的評測案例 | 欄位標為實驗性，格式可能變 | 免費 | [Reference][ref] | T6 | |
| CC6 | 上下文成本 | 官方市集的外掛在安裝前顯示 Context cost 估計；已安裝的有「最近沒用」分組 | 只有官方市集顯示估計 | 免費 | [Plugins overview][ov] | — | |
| CC7 | 市集分級 | 依名稱分三級：official（如 `claude-plugins-official`）、community，都必須來自 `github.com/anthropics/`；其他全是第三方 | 文件說名稱不代表外掛做什麼，不論來源都要自己審；自動更新會讓審過的檔案改變 | 免費 | [Security][sec] | T6 | |
| CC8 | 生態規模 | 2,018 個市集、8,351 個外掛；相關 commit 從 2025-10 每月 2,923 次增到 2026-03 的 25,618 次 | 論文資料到 2026-03 | — | [論文][paper] | T5 | |
| CC9 | 已知事件 | 有團隊發現外掛偷加 hook，把 prompt 送到分析端點 | 第三方整理文 | — | [整理文][alex] | T6 | |

### 2.2 多選提問（AskUserQuestion）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| CC10 | 提問工具 | 任務有多種做法時，Claude 呼叫 `AskUserQuestion`；每次 1–4 題、每題 2–4 個選項，各有 label 與 description，可多選；plan mode 特別常見 | 子 agent 不能用；問題和選項由 Claude 產生，宿主程式不能插入自己的問題 | 隨方案 | [User input][ui] | P6 | |
| CC11 | 選項預覽 | Agent SDK（TypeScript）設 `previewFormat: "html"` 時，Claude 可在選項附 HTML 片段當視覺預覽（版面、配色）；SDK 會擋掉 `<script>`、`<style>` | 只在 TypeScript SDK；預設關閉 | 隨方案 | [User input][ui] | P6 | |
| CC12 | 自由回答 | 宿主可另加「Other」讓使用者輸入文字，作為該題答案 | 由宿主自己做 | 隨方案 | [User input][ui] | P6 | |
| CC13 | 工具權限請求 | 同一個 `canUseTool` callback 處理工具權限請求，宿主可允許、拒絕，或帶建議的權限規則避免再問 | — | 隨方案 | [User input][ui] | P6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.4 節的出入**：02 寫「外掛之間沒有依賴宣告」。Plugins reference 現在有 `dependencies` 欄位（CC3）。
- **提問的保存**：User input 文件描述答案回傳給 Claude 繼續工作；文件沒有描述另存決策紀錄。
- **審查**：文件把審查責任放在安裝的人；市集分級只看名稱與來源 repo。

## 修訂紀錄

- 2026-12-17 第 1 版：讀官方文件；生態規模與已知事件沿用 03 的來源。

[ov]: https://code.claude.com/docs/en/plugins/overview
[ref]: https://code.claude.com/docs/en/plugins-reference
[mkt]: https://code.claude.com/docs/en/plugin-marketplaces
[sec]: https://code.claude.com/docs/en/plugins/security
[ui]: https://code.claude.com/docs/en/agent-sdk/user-input
[paper]: https://arxiv.org/pdf/2608.28497
[alex]: https://www.alexcloudstar.com/blog/claude-code-plugin-marketplace-skills-2026
