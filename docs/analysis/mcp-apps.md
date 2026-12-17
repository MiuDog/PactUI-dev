# MCP Apps：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 MCP 部落格發表文（2026-01-26）與 ext-apps repo 的 README（2026-12-17）；沒有實作測試。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 MCP Apps

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | MCP 第一個官方擴充：工具回傳互動介面（表單、儀表板、視覺化、多步流程），畫在對話裡 | [發表文][blog] |
| 來歷 | 2025-11 由 MCP、OpenAI 與 MCP-UI 共同提出；建在 MCP-UI 與 OpenAI Apps SDK 的做法上，MCP-UI 仍持續 | [發表文][blog] |
| 授權與費用 | SDK 與規格 repo 為 Apache-2.0，免費 | [README][readme] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MP1 | 運作方式 | 工具以 `_meta.ui.resourceUri` 宣告 `ui://` 資源（打包好的 HTML／JS）；LLM 呼叫工具後，宿主取資源、在沙盒 iframe 顯示；雙方以 `postMessage` 上的 JSON-RPC 溝通，UI 可經宿主呼叫其他工具 | 畫在哪裡、多大由宿主決定 | 免費 | [發表文][blog]、[README][readme] | T2、T4 | |
| MP2 | 安全 | iframe 沙盒、預先宣告的範本（宿主可先審 HTML）、可記錄的 JSON-RPC 訊息、宿主可要求使用者核准 UI 發起的工具呼叫 | 文中仍建議連線前審查 MCP server | 免費 | [發表文][blog] | P6、T6 | |
| MP3 | 支援的宿主 | 首發：Claude（網頁、桌面）、Goose、VS Code Insiders、ChatGPT；完整清單在 client matrix | 各宿主支援程度不同 | 隨宿主 | [發表文][blog]、[README][readme] | T2 | |
| MP4 | 開發用 skills | repo 附四個 Agent Skills：從零建 app、從 OpenAI App 遷移、替既有 MCP server 加介面、把網頁 app 改成混合版；Claude Code 可從外掛市集安裝 | — | 免費 | [README][readme] | T3 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **介面的位置**：介面放在宿主的對話裡，由宿主渲染與限制。
- **與其他協定**：AG-UI 把 MCP Apps 當成一種生成式介面規格來承載（見 [AG-UI](ag-ui.md)）。

## 修訂紀錄

- 2026-12-17 第 1 版：讀發表文與 README。

[blog]: https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/
[readme]: https://github.com/modelcontextprotocol/ext-apps/blob/main/README.md
