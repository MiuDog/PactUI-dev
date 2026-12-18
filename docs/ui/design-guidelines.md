# 介面套件設計規範（草稿）

> 對象：撰寫 PactUI 介面套件與 theme 的開發者（含第一方）

PactUI 桌面端是一個固定的四區殼層：**rail、左 sidebar、stage、inspector**。殼層由 PactUI 擁有；套件決定左 sidebar、stage 與 inspector 的內容。所有視覺都來自 theme 的語意 token，套件不寫死顏色。草圖見 [wireframes.html](wireframes.html)（打開「區域標示」可看到每一區由誰提供）。

本文件只規範**介面層**（版面、元件、token、互動）。套件可以呼叫哪些能力、權限怎麼宣告，以 [08 能力邊界與 API](../concept/08-capabilities-api.md) 為準；manifest 與 theme 的最終格式見 [sdk/ui.md](../sdk/ui.md)。

## 1. 四區殼層

```
┌──┬────────────┬──────────────────────────┬──────────────┐
│  │ 左 sidebar │ stage                    │ inspector   │
│r │ 標題       │ 標頭（麵包屑、標題、動作）│ 標頭         │
│a │ 搜尋／清單 │                          │ 詳情／上下文 │
│i │ 分組       │ 主內容                   │              │
│l │            │ （可選）底部輸入框       │              │
└──┴────────────┴──────────────────────────┴──────────────┘
```

| 區域 | 寬度（桌面） | 擁有者 | 回答的問題 | 套件可以放什麼 |
|------|-------------|--------|-----------|----------------|
| rail | 56px 固定 | 殼層 | 我要用哪個功能？ | 只宣告圖示、名稱、徽章數字，由殼層繪製 |
| 左 sidebar | 232–280px，預設 248px | 套件 | 我要處理哪個對象？ | 對象清單（Project、頻道、Run、Worker）、篩選、已存檢視 |
| stage | 剩餘寬度，最小 480px | 套件 | 我正在做什麼？ | 主要工作畫面：看板、對話、表格、編輯器 |
| inspector | 280–360px，預設 300px | 套件（可被面板套件加分頁） | 選中的東西細節是什麼？ | 詳情、上下文、事件流、討論串 |

殼層固定提供、套件不能覆蓋的東西：rail、inspector 的白板分頁（Project 裝了白板模組時）、Team／Project 切換、全域搜尋（⌘K）、待決徽章與通知、theme、帳號、底部分頁（手機）、抽屜與浮層的開關行為。

### 1.1 分工原則

1. **rail 換功能、左 sidebar 換對象、stage 做事、inspector 看細節。** 選中左 sidebar 的項目會改變 stage；選中 stage 內的項目會改變 inspector，**不跳頁**。
2. stage 是唯一必須提供的區域。左、inspector 可省略；省略時殼層讓 stage 延伸。
3. inspector 必須能被關閉而不影響主要操作。不要把唯一的主要動作放在 inspector。
4. 同一份資料只在一個區域編輯；其他區域只顯示或連結。

## 2. 響應式規則

殼層用容器寬度（container query）決定版型，套件不需要自己判斷裝置。

| 容器寬度 | rail | 左 sidebar | inspector |
|---------|------|-----------|-----------|
| > 1180px | 顯示 | 常駐 | 常駐（可收起） |
| 901–1180px | 顯示 | 常駐 | 浮層，從右滑出 |
| 641–900px | 顯示 | 浮層，從左滑出（標頭出現選單鍵） | 浮層 |
| ≤ 640px（手機） | 改為底部 5 個分頁 | 左側抽屜 | 底部抽屜（約 72% 高） |

套件的義務：

- 三個區域的內容都要能在 **320px 寬** 下正常顯示（左、inspector 在窄螢幕是抽屜，寬度可能只有 320px）。
- stage 在手機上：表格改為卡片或水平捲動；看板改為一次一欄、左右滑動；工具列換行。
- 建立／編輯表單與設定類的次要面板（新任務、新專案、新執行、配對 runner、新增模組、匯入等）一律用置中彈出的 `Modal`，不從右側滑出；手機（≤ 640px）上 `Modal` 自動改為底部抽屜。右側只留 inspector。
- 宣告 `mobile.priority`（見 §6），讓殼層決定手機底部分頁要放哪些套件。手機版以「核准、回答、看進度」為主。

## 3. 區域內部結構

### 3.1 左 sidebar

- **標題**：功能名稱或目前對象，用 `font.display`，1.75em。
- 可選搜尋框，接著是分組清單。分組標題用 `ink2`、0.84em。
- 清單項目高度 ≥ 34px（手機 ≥ 44px），左圖示、中文字、右側計數或狀態點。選中狀態用 `hover` 底色＋粗體。
- 不放大型表單與主要動作按鈕（「新增」放 stage 標頭）。

### 3.2 stage

- **標頭**（高 60px）：麵包屑（`ink2`、0.82em）＋標題（1.12em）＋右側動作。主要動作最多一個用 `btn.pri`。標頭最右固定是殼層的「切換 inspector」鍵，套件不要佔用。
- **主內容**：內距 16px（手機 12px），區塊間距 14px。閱讀型內容（對話、文件）最大寬 860px 置中。
- **底部輸入框**（可選）：對話型 stage 使用殼層提供的 Composer 元件，不自製。圓角卡片、左側附件鍵、中段 chips（harness／來源／環境等）、右側圓形送出鍵；`@` 提及、`/` 指令的行為由殼層統一。

### 3.3 inspector

- **第一個分頁是白板**（`pactui.whiteboard`，第一方 `kind=panel` 套件，宣告 `requires: ["context.board@1"]`）：只在 Project 裝了 harness 的白板模組 `builtin.whiteboard` 時出現，並固定在第一個分頁；移除模組後分頁消失，內容改為唯讀保留。Project 預設不裝任何模組（D-0015），所以新 Project 的 inspector 只有「詳情」。白板與懸賞屬於 harness，不是核心零件（D-0014）。
  - 一般筆記由白板模組提供。
  - 懸賞卡片的狀態、認領者與按鈕由指揮流程模組 `builtin.bounty` 透過 `recordRenderers` 提供；沒裝懸賞模組時白板只有筆記。按鈕呼叫模組動作（`actions.invoke`），與 agent 工具同一條路徑。
  - 規格見 [sdk/ui.md §3.1](../sdk/ui.md#31-manifest最終格式)（`requires`、`recordRenderers`）與 [spec/05 §6.3–6.4](../spec/05-harness-spec.md)；形狀依待決 Q30 的建議，可能調整。白板裝了時，套件不能移除或取代這個分頁。
- 接著是 stage 所屬套件的「詳情」，再來是面板套件加的分頁。選中 stage 內的對象時，殼層自動切到「詳情」分頁。
- 標頭為分頁切換與關閉鍵（殼層提供）。
- 內容由上到下：對象名稱 → 狀態列 → 卡片群組。每張卡片一個主題。
- 面板套件可以往任何套件的 inspector 加**分頁**（例如成本面板），分頁標題 ≤ 6 個中文字。

## 4. Theme 與 token

套件只能用語意 token（CSS 變數或框架對應的 theme 物件），**不得寫死色碼、字型、圓角**。

| token | 用途 |
|------|------|
| `color.bg` | stage 底色 |
| `color.surface` | 卡片、輸入框、inspector |
| `color.surface2` | 左 sidebar、看板欄、次要區塊 |
| `color.hover` | 滑過、選中的清單項目 |
| `color.ink` / `color.ink2` | 主要／次要文字 |
| `color.line` | 邊框、分隔線 |
| `color.accent` / `color.accentInk` | 主要動作及其文字 |
| `color.rail*` | rail 專用（底色、文字、選中） |
| `color.mention` | @提及的底色 |
| `color.ok` / `warn` / `danger` / `info` | 完成／待決與等待核准／失敗與離線／執行中與任務徽章 |
| `radius.sm` / `radius.md` | 按鈕與清單項目／卡片 |
| `border.style` | 邊框樣式（草圖 theme 用 dashed） |
| `font.ui` / `font.mono` / `font.display` | 介面字型／程式碼／sidebar 大標題 |
| `density` | 整體縮放（1 = 14px 基準） |

完整 token 清單與 CSS 變數命名以 [sdk/ui.md §2.2](../sdk/ui.md#22-design-tokens) 為準（另有選用的 `color.task.*`、`color.actor.*`、`color.syntax.*`、`motion`）；本表是視覺語意。

內建 theme 為簡潔淺色、簡潔深色、高對比三個。草圖中的「草圖」theme 只用於低保真審閱，不列為正式內建，可作為第三方 theme 範例。

預設 theme「簡潔淺色」：白色 stage、淺灰暖中性 rail 與 sidebar、近黑主要按鈕、紫色只用在任務與執行中徽章、黃色 @提及底色。Theme 的 manifest 格式與驗證規則見 [README.md](wireframes.md#theme-擴充建議)。

狀態顏色的語意是固定的，套件不可挪用（例如不可把 `danger` 當品牌色）。

## 5. 元件

套件應使用殼層元件庫，以確保 theme 與無障礙一致。MVP 先提供：

| 元件 | 說明 |
|------|------|
| `Button`（primary／secondary／icon） | 高 32px（手機 44px）；icon-only 必須有 `aria-label` |
| `Badge` | 狀態徽章，顏色只能是 `ok`／`warn`／`danger`／`info`／`dim` |
| `ListItem`、`SectionHeader`、`SearchField` | 左 sidebar 用 |
| `Card` | inspector 與 stage 的區塊 |
| `Avatar` | 人＝圓形；Worker＝方形、`accent` 底 |
| `Composer` | 對話輸入框，含 `@`／`/`、附件、chips、送出 |
| `DecisionCard` | 待決卡：類型徽章、來源、問題、選項按鈕；回答行為由殼層處理（同一 Decision 在多處出現時同步） |
| `TranscriptItem` | Run transcript 的訊息、思考（預設折疊）、工具卡、diff、計畫 |
| `EmptyState`、`Skeleton`、`ErrorState` | 空、載入、錯誤 |

## 6. 套件 manifest（介面部分）

最終格式以 [sdk/ui.md §3.1](../sdk/ui.md#31-manifest最終格式) 為準，本節只說明各欄位在版面上的意義。

```json
{
  "id": "acme.timeline",
  "name": "時間軸",
  "version": 3,
  "displayVersion": "0.3.0",
  "specVersion": 1,
  "kind": "ui",
  "entry": "index.js",
  "contributes": {
    "rail": { "icon": "timeline.svg", "label": "時間軸", "badge": "none", "order": 60 },
    "sidebar": { "view": "timeline.sidebar" },
    "stage": { "view": "timeline.stage" },
    "inspector": null,
    "views": [{ "host": "pactui.board", "label": "時間軸", "view": "timeline.boardView" }],
    "commands": [{ "id": "timeline.focusToday", "title": "跳到今天" }]
  },
  "mobile": { "priority": "low" },
  "capabilities": ["task:read", "run:read", "subscribe:project"]
}
```

| 欄位 | 對應區域與規則 |
|------|----------------|
| `kind: "ui"` | 佔一個 rail 項目，必須提供 `rail` 與 `stage` |
| `kind: "panel"` | 不佔 rail，只提供 `inspectorTabs`，出現在其他套件的 inspector |
| `rail` | 殼層依 `icon`（單色 SVG，用 `currentColor`）、`label`、`badge`（none／count／dot）、`order` 繪製 |
| `sidebar` / `stage` / `inspector` | 各區的 view；`sidebar` 省略時 stage 延伸，`inspector` 為 null 時 inspector 預設收起 |
| `inspectorTabs` | `{ id, label, view, when: { host?, stageKind? } }`，label ≤ 6 個中文字 |
| `views` | 出現在 `host` 套件左 sidebar 的「檢視」清單 |
| `artifactRenderers` | 在 stage 或 inspector 顯示特定類型的產出物 |
| `settingsPages` | 出現在設定的左 sidebar |
| `mobile.priority` | 殼層據此決定手機底部分頁放哪些套件 |

- 套件在沙盒 iframe 中執行，只能透過公開 API 取得資料（F-23 AC-1），不能讀取其他套件的 DOM 或狀態。
- 第一方功能（`pactui.overview`、`pactui.whiteboard`（panel）、`pactui.board`、`pactui.chat`、`pactui.runs`、`pactui.workers`、`pactui.memory`、`pactui.decisions`、`pactui.settings`）也用同一格式註冊，套件與第一方功能在殼層中地位相同。

## 7. 狀態與互動

- 每個區域都要處理：載入（Skeleton）、空（EmptyState，含下一步動作）、錯誤（可重試）、離線（Host Runner 或環境不可用時，顯示原因並停用相關動作）。
- 即時資料：透過殼層提供的訂閱更新，不要整區重繪；新事件以短暫高亮呈現，遵守 `prefers-reduced-motion`。
- 對外動作（宣告 `effect: external` 的動作，例如寄信、發 PR 留言、呼叫外部服務）一律送出 Decision，用殼層的 DecisionCard 核准；套件不得自建確認對話框或核准流程（D-0019，上架政策見 [sdk/ui-design-guidelines.md §2a](../sdk/ui-design-guidelines.md#2a-上架政策)）。
- 拖拉等可能被拒絕的操作：被拒時還原並在原處說明原因（F-23 AC-2）。
- 鍵盤：所有主要流程可只用鍵盤完成；`Esc` 關閉抽屜與浮層由殼層處理。
- 文字：繁體中文為預設，字串集中管理（F-23 AC-5）；標籤用句子形式，不用全大寫英文。
- 對比：文字對底色達 WCAG AA 4.5:1，在所有內建 theme 下都要檢查。

## 8. 審查清單

送出套件前確認：

- [ ] 沒有寫死的色碼、字型、圓角；切換四個內建 theme 都正常
- [ ] 320px 寬下三個區域都可用
- [ ] stage 標頭最右側沒有佔用殼層的 inspector 鍵
- [ ] 主要動作不只存在 inspector
- [ ] 使用殼層的 Composer、DecisionCard、Badge，而非自製
- [ ] 載入、空、錯誤、離線四種狀態都有畫面
- [ ] icon-only 按鈕都有 `aria-label`；鍵盤可完成主要流程
- [ ] 只用 manifest 宣告的能力
- [ ] 對外動作都走 Decision，沒有自建核准流程
