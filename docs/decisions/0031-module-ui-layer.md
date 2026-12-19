# D-0031 模組 UI 層：宣告式視圖與沙盒 iframe 兩層並用

- 狀態：已採用
- 日期：2026-12-18
- 對應問題：[spec/11](../spec/11-module-ui-layer.md) 第五節 U1 至 U5

## 背景

上傳模組目前沒有前端程式，PactUI 一律依集合狀態畫看板。chiayu 要求設計模組的 stage／primary sidebar UI 層；inspector 同時改成置中 modal。提案與比較見 [spec/11](../spec/11-module-ui-layer.md)。

## 決定

1. U1：採 C。sidebar 與一般畫面用 manifest 的宣告式視圖，由 PactUI 繪製；需要畫布、3D 或特殊編輯器的 stage 與 modal，可以用沙盒 iframe app，經 Host Bridge 呼叫 API（chiayu 2026-12-18 選定）。
2. U2 至 U5 照提案的建議（選定時註明「除非另外說明」）：primary sidebar 只能宣告式；內建模組維持在網頁程式內註冊，但 manifest 要寫實際的 interfaces；第一階段的宣告式元件是 list、board、form、detail；modal 只能開自己模組的。
3. 分兩階段實作：先宣告式視圖與 modal，再做 iframe app 與 Host Bridge。

## 理由

產品定位要求超過一維的介面，只靠固定元件做不到；只靠 iframe 則 sidebar、手機版與主題無法一致。兩層並用讓大多數模組只寫 JSON，特殊需求才帶前端程式。

## 影響

- [spec/11](../spec/11-module-ui-layer.md) 的待決事項改為已決定。
- 舊的 [sdk/ui](../sdk/ui.md) 第三節「UI 外掛」由本決定與 spec/11 取代：Host Bridge 的方法改成 M2.5 的模組 API。
- 模組 API 網站在實作前把它標為規劃，不寫成現有能力。
