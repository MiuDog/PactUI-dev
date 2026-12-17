# AG-UI：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 README（AG-UI 1.0，2026-12-17）；沒有實作測試。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 AG-UI

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | agent 與使用者端應用之間的開放事件協定 | [README][readme] |
| 版本 | 1.0：規格凍結、有 JSON Schema，TypeScript、Python、.NET SDK 由規格產生，向下相容 | [README][readme] |
| 授權與費用 | MIT，免費 | [README][readme] |
| 定位 | 三個互補協定之一：MCP 給 agent 工具與上下文、A2A 讓 agent 互相合作、AG-UI 把 agent 帶到使用者面前；A2UI、MCP Apps 描述介面，AG-UI 是承載它們的執行期協定 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| AU1 | 執行模型 | 應用送一個 `RunAgentInput`（對話、前端提供的工具、共享狀態、上下文）；agent 回傳型別化事件串流；1.0 定義八類 31 種事件，只有執行生命週期是必要的 | — | 免費 | [README][readme] | P10、T1 | |
| AU2 | 傳輸 | HTTP＋SSE、HTTP＋Protobuf；middleware 可轉接其他來源的事件 | — | 免費 | [README][readme] | — | |
| AU3 | 共享狀態 | agent 與應用都能讀寫的型別化 store，以快照與 JSON Patch 同步 | 範圍是一次 agent 與應用的連線 | 免費 | [README][readme] | P1 | |
| AU4 | Human in the loop | 執行以 `interrupt` 結束；使用者核准、修改或拒絕，下一次執行接續 | 核准介面由應用自己做 | 免費 | [README][readme] | P6 | |
| AU5 | 前端工具 | agent 呼叫在應用端執行的工具並取回結果 | — | 免費 | [README][readme] | — | |
| AU6 | 生成式 UI | agent 渲染型別化元件，或經 A2UI、MCP Apps 的宣告式介面 | — | 免費 | [README][readme] | T2、T4 | |
| AU7 | Subagents 與推理 | 巢狀委派，每個事件標明來自哪個子 agent；顯示推理過程 | — | 免費 | [README][readme] | P5 | |
| AU8 | 多模態 | 使用者輸入與工具結果可含圖片、音訊、影片、文件 | — | 免費 | [README][readme] | — | |
| AU9 | 整合 | 合作：LangChain、CrewAI；內建：Microsoft Agent Framework、Google ADK 等；其他：Claude Agent SDK、Claude Managed Agents、Mastra、watsonx 等；部署：Amazon Bedrock AgentCore；客戶端：CopilotKit（React、Angular、Vue、React Native）、Slack、Teams、終端機 | — | 免費 | [README][readme] | P3、T1 | |
| AU10 | 起手 | `npx create-ag-ui-app` 產生前端（CopilotKit on Next.js 或終端機）接所選框架；Dojo 有每個功能的線上展示 | 範本預設呼叫 OpenAI | 免費＋模型費 | [README][readme] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **範圍**：定義 agent 與介面之間的執行期事件；不定義介面長相、不保存狀態。
- **和 02 第 2.5 節的出入**：02 寫 Claude Agent SDK 只有社群實作；README 現在把 Claude Agent SDK 與 Claude Managed Agents 列在 integrations 目錄（AU9），沒有標示是社群或官方。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 README。

[readme]: https://github.com/ag-ui-protocol/ag-ui/blob/main/README.md
