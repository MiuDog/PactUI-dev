# 問題一：純對話式介面互動性低，難以控制細節

## 問題

純對話介面的互動性低。使用者用語言難以控制設計型任務的細節，也很難在不附加檔案、只靠對話的情況下，提供足夠完整的資訊。

## 解法

本產品需要提供自由介面 API，分兩個階段：

1. **第一階段**：由開發者設計介面，並由本產品定義好的方法負責溝通，讓 agent 能夠理解，且上下文利用率最高。
2. **第二階段**：由 agent 即時設計介面，讓使用者在第一時間即時互動回應。這種功能可以視為「多模態介面」。

## 現有產品的覆蓋

| 產品 | 覆蓋到的部分 | 出處 |
| :--- | :--- | :--- |
| [MCP Apps](../analysis/mcp-apps.md) | 開發者預先把 HTML／JS 介面打包成工具的 `ui://` 資源，agent 呼叫工具後，宿主在對話中以沙盒 iframe 顯示，使用者直接在介面上操作；附開發用 skills | MP1–MP2、MP4 |
| [A2UI](../analysis/a2ui.md) | 開發者提供元件目錄，agent 即時送資料描述畫面（不送程式碼），由應用自己的元件渲染；SDK 協商目錄並產生給 agent 的 prompt 與 skills；渲染端與 agent 可互相呼叫函式 | A21–A24 |
| [AG-UI](../analysis/ag-ui.md) | 應用與 agent 之間的事件協定：共享狀態以快照與 JSON Patch 同步、agent 呼叫應用端工具；生成式 UI 讓 agent 執行中渲染型別化元件，或經 A2UI、MCP Apps 的宣告式介面；輸入可含圖片、音訊、影片、文件 | AU1、AU3、AU5–AU6、AU8 |
| [Open WebUI](../analysis/open-webui.md) | 開發者可在訊息工具列加按鈕、在使用者與模型之間加過濾層、加自訂模型；介面仍以對話為主 | OW1–OW3 |
| [Agor](../analysis/agor.md) | 2D 畫布上的卡片與區域；agent 經 MCP 即時產生小型互動 app（儀表板、mockup、計算機），不需部署就畫在畫布上；agent 用和 UI 相同的 API | AG2、AG13、AG15 |
| [Prototyper](../analysis/prototyper.md) | 人與 agent 共用一張畫布；外部 agent 經 MCP 操作畫布與檔案；agent 建出 React 或單檔 HTML app 並預覽；給 agent 的設計規則（色盤、畫面範式） | PT1–PT3、PT7–PT8 |
| [Claude Code](../analysis/claude-code.md) | 對話中出結構化選擇題，agent 可在選項附自己產生的 HTML 視覺預覽，也可自由回答 | CC10–CC12 |
| [Kiro](../analysis/kiro.md) | 需求、設計、任務三份規格檔，開工前可讀可改、可對段落留言 | KR1、KR3 |
| [Agent Skills](../analysis/agent-skills.md) | 啟動時只載入名稱與描述，任務符合時才讀全文或執行腳本 | AS1–AS2 |

## 結論

<!-- 由 chiayu 填寫 -->
