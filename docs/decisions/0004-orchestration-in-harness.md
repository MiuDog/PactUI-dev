# D-0004 自進化編排策略歸在可插拔的 harness

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q13

## 背景

舊版 [Orkist](../prior-art/legacy/orkist.md) 是類 n8n 的工作流自編排能力層。待決的是工作流要怎麼進入 PactUI。

## 決定

- chiayu 的理想是**自進化的 orchestration 編排策略**。這屬於 harness，歸在 harness 的可插拔部分，不另立一層。
- PactUI 之後可能從 n8n 的開源部分取得核心能力層並加以 adapt，但不在本階段。

## 影響

- 「工作流／SOP」不是新的核心概念，而是 harness 的一種設計。評估節點、督察 agent 調整 SOP，都是 harness 內部的事。
- Harness 規格必須讓 harness 能做到「讀取評估結果 → 修改自己的流程 → 透過沉澱提交新版本」。
- **注意：n8n 採用 [Sustainable Use License](https://docs.n8n.io/n8n-community-license/sustainable-use-license/)（fair-code，限制商業再散布，並非 OSI 開源授權）。** 日後要 adapt 時，需確認與 PactUI 的開源授權（Q12）是否相容，或改從概念上參考、不直接沿用程式碼。
