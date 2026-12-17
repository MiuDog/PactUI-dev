# Kiro：產品功能與能力邊界

> 狀態：第 1 版，2026-12-17。之後重新查證就在最後的「修訂紀錄」加一行。
> 寫法：照 chiayu 2026-12-16 定的規則，本文件**不下「適不適合」的判斷、不給建議**，只列這個產品做到什麼、停在哪裡、使用成本與來源。重疊率與價值由 chiayu 評估，表格最後一欄留給 chiayu 填。
> 依據：讀 Kiro 官方文件（Specs、Analyze requirements）、部落格（2025-07-15、2026-05-12）與企業頁（2026-12-16 存檔）；沒有安裝、沒有執行。「對應」欄的 P、Q、T 指 [02 現成產品重疊性分析](../02-product-overlap-analysis.md) 第 3.2 節、第四節與第 5.3 節的對照表，只標相關，不評估。

## 一、是哪一個 Kiro

| 項目 | 內容 | 來源 |
|---|---|---|
| 產品 | AWS 的規格驅動（spec-driven）agentic 開發工具；有 IDE、CLI、Web、Mobile、Crew（共用 agent 團隊）與 CI/CD 整合 | [企業頁][ent] |
| 授權與費用 | 商用；企業方案每席每月 20 美元（最少 2 席），每席每月 500 credits 進共用池，加購每 credit 0.04 美元、12 個月到期；個人方案本次未查 | [企業頁][ent] |
| 模型 | 管理者以 Kiro Governance Language（KGL，YAML）指定允許的模型；範例列 Claude 與 GPT 系列 | [企業頁][ent] |

## 二、功能與能力邊界

每一列：功能 → 做到什麼 → 停在哪裡 → 使用成本 → 來源 → 對應 → 重疊率與價值（chiayu 評估）。

### 2.1 Specs

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| KR1 | 三份規格檔 | 功能規格產生 `requirements.md`（使用者故事＋驗收條件）、`design.md`（架構、時序圖）、`tasks.md`（依序任務）；bugfix 規格以 `bugfix.md` 取代需求檔 | — | 計入 credits | [Specs][specs] | P7 | |
| KR2 | 兩種流程 | Requirements-First 與 Design-First；Quick Spec 一次產出三份、不經核准關卡 | — | 同上 | [Specs][specs] | P6 | |
| KR3 | 審閱規格 | 開工前可讀、可改規格，改完重新產生計畫；IDE 的 Markdown Review 可對段落留言 | — | 同上 | [Specs][specs]、[部落格 2025][blog1] | P6 | |
| KR4 | 任務執行 | 即時狀態；父任務在必要子任務完成時完成（`*` 標的選用子任務不算）；「全部執行」時建相依圖，把獨立任務分成波次並行 | — | 同上 | [Specs][specs] | P5 | |
| KR5 | Correctness | 以 property-based testing 檢查正確性 | 只列在 IDE | 同上 | [Specs][specs] | P7 | |
| KR6 | Steering | 從既有程式產生 `structure.md`、`tech.md`、`product.md`，大型程式庫的文件保持更新 | — | 同上 | [部落格 2025][blog1]、[企業頁][ent] | P1 | |

### 2.2 需求分析（Analyze Requirements）

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| KR7 | 檢查項目 | 邏輯矛盾、模稜兩可（例如「回應要快」）、功能與非功能限制衝突、未定義概念的隱含假設、缺漏的邊界情況（失敗、邊界值、並行） | 只適用功能規格；bugfix 規格會被拒絕 | 執行要數分鐘 | [Analyze][analyze] | P7 | |
| KR8 | 推理方式 | 用 LLM 把規格轉成形式邏輯（SMT-LIB），再用 SMT solver 找問題；橫跨整份需求，不是逐條看；形式化過程不給使用者看 | — | 同上 | [部落格 2026][blog2]、[Analyze][analyze] | — | |
| KR9 | 提問方式 | 每個發現變成二選一：A 維持原樣、B 是 Kiro 提出的具體修改；使用者選，或讓 LLM 評審代選；也可自填或略過；答案寫回 `requirements.md` | 部落格寫「二選一」，文件寫「建議修正可選、可自填、可略過」 | 同上 | [部落格 2026][blog2]、[Analyze][analyze] | P6 | |
| KR10 | 介面 | 需求產生後在聊天或編輯器的 Continue 選單觸發；IDE、CLI、Web 都有 | — | 同上 | [Analyze][analyze] | P2 | |

### 2.3 其他

| # | 功能 | 做到什麼 | 邊界（停在哪裡） | 使用成本 | 來源 | 對應 | 重疊率與價值（chiayu 評估） |
|---|---|---|---|---|---|---|---|
| KR11 | Hooks 與工作流 | IDE 內的 hooks 與 agents；工作流可設「測試通過才進下一步」 | 企業頁只列名稱 | 同上 | [企業頁][ent] | P7 | |
| KR12 | MCP 與 Powers | 接 MCP server；列出 90 個以上 powers | 同上 | 同上 | [企業頁][ent] | T3 | |
| KR13 | 雲端沙盒 | 長時間工作在雲端沙盒跑 | 同上 | 同上 | [企業頁][ent] | — | |
| KR14 | 治理 | KGL 讓管理者以 YAML 定政策（允許的模型等） | 企業方案 | 同上 | [企業頁][ent] | — | |

## 三、邊界整理

只整理文件寫明的事實，不評估。

- **和 02 第 2.2 節的出入**：02 寫 Kiro「問單條需求」。2026-05 部落格與文件寫分析橫跨整份需求（KR8）。問的仍是需求層的問題，文件沒有提架構決策。
- **決策紀錄**：答案寫回 `requirements.md`，文件沒有另存決策紀錄。

## 修訂紀錄

- 2026-12-17 第 1 版：讀 Specs、Analyze requirements 文件、兩篇部落格與企業頁。

[specs]: https://kiro.dev/docs/specs/
[analyze]: https://kiro.dev/docs/specs/analyze-requirements/
[blog1]: https://kiro.dev/blog/from-chat-to-specs-deep-dive/
[blog2]: https://kiro.dev/blog/deep-spec-analysis/
[ent]: https://kiro.dev/enterprise/
