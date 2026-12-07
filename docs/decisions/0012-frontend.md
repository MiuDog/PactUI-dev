# D-0012 前端用 React＋TypeScript，行動端先做 PWA

- 狀態：已採用
- 日期：2026-12-07
- 對應問題：Q19

## 決定

- 第一方網頁介面使用 **React＋TypeScript**。
- 行動裝置遠端操作先以**響應式 PWA**（含 Web Push）提供；需要原生功能時再以 Capacitor 或 React Native 包裝。

## 理由

- UI 外掛需要在執行時載入第三方程式碼（D-0008），Flutter 做不到。
- 終端機（xterm.js）、程式碼編輯器（Monaco）、Mermaid、diff 等開發工具元件在網頁生態最成熟。
- 可與 TypeScript SDK 共用型別與 API client。
- AI 輔助開發在 TS／React 上最穩定。
- Theme 以 CSS 變數＋design tokens 實作，可在執行時切換與擴充。

## 影響

- [spec/06 F-23、F-27](../spec/06-features.md)、[sdk/ui](../sdk/ui.md)。
- Flutter 的比較保留在 [待決問題的已決定區](../open-questions.md#已決定)。
