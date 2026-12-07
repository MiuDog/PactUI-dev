# 介面套件與 Theme：上架技術檢查

> 視覺、版面、元件與互動規範的**唯一來源**是 [docs/ui/design-guidelines.md](../ui/design-guidelines.md)（介面草圖工作串維護）。本文件只補充 SDK 層面的技術要求，兩者衝突時，視覺與互動以 docs/ui 為準，manifest 與 API 以 [ui.md](ui.md) 為準。

## 1. 自動檢查（`pactui-plugin lint`）

| 檢查 | 規則 |
|------|------|
| Token | 原始碼與 CSS 中沒有色碼、字型名稱、px 圓角；只用 `--pactui-*` 變數或 `@pactui/ui` 的 theme 物件 |
| Manifest | 符合 [ui.md §3.1](ui.md#31-manifest最終格式)；`kind=ui` 必有 `rail` 與 `stage`；`inspectorTabs[].label` ≤ 6 個中文字 |
| Capabilities | 程式中呼叫的 Host Bridge 方法都被宣告的 capability 涵蓋；宣告但未使用的 capability 產生警告 |
| 體積 | entry 打包後 ≤ 2 MB（gzip 前）；不得載入外部網址的程式碼 |
| 語系 | `zh-Hant` 與 `en` 字串鍵一致 |
| Theme | 必填語意 token 齊全；文字對底色、`accentInk` 對 `accent` 對比 ≥ 4.5:1（未達只警告） |

## 2. 執行期限制

- 套件在 `iframe sandbox="allow-scripts"`（不含 `allow-same-origin`）中執行，只能經 Host Bridge 取得資料。
- 不得使用 `alert`／`confirm`／`prompt`；需要人決定的事交給 PactUI Decision（`decision:*` capability 只能回答，不能自建彈窗）。
- 5 秒無回應或例外時殼層顯示錯誤卡並提供停用鍵。

## 2a. 上架政策

- 官方擴充（介面套件、harness 模組、連接器、工具）不得主動執行自動交易下單、醫療診斷、法律意見的最終判斷，或繞過網站存取限制的爬取。這些情境只能提供提醒、分析與草稿（[D-0024](../decisions/0024-high-risk-out-of-scope.md)）。
- 宣告 `effect: external` 的動作必須經 PactUI Decision 核准，套件不得自建核准流程（[D-0019](../decisions/0019-external-effects.md)）。

## 3. 手動檢查

依 [docs/ui/design-guidelines.md §8 審查清單](../ui/design-guidelines.md#8-審查清單) 逐項確認，另加：

- [ ] 在四個斷點（> 1180、901–1180、641–900、≤ 640 px）截圖
- [ ] 在簡潔淺色、簡潔深色、高對比三個內建 theme 下截圖
- [ ] `mobile.priority` 設定合理（手機版以核准、回答、看進度為主）
