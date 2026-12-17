# Mastra：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README 與 Memory 文件（2026-12-17）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Mastra

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | TypeScript 的 AI 應用與 agent 框架；可嵌進 React、Next.js、Node，或獨立部署 | [README][readme] |
| 授權與費用 | 雙授權：核心 Apache-2.0；`ee/` 目錄是 Mastra Enterprise License，正式使用要企業授權 | [README][readme] |
| 開發工具 | `npm create mastra@latest`；本機 Mastra Studio（`localhost:4111`）建構、測試、管理 agent、工作流與工具 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 框架

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MA1 | 模型路由 | 一個介面接 40 家以上模型供應商 | — | 模型費自付 | [README][readme] | P3 | |
| MA2 | Agents | LLM＋工具自主迭代到完成 | 寫程式定義 | 免費 | [README][readme] | P3 | |
| MA3 | Workflows | 圖形式工作流引擎，明確控制多步流程 | 同上 | 免費 | [README][readme] | — | |
| MA4 | Human-in-the-loop | 暫停 agent 或工作流等使用者輸入或核准，狀態存進 storage 後恢復 | 介面要自己做 | 免費 | [README][readme] | P6 | |
| MA5 | MCP server | 把 agent、工具等以 MCP 對外 | — | 免費 | [README][readme] | P10 | |
| MA6 | 前端整合 | 可接 Vercel AI SDK UI、CopilotKit 等前端函式庫 | — | 免費 | [README][readme] | T2 | |
| MA7 | Evals 與觀測 | 內建評測與可觀測性 | — | 免費 | [README][readme] | P7 | |

### 2.2 記憶

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MA8 | 訊息歷史 | 存使用者訊息與 agent 回應，帶入最後 N 則 | 需要設定 storage | 免費 | [Memory][mem] | — | |
| MA9 | Observational Memory | 背景 agent 把舊訊息壓縮成 observation，取代越來越長的原始歷史；預設 thread 範圍 | 部分 storage（如 Cloudflare D1）不支援 | 免費＋模型費 | [Memory][mem] | — | |
| MA10 | Working memory | 存使用者、應用、任務的結構化資訊；預設 resource 範圍，同一個 `resourceId` 的 agent 跨 thread 共用 | 訊息歷史仍分開 | 免費 | [Memory][mem] | P1、T9 | |
| MA11 | Semantic recall | 從過去訊息檢索；同 thread 的插成訊息，其他 thread 的放進 system message | 要設 vector store 與 embedder | 免費 | [Memory][mem] | — | |
| MA12 | 子 agent 隔離 | 委派時子 agent 記憶自動隔離，`resourceId` 變成 `{父}-{名稱}`；直接呼叫時傳相同 resource、thread 才共用 | — | 免費 | [Memory][mem] | P5 | |
| MA13 | 多人 thread | 一個 thread 可由多個使用者共用 | — | 免費 | [Memory][mem] | P5 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **形態**：程式框架；介面、權限與部署由使用的人自己寫。
- **共享記憶**：以 `resourceId`、`threadId` 決定誰共用；存在設定的 storage。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README 與 Memory 文件。

[readme]: https://github.com/mastra-ai/mastra/blob/main/README.md
[mem]: https://mastra.ai/docs/memory/overview
