# Make：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Make 價目頁與 MCP 頁（2026-12-16 存檔）、範本採用報告（2026-08-17）；沒有註冊、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Make

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | Make（前身 Integromat）的雲端視覺化自動化平台，以 scenario 串接 3,500 個以上 app | [價目][pricing] |
| 授權與費用 | 商用 SaaS，不開源；Free 每月 0 美元（1,000 credits、2 個啟用中 scenario、最短 15 分鐘間隔）、Core 12 美元、Pro 21 美元、Teams 38 美元（各 10,000 credits）、Enterprise 另議；頁面標年繳省 25%，沒寫清楚顯示的是哪種繳法 | [價目][pricing] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| MK1 | Scenarios | 視覺化建構，有 router 與 filter；Core 起不限啟用數、可每分鐘排程、可用 Make API | Free 只能 2 個 | 依 credits | [價目][pricing] | Q1 | |
| MK2 | AI agents | 所有方案都有 | 價目頁只列名稱 | 依 credits | [價目][pricing] | Q1 | |
| MK3 | MCP server | 把 scenario 變成 MCP 工具給 ChatGPT、Claude、Cursor 等呼叫；可指定哪些參數由 AI 填、哪些固定；也能讓 AI 管理組織的資料夾、scenario、團隊 | 頁面沒寫驗證方式與權限範圍 | 所有方案含，只計 scenario 用的 credits | [MCP][mcp] | P10、T3 | |
| MK4 | MCP client | scenario 或 AI agent 可接其他 MCP server | — | 同上 | [MCP][mcp] | P10 | |
| MK5 | 範本 | 所有方案都有範本；採用報告收到 13,660 個 Make 範本 | 前 10% 的範本占 91.4% 的使用量，38.1% 沒有使用紀錄；報告由經營範本市集的廠商出資、未經外部審查，使用量只代表興趣 | 免費 | [價目][pricing]、[報告][report] | T5 | |
| MK6 | 團隊與企業 | Teams 有團隊與角色；Enterprise 有自訂函式、地端 agent、SSO、稽核紀錄 | — | Teams 起 | [價目][pricing] | P9 | |
| MK7 | 紀錄 | Pro 起可全文搜尋執行紀錄 | — | Pro 起 | [價目][pricing] | P9 | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **對象**：一般業務自動化；價目頁沒有開發流程專屬功能。
- **部署**：只有雲端；Enterprise 有地端 agent。

## 修訂紀錄

- 2026-12-17 第 1 版：讀價目頁、MCP 頁與範本採用報告。

[pricing]: https://www.make.com/en/pricing
[mcp]: https://www.make.com/mcp
[report]: https://www.neura.market/ai-and-ml-research-papers/what-builders-publish-and-what-gets-used-26822-workflow-templates
