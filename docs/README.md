# PactUI 構想文件

PactUI 是一層「共享工作狀態與記憶」的中介平台：介面、agent 來源與 harness 都可以抽換，而工作狀態與記憶留在使用者手上。

本目錄是 PactUI 構想的唯一正式版本。本階段目標是固定構想、確定範圍與細節、評估可行性並劃分技術邊界；舊版資產的遷移要等構想定稿後才進行。

## 目前狀態

- 階段：規劃書與 SDK reference 撰寫中（2026-12-07）
- 已決定 24 項，見 [決策紀錄](decisions/README.md)；最近：白板與懸賞屬於 harness（D-0014）、harness 分層組合（D-0015）、需求模擬建議全部採納（D-0016 至 D-0024：M7.5 自動化基礎、資料集、vibe coder 首要驗證、對外動作必經人等）
- 規劃書 v0.1：[spec/](spec/README.md)（F-01 至 F-46、E2E 驗收、里程碑 M0–M8 含 M7.5）
- SDK reference v0.1：[sdk/](sdk/README.md)（6 種暴露邊界、10 組系統 API（第 10 組預留）、設計規範）
- 介面草圖：[ui/](ui/)（另一個工作串負責）
- 待決：7 題，見 [待決問題](open-questions.md)
- 需求模擬的建議已全部套用，見 [待審清單](review/validation-review.md)（保留作紀錄）

## 文件索引

| # | 文件 | 內容 | 狀態 |
|---|------|------|------|
| 01 | [問題陳述與核心理念](01-vision.md) | 現況的三個綁定、PactUI 的四個理念 | 草稿 |
| 02 | [核心概念與名詞](02-concepts.md) | 六個核心概念、組合單位、名詞表 | 草稿（名稱暫定） |
| 03 | [Team 與 Project 兩層 Scope](03-scope-model.md) | 兩層定義、隔離機制、沉澱流程 | 草稿（機制為建議） |
| 04 | [使用者情境](04-personas.md) | PM、開發者、研究者三類使用者與情境示例 | 草稿 |
| 05 | [產品範圍](05-product-scope.md) | MVP、後續版本、範圍外 | 草稿（部分已決定） |
| 06 | [技術邊界與架構分層](06-architecture.md) | 五層架構、邊界與接口契約、設計原則 | 草稿 |
| 07 | [可行性評估](07-feasibility.md) | 協定現況、競品比較、主要風險 | 草稿 |
| 08 | [能力邊界與 API](08-capabilities-api.md) | 擴充點、能力清單、待細化項目 | 骨架 |
| — | [規劃書（MVP）](spec/README.md) | 系統總覽、資料模型、API、協定、harness 規格、功能與驗收條件、非功能需求、里程碑 | v0.1 草案 |
| — | [介面草圖與設計規範](ui/README.md) | 四區殼層、畫面草圖（wireframes.html）、套件設計規範、theme manifest | 草稿 v0.3 |
| — | [SDK reference](sdk/README.md) | 依系統劃分的所有暴露邊界：簽章、事件、錯誤、實作要點；UI 設計規範 | v0.1 草案 |
| — | [待決問題](open-questions.md) | 需要 chiayu 定奪的問題與建議 | 持續更新 |
| — | [決策紀錄](decisions/README.md) | 已拍板的決策（ADR） | 持續更新 |
| — | [分析](analysis/README.md) | 待決問題的長篇分析 | 持續更新 |
| — | [待審清單](review/validation-review.md) | 需求模擬建議的審查紀錄 | 已套用 |
| — | [前作與參考專案](prior-art/README.md) | 舊版 Orkist／Sculpt／Panergo 與線上參考專案的分析與落差 | 持續更新 |
| — | [參考來源](references.md) | 外部資料連結 | 持續更新 |
| — | [變更紀錄](CHANGELOG.md) | 本目錄的修訂歷史 | 持續更新 |

建議閱讀順序：01 → 02 → 03 → 04 → 05 → 06 → 07 → 08 → 待決問題。

## 標記慣例

- **（建議）**：撰寫者的提案，尚未拍板。
- **（已決定）**：已由 chiayu 確認，並在 `decisions/` 有對應紀錄。
- **Q 編號**（如 Q1）：對應 [待決問題](open-questions.md)。
- **D 編號**（如 D-0001）：對應 [決策紀錄](decisions/README.md)。

## 維護規則

1. 一份文件只談一個主題；跨主題的內容以連結引用，不重複撰寫。
2. 待決問題一旦拍板：在 `decisions/` 新增一份紀錄、把 `open-questions.md` 中該題移到「已決定」、並更新受影響的文件與本索引的「目前狀態」。
3. 每次修訂都在 [CHANGELOG.md](CHANGELOG.md) 記一筆。
4. 名詞以 [02-concepts.md](02-concepts.md) 為準；新名詞先加進名詞表再使用。
5. 所有文件使用繁體中文 Markdown，英文名稱用於程式與協定。
