# D-0005 Harness 可涵蓋 Team 與 Project 兩層，工作流形態由 harness 設計者決定

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q14

## 決定

Harness 可以同時涵蓋 Team 與 Project scope。工作流可能是以下任一種，完全取決於 harness 的設計者：

1. **單一 Worker 執行任務的編排**
2. **單一 Project 中，指揮者指揮不同 Worker 的編排**
3. **沉澱到 Team 的泛用流程**

PactUI 不規定工作流的形態，也不為工作流新增第三種 scope。

## 影響

- Harness 規格需要宣告自己作用在哪個層級（Worker、Project、Team），以及需要讀寫哪些 scope 的權限。
- Project 隔離仍然成立：harness 在 Project 內執行時只能讀寫該 Project 與所屬 Team 的共享層；寫回 Team 一律走沉澱流程。
- 見 [03 Scope](../concept/03-scope-model.md#harness-與-scope)。
