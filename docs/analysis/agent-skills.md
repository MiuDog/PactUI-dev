# Agent Skills：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 agentskills repo 的 README 與 Anthropic 捐贈公告（2026-10-22）；沒有另外測試。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Agent Skills

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | 給 agent 加能力的開放格式：一個資料夾放一份 `SKILL.md`，可附腳本、參考文件、素材 | [README][readme] |
| 治理 | Anthropic 發起，2025-12 公開；2026-10-22 把標準、名稱、GitHub 組織與 agentskills.io 捐給 Linux 基金會底下的 Agentic AI Foundation（AAIF）；由 Anthropic、Google、OpenAI 等公司的工程師維護 | [公告][news] |
| 授權與費用 | 程式 Apache-2.0、文件 CC-BY-4.0；免費 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AS1 | 格式 | `SKILL.md` 至少有 `name` 與 `description` 的 metadata，加上指示；選用 `scripts/`、`references/`、`assets/` | 格式本身沒有依賴或版本宣告（README 未提） | 免費 | [README][readme] | T3 | |
| AS2 | 漸進載入 | 啟動時只載入名稱與描述；任務符合時才讀全文；需要時才執行腳本或讀參考檔 | — | 免費 | [README][readme] | — | |
| AS3 | 跨產品 | 一份 skill 給所有相容的 agent 用；70 個以上平台整合，含 ChatGPT、Cursor、GitHub Copilot、VS Code；也有人替 Codex、OpenCode 寫了載入器 | 各平台怎麼安裝、放哪裡由各平台決定 | 免費 | [公告][news] | T5 | |
| AS4 | 規模 | 已發佈 100 萬個 skill、安裝近 2.8 億次（2026-10-22） | — | — | [公告][news] | T5 | |
| AS5 | 路線圖 | 提議中的路線圖：版本化發佈、正式提案流程、給作者與安裝者的安全指引 | 還是提議 | — | [公告][news] | T6 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **範圍**：只定義檔案格式與載入方式；發佈、安裝、審查由各平台或各市集處理（見 [Claude Code](claude-code.md)、[Cursor](cursor.md)、[Codex](codex.md)）。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與捐贈公告。

[readme]: https://github.com/agentskills/agentskills/blob/main/README.md
[news]: https://www.anthropic.com/news/donating-agent-skills-to-the-agentic-ai-foundation
