# Panergo

> 類型：舊版前作（PactUI 的直接前身） · 狀態：已說明（2026-12-07） · 最後更新：2026-12-07

## 它是什麼

PactUI 的前身。靈感來自 [open-tag](../../analysis/open-tag.md) 與 Obsidian。

## 核心構想

1. **核心底層＋擴充套件**，由社群擴充能力（像 Obsidian 的外掛生態）。
2. **與主流服務不同的工作導向**：
   - 主流服務注重「上下文」（單一對話裡塞進多少資訊）。
   - Panergo 注重「**共享 context**」（人與多個 agent 看同一份）。
   - **每個 agent 具有長期責任**，不是可以定期更迭的 chat。

## 和 PactUI 構想的對應

| Panergo 概念 | PactUI 初稿 | 落差 |
|--------------|-------------|------|
| 共享 context | 共享工作狀態＋記憶池 | 一致，PactUI 是延續 |
| 核心＋擴充套件 | 介面、harness 可插拔；「第三方介面外掛 API」放後續版本 | 初稿把擴充性定位在協定接入，沒有談「社群外掛生態」；Panergo 把它當成產品核心 |
| Agent 具長期責任 | Agent 來源是外部黑盒，角色由 harness 每次執行時指定；組合單位是「介面 × harness × agent」 | **主要落差**：初稿裡沒有「長期存在、有責任範圍的 agent 成員」這個概念 |

## 對構想的影響

- 「agent 具長期責任」若成立，需要在 [02 核心概念](../../concept/02-concepts.md) 新增一個概念，例如「Agent 成員（Agent Member）」：有身分、職責範圍、個人記憶與歷史，綁在 Team 或 Project 下；底層用哪個 agent 來源與 harness 則可以換。這樣既保留「agent 來源可替換」，又讓責任與記憶屬於成員而不是某個 chat。
- 擴充套件若是核心，[05 範圍](../../concept/05-product-scope.md) 的 MVP 至少要先定好擴充點與外掛 API 的邊界，即使 MVP 不開放社群市集。

## 要帶走的

- 「共享 context」與「agent 長期責任」兩個差異化主張，應寫進 [01 理念](../../concept/01-vision.md)。
- Obsidian 式的「小核心＋外掛」產品哲學。

## 決定（2026-12-07）

- [D-0006](../../decisions/0006-worker.md)：長期 agent 稱為 Worker，是比 agent 更高層的角色。
- [D-0008](../../decisions/0008-capability-api.md)：擴充性的重點是定義所有暴露能力的邊界並設計 API。

## 原本對應的待決問題

- [Q15](../../decisions/open-questions.md#已決定)：agent 是長期成員還是依 harness 臨時啟動
- [Q17](../../decisions/open-questions.md#已決定)：擴充套件生態在 MVP 的定位
