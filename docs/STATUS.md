# 文件狀態

給維護者看的進度表。讀者入口在 [README.md](README.md)；撰寫與維護規則在 [AGENTS.md](AGENTS.md)。狀態、版本、日期只記在本檔，不寫進讀者文件；有變就更新本檔，並在 [CHANGELOG.md](CHANGELOG.md) 記一筆。

最後更新：2026-12-17

## 整體

- 階段：規劃書與 SDK reference 撰寫中；舊版資產的遷移要等構想定稿後才進行。
- 決策：已決定 29 項（D-0001 至 D-0029），見 [決策紀錄](README.md#決策紀錄)。最近：模組熱插拔規範（D-0025）、Worker 是核心能力（D-0026）、工作空間取代 Team（D-0027）、資料來源是真相來源（D-0028）、M2.5 其餘選項照建議（D-0029）；更早一批：白板與懸賞屬於 harness（D-0014）、harness 分層組合（D-0015）、需求模擬建議全部採納（D-0016 至 D-0024：M7.5 自動化基礎、資料集、vibe coder 首要驗證、對外動作必經人等）。
- 待決：7 題（Q4、Q5、Q6、Q7、Q9、Q12、Q18），見 [待決問題](decisions/open-questions.md)。
- 需求模擬的建議已全部套用，[待審清單](review/validation-review.md) 保留作紀錄。

## 各文件

| 文件 | 狀態 | 最後更新 | 備註 |
|------|------|----------|------|
| [01 問題陳述與核心理念](concept/01-vision.md) | 草稿 | 2026-12-07 | |
| [02 核心概念與名詞](concept/02-concepts.md) | 草稿 | 2026-12-07 | Worker 已決定，其餘名稱暫定 |
| [03 Team 與 Project 兩層 Scope](concept/03-scope-model.md) | 草稿 | 2026-12-07 | 隔離與沉澱機制為建議 |
| [04 使用者情境](concept/04-personas.md) | 草稿 | 2026-12-07 | |
| [05 產品範圍](concept/05-product-scope.md) | 草稿 | 2026-12-07 | MVP 使用者、部署、Worker、本地模型、API 邊界已決定，其餘切法為建議 |
| [06 技術邊界與架構分層](concept/06-architecture.md) | 草稿 | 2026-12-07 | |
| [07 可行性評估](concept/07-feasibility.md) | 草稿 | 2026-12-07 | 協定與競品資訊需定期複查 |
| [08 能力邊界與 API](concept/08-capabilities-api.md) | 骨架 | | 待細化 |
| [問題一至四](README.md#現有問題分析與需求定義) | 草稿 | 2026-12-17 | 由 README 搬到 concept/problem-1～4；問題二的解法與四題結論待 chiayu 填 |
| [產品定位：輕量框架與模組](concept/product-positioning.md) | 草稿 | 2026-12-18 | chiayu 2026-12-18 的構想；問題 A、B 的結論待 chiayu 填 |
| [成本效益與可行性評估](concept/cost-benefit-and-feasibility.md) | 草稿 | 2026-12-17 | 以「工作空間」為評估對象；第四節是 chiayu 要求的看法 |
| [應用範例](README.md#應用範例) | 草稿 | 2026-12-17 | 46 份，自己的專案 17、接案 11、先前場景 18；現況對照依 2026-12-17 的程式（M2） |
| [使用 SOP](README.md#使用-sop) | 草稿 | 2026-12-17 | 4 份；七種任務類型、八個主要步驟；現況依 2026-12-17 的程式（M2）。介面原型是 apps/web 的 `/sop`，示範資料寫在 `apps/web/src/features/sop/`，內容抄自 02，文件改了要一起改。原型最上層改成工作空間（03），工作空間只存在瀏覽器，伺服器仍是 Team → Project；對不上的地方列在 03 |
| [參考來源](concept/references.md) | 持續更新 | 2026-12-07 | |
| [規劃書](spec/00-overview.md) | v0.1 草案 | 2026-12-07 | F-01 至 F-46、E2E 驗收、里程碑 M0–M8 含 M7.5 |
| [下版本計畫 M2.5](spec/09-next-version-plan.md) | 草案（建議） | 2026-12-17 | 依 commit 2992c86 的程式寫現況；W1 至 W13 已決定（D-0027 至 D-0029），其餘章節是依決定寫的實作建議；M2.5 已加進 08 的里程碑表；concept/02、03 與 spec/02、03 等還沒依這些決定改（列在 09 的 WP9） |
| [SDK reference](sdk/00-overview.md) | v0.1 草案，實作前的契約來源 | 2026-12-07 | 對應規劃書 v0.1；6 種暴露邊界、10 組系統 API（第 10 組預留）、設計規範 |
| [介面草圖說明](ui/wireframes.md) | 草稿 v0.5 | 2026-12-07 | |
| [介面設計規範](ui/design-guidelines.md) | 草稿 v0.1（建議） | 2026-12-07 | |
| [待決問題](decisions/open-questions.md) | 持續更新 | 2026-12-07 | |
| [決策紀錄](README.md#決策紀錄) | 持續更新 | | |
| [分析](README.md#分析) | 持續更新 | 2026-12-17 | 產品報告 36 份（含 hermes-agent、prototyper），2026-12-17 查證；對照表在 [02](02-product-overlap-analysis.md) |
| [前作](README.md#前作) | 持續更新 | | |
| [待審清單](review/validation-review.md) | 已套用 | 2026-12-07 | 保留作紀錄 |

## 已知問題

- 寫應用範例時對照程式，發現規劃書和 M2 程式有三處不一致（[examples/](README.md#應用範例) 依程式寫）：
  - `blockedBy`：型別在 `packages/protocol/src/entities.ts`，但 `apps/server/src/core/reducer.ts` 建立任務時固定為空陣列，F-07 AC-5 的自動恢復沒有對應程式。
  - worktree：規劃書排在 M3（F-05 AC-2），但 `apps/runner/src/runner.ts` 的 `workspace.prepare` 已會建立 git worktree。
  - 外部 session token：規劃書排在 M4（F-21 AC-5），但 `apps/server/src/http/agent-routes.ts` 已有 `POST /projects/:projectId/session-tokens`。
- [analysis/prototyper.md](analysis/prototyper.md) 寫的是另一個同名產品，不是 chiayu 的 prototyper；範例 40 寫的是 chiayu 的 prototyper。
- 文件架構的 01、03 已放進 concept/（2026-12-17）。chiayu 表示 02 不保留，但 36 份產品報告的「對應」欄（P、Q、T）與 [AGENTS.md](AGENTS.md) 都還指向它，處理方式待定。
- concept/01 至 08 是舊版內容，之後可能整併或刪除。
- `validation/` 目錄不在本 repo，但 concept/04、concept/07、decisions/0016 至 0024、review/validation-review.md 都連到它，連結目前是斷的。
