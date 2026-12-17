# UI 草圖（低保真）

> 狀態：草稿 v0.5 · 最後更新：2026-12-07

`wireframes.html` 是可直接用瀏覽器開啟的低保真草圖（單一檔案、無外部依賴）。上方工具列可切換畫面、裝置寬度（桌面／筆電／平板／手機）、theme，並可打開「區域標示」與設計註解。資料皆為示意。

- 套件設計規範：[design-guidelines.md](design-guidelines.md)
- 功能與驗收條件以 [spec/06 F-23](../spec/06-features.md#f-23-pm-web-uip0) 為準，名詞以 [02](../02-concepts.md) 為準。

## 殼層：四區版型

桌面端固定為 **rail ｜ 左 sidebar ｜ stage ｜ inspector**（chiayu 2026-12-07 指定）。Project 裝了白板模組時，inspector 的第一個分頁是所有 agent 共享的白板（`pactui.whiteboard`）；白板與懸賞屬於 harness 模組（D-0014），Project 預設不裝任何模組（D-0015）。草圖工具列可切換「已裝白板模組」示意。rail 由殼層擁有；每個 rail 項目是一個介面套件，由套件提供左 sidebar、stage 與 inspector 的內容。視覺參考 open-tag、AcpAgentClient、AionUi 的現代簡潔風格：淺色 rail 與 sidebar、白色 stage、近黑主要按鈕、圓角聊天式輸入框。

| 寬度 | 版型 |
|------|------|
| > 1180px | 四區全部常駐 |
| 901–1180px | inspector 改為浮層 |
| 641–900px | 左 sidebar 也改為浮層（標頭出現選單鍵） |
| ≤ 640px | rail 改為底部 5 個分頁；左 sidebar 為左側抽屜；inspector 為底部抽屜 |

## 畫面清單

| 畫面 | 左 sidebar | stage | inspector（白板之後的「詳情」分頁） | 對應功能 |
|------|-----------|-------|-----------|----------|
| Project 總覽 | Project 清單、Team 資產 | KPI、Project 卡片 | 待決摘要、沉澱審核 | F-04、F-05、F-13 |
| 多 session 總覽 | Project、來源、狀態 | 注意力佇列＋所有 Run 的網格（含外部 session） | 選中 Run 的待決與最近動作 | F-44 |
| 聊天 | 頻道、Worker 私訊、成員 | 頻道對話，@Worker 開始 Run，訊息轉任務 | 討論串 | F-08 |
| PM 看板 | 檢視、篩選、標籤、頻道 | 五欄看板 | 點卡片即 Task 詳情 | F-07、F-09 |
| 待決 | 類型、Project、狀態 | 待決清單 | 該 Decision 的背景與 toolPolicy | F-09 |
| 開發者 · Run | Run 清單 | 單一對話 transcript＋輸入框 | harness 注入的上下文 | F-11、F-15、F-20 |
| Worker | Worker 清單、Team 範本 | 職責、綁定（可換）與保留項 | 個人記憶、用量 | F-10 |
| 記憶與狀態 | 範圍、種類、狀態 | 記憶列表（含來源） | 即時事件流 | F-01、F-02、F-12 |
| 執行環境 | 設定分類 | 執行環境表、harness 清單 | Host Runner 配對、環境詳情 | F-14、F-18、F-22、F-26 |
| Project 模組 | 設定分類 | 已安裝／可安裝模組（上下文、指揮流程、迴圈），依賴檢查 | 安裝紀錄 | F-37 |
| 觸發器與監看 | 設定分類 | 排程、webhook、監看清單 | 觸發器設定與最近觸發 | F-38 |
| 通知 | 設定分類 | 等級 × 通道、勿擾與彙整 | 通知預覽 | F-40 |
| 套件與版面 | 已安裝分類 | 套件可提供的區域、貢獻矩陣 | 套件權限與貢獻 | 介面擴充 |
| 外觀 Theme | theme 清單 | token 表、匯入 JSON | 元件預覽、對比檢查 | theme 擴充 |

## Theme 擴充（建議）

Theme 是一種介面外掛：一份 manifest ＋ 一包**語意 token**。元件只引用語意 token，不寫死色碼，因此第三方 theme 不需要改程式。

```json
{
  "id": "forest",
  "name": "森林",
  "base": "light",
  "tokens": {
    "color": {
      "bg": "#f3f6f1", "surface": "#ffffff", "surface2": "#e6ede2", "hover": "#dde6d8",
      "ink": "#1b2a1e", "ink2": "#557060", "line": "#c3d3c0",
      "accent": "#2f6b3a", "accentInk": "#ffffff",
      "rail": "#1f3a26", "railInk": "#dbe8dc", "mention": "#f3e9b5",
      "ok": "#2f6b3a", "warn": "#9a6a00", "danger": "#b23a2e", "info": "#2c6a8a"
    },
    "radius": { "sm": "8px", "md": "14px" },
    "border": { "style": "solid" },
    "font": { "ui": "system-ui", "mono": "ui-monospace", "display": "Georgia, serif" },
    "density": 1
  }
}
```

| 欄位 | 必填 | 說明 |
|------|------|------|
| `id`, `name` | 是 | 唯一識別與顯示名稱 |
| `base` | 是 | `light`／`dark`，決定系統元件（捲軸、表單）的配色與缺漏 token 的回退來源 |
| `tokens.color.*` | 建議填 `bg`、`surface`、`surface2`、`ink`、`ink2`、`line`、`accent`、`accentInk` | 缺漏的 token 回退到同 `base` 的預設 theme |
| `tokens.radius`、`border`、`font`、`density` | 否 | 形狀、邊框樣式、字型、整體縮放 |

建議規則：

- 分三層：**基礎 token**（調色盤）→ **語意 token**（上表）→ **元件 token**（如 `kanban.column.bg`，可選）。theme 作者通常只需要寫語意層。
- 載入時驗證：缺必填 token 或對比不足（文字對底色未達 WCAG AA 4.5:1）時提示，不強制拒絕。
- Theme 只改外觀，不能帶程式碼；需要改版面的擴充屬於「介面外掛」，走 [08 能力邊界](../08-capabilities-api.md) 的擴充點。
- 不論前端框架為何，token 都以同一份 JSON 為來源，再產生 CSS 變數（網頁）或 ThemeData（原生／Flutter）。

正式內建 theme 為簡潔淺色（預設）、簡潔深色、高對比；草圖中的「草圖」theme 只用於低保真審閱。正式 theme manifest 另含 `version`（整數）、`specVersion`、`fonts`、`advancedCss`，見 [sdk/ui.md §2.1](../sdk/ui.md#21-theme-套件)。完整 token 清單見 [design-guidelines.md §4](design-guidelines.md#4-theme-與-token)。

## 尚未畫的畫面

登入／初始設定、沉澱審核詳情（去識別報告）、Agent 來源設定頁（可參考 AcpAgentClient 的 registry 清單）、新 Run 的空白起始頁。主要畫面確認方向後再補。
