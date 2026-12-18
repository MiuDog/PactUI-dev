# PactUI design system

> 由 `pnpm catalog:build` 從 `packages/ui/src/**/*.meta.ts` 產生，請勿手動編輯。
> 機器可讀版本：[`catalog.json`](./catalog.json)。即時預覽：`pnpm dev:catalog`。

寫 UI 之前（人或 agent）：

1. 在這裡找到要用的元件，讀它的 **規則** 與 **何時不用**。
2. 只用 `var(--pactui-*)` 上色、圓角與字型（`pnpm --filter @pactui/ui lint:tokens` 會檢查）。
3. 每個區域都要處理 載入／空／錯誤／離線 四種狀態。
4. 對外動作一律透過 `DecisionCard`，不要自建確認對話框。

共 43 個元件、50 個語意 token、3 個內建 theme。

## 基礎（foundations）

顏色、字型、圓角、間距、密度、動態等語意 token；沒有元件，只有規則。

| token | CSS 變數 | 層級 | 說明 |
| --- | --- | --- | --- |
| `color.bg` | `--pactui-color-bg` | core（建議） | stage 底色 |
| `color.surface` | `--pactui-color-surface` | core（建議） | 卡片、輸入框、inspector 底色 |
| `color.surface2` | `--pactui-color-surface2` | core（建議） | 左 sidebar、看板欄、次要區塊底色 |
| `color.hover` | `--pactui-color-hover` | core | 滑過與選中的清單項目底色 |
| `color.ink` | `--pactui-color-ink` | core（建議） | 主要文字 |
| `color.ink2` | `--pactui-color-ink2` | core（建議） | 次要文字（說明、麵包屑、計數） |
| `color.line` | `--pactui-color-line` | core（建議） | 邊框與分隔線 |
| `color.accent` | `--pactui-color-accent` | core（建議） | 主要動作底色（每個 stage 標頭最多一個） |
| `color.accentInk` | `--pactui-color-accent-ink` | core（建議） | 主要動作上的文字與圖示 |
| `color.rail` | `--pactui-color-rail` | core | rail 底色 |
| `color.railInk` | `--pactui-color-rail-ink` | core | rail 圖示與文字 |
| `color.railActive` | `--pactui-color-rail-active` | core | rail 選中項目底色 |
| `color.railActiveInk` | `--pactui-color-rail-active-ink` | derived | rail 選中項目圖示 |
| `color.railHover` | `--pactui-color-rail-hover` | derived | rail 項目滑過底色 |
| `color.railLine` | `--pactui-color-rail-line` | derived | rail 與 sidebar 之間的分隔線 |
| `color.mention` | `--pactui-color-mention` | core | @提及底色 |
| `color.focus` | `--pactui-color-focus` | derived | 鍵盤焦點外框 |
| `color.scrim` | `--pactui-color-scrim` | derived | 浮層與抽屜後方的遮罩 |
| `color.shadow` | `--pactui-color-shadow` | derived | 陰影顏色 |
| `color.ok` | `--pactui-color-ok` | core | 完成（語意固定，不可挪用） |
| `color.warn` | `--pactui-color-warn` | core | 待決、等待核准（語意固定，不可挪用） |
| `color.danger` | `--pactui-color-danger` | core | 失敗與離線（語意固定，不可挪用） |
| `color.info` | `--pactui-color-info` | core | 執行中與任務徽章（語意固定，不可挪用） |
| `color.task.todo` | `--pactui-color-task-todo` | derived | 看板：待辦 |
| `color.task.inProgress` | `--pactui-color-task-in-progress` | derived | 看板：進行中 |
| `color.task.blocked` | `--pactui-color-task-blocked` | derived | 看板：受阻 |
| `color.task.inReview` | `--pactui-color-task-in-review` | derived | 看板：審查中 |
| `color.task.done` | `--pactui-color-task-done` | derived | 看板：完成 |
| `color.task.cancelled` | `--pactui-color-task-cancelled` | derived | 看板：已取消 |
| `color.actor.user` | `--pactui-color-actor-user` | derived | transcript：人 |
| `color.actor.worker` | `--pactui-color-actor-worker` | derived | transcript：Worker |
| `color.actor.agent` | `--pactui-color-actor-agent` | derived | transcript：agent |
| `color.actor.system` | `--pactui-color-actor-system` | derived | transcript：系統訊息 |
| `color.syntax.keyword` | `--pactui-color-syntax-keyword` | derived | 程式碼：關鍵字 |
| `color.syntax.string` | `--pactui-color-syntax-string` | derived | 程式碼：字串 |
| `color.syntax.comment` | `--pactui-color-syntax-comment` | derived | 程式碼：註解 |
| `color.syntax.number` | `--pactui-color-syntax-number` | derived | 程式碼：數字 |
| `color.syntax.function` | `--pactui-color-syntax-function` | derived | 程式碼：函式名 |
| `radius.sm` | `--pactui-radius-sm` | core | 按鈕、清單項目、輸入框圓角 |
| `radius.md` | `--pactui-radius-md` | core | 卡片、看板欄、浮層圓角 |
| `radius.lg` | `--pactui-radius-lg` | derived | Composer 等大型容器圓角 |
| `radius.full` | `--pactui-radius-full` | derived | 膠囊形（chip、徽章、圓形按鈕） |
| `border.style` | `--pactui-border-style` | core | 邊框樣式（solid／dashed） |
| `border.width` | `--pactui-border-width` | derived | 邊框寬度 |
| `font.ui` | `--pactui-font-ui` | core | 介面字型 |
| `font.mono` | `--pactui-font-mono` | core | 程式碼、工具卡字型 |
| `font.display` | `--pactui-font-display` | core | 左 sidebar 大標題字型 |
| `density` | `--pactui-density` | core | 整體縮放（1 = 14px 基準） |
| `motion.fast` | `--pactui-motion-fast` | core | 短動畫（滑過、按壓）；prefers-reduced-motion 時為 0 |
| `motion.normal` | `--pactui-motion-normal` | core | 一般動畫（抽屜、浮層）；prefers-reduced-motion 時為 0 |

衍生版面變數（由 token 計算）：

- `--pactui-text-xs` — 11.5px × density：徽章、計數
- `--pactui-text-sm` — 12.5px × density：說明、麵包屑
- `--pactui-text-md` — 14px × density：內文基準
- `--pactui-text-lg` — 16px × density：stage 標題
- `--pactui-text-xl` — 20px × density：KPI 數字
- `--pactui-text-display` — 24.5px × density：sidebar 大標題（1.75em）
- `--pactui-space-1` — 4px × density
- `--pactui-space-2` — 8px × density
- `--pactui-space-3` — 12px × density
- `--pactui-space-4` — 16px × density
- `--pactui-space-5` — 20px × density
- `--pactui-space-6` — 24px × density
- `--pactui-space-8` — 32px × density
- `--pactui-space-10` — 40px × density
- `--pactui-control-height` — 32px × density：按鈕與輸入框高度（觸控裝置 44px）
- `--pactui-control-height-sm` — 28px × density：小型控制項
- `--pactui-border` — border.width + border.style + color.line 的組合
- `--pactui-shadow-sm` — 卡片微陰影
- `--pactui-shadow-md` — 浮動選單、Composer
- `--pactui-shadow-lg` — 抽屜、對話框

## 殼層（shell）

四區版型（rail｜左 sidebar｜stage｜inspector）與抽屜。殼層擁有版型與響應式行為，套件只填內容。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Shell`](#pactuishell) | PactUI 的四區殼層：rail｜左 sidebar｜stage｜inspector，含響應式收合、抽屜、可調寬度。 | rail、sidebar、stage、inspector |
| [`Rail`](#pactuirail) | 最左側 56px 的全域導覽：在功能（介面套件）之間切換。 | rail |
| [`RailItem`](#pactuirail-item) | rail 上的一個功能（一個介面套件）。 | rail |
| [`Sidebar`](#pactuisidebar) | 左 sidebar 的內容框架：大標題、搜尋、分組的對象清單。 | sidebar |
| [`StageHeader`](#pactuistage-header) | stage 頂端 60px 標頭：麵包屑、標題、動作，以及殼層固定的 inspector 切換鍵。 | stage |
| [`Inspector`](#pactuiinspector) | 右側 inspector 的內容框架：分頁或標題、關閉鍵、卡片群組。 | inspector |
| [`Modal`](#pactuimodal) | 畫面中央彈出的視窗，處理暫時性的次要工作（建立表單、配對、新增模組、匯入）。 | stage |
| [`Drawer`](#pactuidrawer) | 從邊緣滑出的面板，處理暫時性的次要工作（建立表單、篩選、theme 編輯）。 | stage |

### Shell

<a id="pactuishell"></a>`pactui.shell` · stable

rail 換功能、左 sidebar 換對象、stage 做事、inspector 看細節；不跳頁。殼層擁有版型、斷點、抽屜與浮層行為、Esc 關閉、inspector 切換鍵；套件只提供各區內容。

**何時用：** 每個第一方與第三方介面套件的外框（一個 app 一個 Shell）；catalog 與預覽中示範完整版型

**何時不用：** 套件內部的分欄 → 用 stage 內的版面，不要巢狀 Shell；單純的對話框 → Modal

**規則：**

- stage 是唯一必填區域；sidebar、inspector 可省略，省略時 stage 延伸
- 斷點以容器寬度判斷：> 1180 四區常駐；901–1180 inspector 浮層；641–900 sidebar 也浮層（標頭出現選單鍵）；≤ 640 rail 改底部 5 分頁、sidebar 左抽屜、inspector 底部抽屜（約 72% 高）
- rail 固定 56px；sidebar 232–280px（預設 248）；inspector 280–360px（預設 300）；stage 最小 480px
- stage 標頭最右側固定是殼層的切換 inspector 鍵，套件不得佔用
- inspector 必須能被關閉而不影響主要操作；主要動作不可只在 inspector
- 同一份資料只在一個區域編輯
- 三個區域的內容都要能在 320px 寬下使用

**變體：** `wide（> 1180px）`（四區常駐，sidebar 與 inspector 可拖拉調寬）、`laptop（901–1180px）`（inspector 從右側滑出）、`tablet（641–900px）`（sidebar 也從左側滑出）、`mobile（≤ 640px）`（底部分頁＋左抽屜＋底部抽屜）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `rail`（必填） | `ReactNode` |  | <Rail> |
| `sidebar` | `ReactNode` |  | <Sidebar>；省略時 stage 延伸 |
| `stage`（必填） | `ReactNode` |  | <StageHeader> ＋ 主內容（必填） |
| `inspector` | `ReactNode` |  | <Inspector>；省略時隱藏 |
| `mobileTabs` | `ReactNode` |  | 手機底部分頁：<Rail orientation="horizontal">（≤ 5 項） |
| `banner` | `ReactNode` |  | 最上方橫幅（OfflineBanner） |
| `defaultInspectorOpen` | `boolean` | `true` | 寬版時 inspector 預設展開 |
| `persistKey` | `string` |  | 以此鍵把寬度與 inspector 開關存在 localStorage |
| `label` | `string` |  | 可存取名稱 |

**Token：** `color.bg` `color.surface` `color.surface2` `color.line` `color.railLine` `color.scrim` `color.focus` `radius.lg` `radius.full` `border.style` `font.ui` `motion.normal` `motion.fast` `color.shadow`

**無障礙：** rail 為 nav；stage 為 main；inspector 為 complementary（浮層時為 dialog＋aria-modal）；浮層開啟時焦點移入；Esc 或點遮罩關閉並把焦點還給觸發元素；隱藏的浮層設 inert，Tab 不會進入；調寬分隔線為 role=separator，可聚焦，← → 調整（Shift 加大步幅），Home／End 到最小／最大，雙擊還原

**響應式：** 以 container query 判斷（容器寬度，不是視窗寬度），因此在預覽框中也正確收合；手機底部分頁由 mobileTabs 提供，依各套件 mobile.priority 選 4 個＋「更多」

**相關：** `pactui.rail`、`pactui.sidebar`、`pactui.stage-header`、`pactui.inspector`、`pactui.drawer`

```tsx
<Shell
  persistKey="pactui.layout"
  rail={<Rail label="功能">…</Rail>}
  mobileTabs={<Rail label="功能" orientation="horizontal">…</Rail>}
  sidebar={<Sidebar title="新版結帳流程">…</Sidebar>}
  stage={<><StageHeader title="看板" actions={<Button variant="primary">＋ 任務</Button>} />…</>}
  inspector={<Inspector>…</Inspector>}
/>
```

### Rail

<a id="pactuirail"></a>`pactui.rail` · stable

每個 rail 項目是一個 kind=ui 的介面套件。rail 由殼層擁有並繪製；套件只在 manifest 宣告 icon、label、badge、order。手機上同一組項目改為底部分頁（orientation=horizontal）。

**何時用：** Shell 的 rail 區域；手機底部分頁（≤ 5 項：4 個高頻＋更多）

**何時不用：** 切換對象（哪個 Project、哪個頻道） → 左 sidebar 的 ListItem；同一畫面的檢視切換 → Tabs

**規則：**

- 套件不得自行繪製 rail；只透過 manifest contributes.rail 宣告
- 上方放 logo 與 Team／Project 切換，下方放套件、設定、外觀、帳號
- 徽章只用 none／count／dot；count 用 danger 底（待決、失敗）
- kind=panel 的套件不出現在 rail

**變體：** `vertical`（桌面 rail（56px））、`horizontal`（手機底部分頁）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `string` | `"功能"` | 可存取名稱 |
| `brand` | `ReactNode` |  | 上方：logo 與 Team 切換 |
| `footer` | `ReactNode` |  | 下方：設定、外觀、帳號 |
| `orientation` | `"vertical" \\| "horizontal"` | `"vertical"` | 桌面 rail 或手機底部分頁 |
| `children`（必填） | `ReactNode` |  | <RailItem>… |

**Token：** `color.rail` `color.railInk` `color.railActive` `color.railActiveInk` `color.railHover` `color.railLine` `color.danger` `color.surface` `radius.md` `motion.fast`

**無障礙：** <nav aria-label>；目前項目 aria-current="page"；圖示項目以 aria-label 命名（含徽章數量），tooltip 在聚焦時也出現

**響應式：** ≤ 640px 隱藏，改由 Shell.mobileTabs 顯示 horizontal 版本

**相關：** `pactui.rail-item`、`pactui.shell`

```tsx
<Rail label="功能" brand={<Logo />} footer={<RailItem icon={<Settings />} label="設定" />}>
  <RailItem icon={<Home />} label="總覽" active />
  <RailItem icon={<Inbox />} label="待決" badge={4} />
</Rail>
```

### RailItem

<a id="pactuirail-item"></a>`pactui.rail-item` · stable

對應 manifest 的 contributes.rail：icon（單色、currentColor）、label、badge（none／count／dot）。active＝目前 stage 屬於這個套件。

**何時用：** Rail 內的每個功能；手機底部分頁的每一格

**何時不用：** 其他區域的導覽 → ListItem；一般圖示按鈕 → IconButton

**規則：**

- icon 為單色 SVG，使用 currentColor
- label 為套件名稱（≤ 6 字），桌面以 tooltip 顯示、手機顯示在圖示下方
- count 超過 99 顯示 99+

**變體：** `default`（一般）、`active`（目前功能：白底（railActive）與陰影）、`badge count／dot`（待處理數量或提醒點）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `icon`（必填） | `ReactNode` |  | 單色圖示（lucide-react） |
| `label`（必填） | `string` | `"看板"` | 功能名稱 |
| `active` | `boolean` | `false` | 目前功能（aria-current=page） |
| `badge` | `number \| "dot"` |  | 數量或提醒點 |
| `href` | `string` |  | 提供時輸出 <a> |
| `onClick` | `(e: MouseEvent) => void` |  | 點擊 |

**Token：** `color.railInk` `color.railActive` `color.railActiveInk` `color.railHover` `color.railLine` `color.danger` `color.bg` `radius.md` `radius.full` `motion.fast`

**無障礙：** aria-label＝名稱（含數量，例如「待決（4）」）；active 時 aria-current="page"

**響應式：** vertical：40×40px 圖示鍵；horizontal：圖示＋文字，最小高 52px

**相關：** `pactui.rail`、`pactui.badge`

```tsx
<RailItem icon={<Inbox />} label="待決" badge={4} onClick={() => go("decisions")} />
```

### Sidebar

<a id="pactuisidebar"></a>`pactui.sidebar` · stable

回答「我要處理哪個對象？」。選中這裡的項目會改變 stage。

**何時用：** 每個套件的左 sidebar（Project 清單、頻道、Run、Worker、設定分類）

**何時不用：** 主要工作畫面 → stage；對象細節 → Inspector

**規則：**

- 標題用 font.display、1.75em（功能名稱或目前對象）
- 可選搜尋框，接著是分組清單（SectionHeader＋ListItem）
- 不放大型表單與主要動作按鈕（「新增」放 stage 標頭）
- 在 320px 寬的抽屜中也要可用

**變體：** `docked`（寬版常駐）、`overlay`（≤ 900px 為浮層／抽屜，標題旁出現關閉鍵）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"新版結帳流程"` | 大標題 |
| `actions` | `ReactNode` |  | 標題旁的小動作 |
| `search` | `ReactNode` |  | <SearchField> |
| `children`（必填） | `ReactNode` |  | 分組清單 |
| `footer` | `ReactNode` |  | 底部固定區 |

**Token：** `color.surface2` `color.ink` `color.line` `font.display` `density`

**無障礙：** 標題為 h2；浮層時由 Shell 提供 dialog 語意、焦點管理與 Esc 關閉

**響應式：** ≤ 900px 由 Shell 改為浮層；≤ 640px 為左抽屜（最寬 320px）

**相關：** `pactui.shell`、`pactui.list-item`、`pactui.section-header`、`pactui.search-field`

```tsx
<Sidebar title="新版結帳流程">
  <SectionHeader label="檢視" />
  <ListItem label="看板" active />
  <SectionHeader label="標籤" />
  <ListItem label="frontend" meta={4} />
</Sidebar>
```

### StageHeader

<a id="pactuistage-header"></a>`pactui.stage-header` · stable

說明「我正在做什麼」並放這個畫面的動作。最右側的 inspector 鍵屬於殼層；窄版時左側出現開啟 sidebar 的選單鍵。

**何時用：** 每個 stage 的頂端

**何時不用：** 卡片標題 → Card；sidebar 標題 → Sidebar title

**規則：**

- 主要動作最多一個 Button variant=primary
- 最右側固定是殼層的切換 inspector 鍵（由元件自動加入），套件不要在那裡放東西
- 麵包屑 color.ink2、0.82em；標題 1.12em
- 手機上動作改為圖示或收進 Menu，避免換行過多

**變體：** `default`（麵包屑＋標題＋動作）、`narrow`（≤ 900px 左側出現選單鍵）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"看板"` | 標題 |
| `breadcrumb` | `ReactNode` |  | <Breadcrumb> |
| `actions` | `ReactNode` |  | 動作（最多一個 primary） |
| `meta` | `ReactNode` |  | 標題後的附加資訊（PresenceDots、RunStatus） |
| `inspectorToggle` | `boolean` | `true` | 顯示殼層的 inspector 切換鍵 |

**Token：** `color.bg` `color.line` `color.ink` `color.ink2` `font.ui` `density`

**無障礙：** 標題為 h1（每個 stage 一個）；選單鍵 aria-expanded；inspector 鍵 aria-pressed 表示是否顯示

**響應式：** ≤ 640px 不換行、隱藏 meta；動作應精簡

**相關：** `pactui.breadcrumb`、`pactui.button`、`pactui.shell`、`pactui.presence-dots`

```tsx
<StageHeader breadcrumb={<Breadcrumb items={[{ label: "新版結帳流程" }]} />} title="看板"
  actions={<Button variant="primary" icon={<Plus />}>任務</Button>} />
```

### Inspector

<a id="pactuiinspector"></a>`pactui.inspector` · stable

回答「選中的東西細節是什麼？」。選中 stage 內的對象時顯示它的詳情（不跳頁）。Project 裝了白板模組時，第一個分頁固定是白板。

**何時用：** 任務詳情、Run 上下文、討論串、事件流

**何時不用：** 唯一的主要動作 → 放 stage；主要工作畫面 → stage

**規則：**

- 內容由上到下：對象名稱 → 狀態列 → 卡片群組，每張卡片一個主題
- 分頁順序：白板（裝了白板模組時固定第一）→ 套件的詳情 → 面板套件的分頁
- 分頁標題 ≤ 6 個中文字
- 必須能被關閉而不影響主要操作
- 沒有選中對象時顯示 EmptyState（例如「點一張卡片看詳情」）

**變體：** `title`（單一內容（預設標題「詳情」））、`tabs`（多個分頁（segmented））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title` | `ReactNode` |  | 無分頁時的標題（預設「詳情」） |
| `tabs` | `InspectorTab[]` |  | { id, label, content }[] |
| `value` | `string` |  | 目前分頁 |
| `onValueChange` | `(id: string) => void` |  | 切換分頁 |
| `children` | `ReactNode` |  | 無分頁時的內容 |
| `hideClose` | `boolean` | `false` | 隱藏關閉鍵 |

**Token：** `color.surface` `color.surface2` `color.ink` `color.ink2` `color.line` `radius.sm` `font.ui`

**無障礙：** 分頁為 Radix Tabs（← → 切換）；關閉鍵有 aria-label；浮層時 Esc 關閉（Shell）

**響應式：** 901–1180px 為右側浮層；≤ 640px 為底部抽屜（約 72% 高）

**相關：** `pactui.shell`、`pactui.card`、`pactui.tabs`

```tsx
<Inspector>
  <Breadcrumb items={[{ label: "任務" }]} />
  <h2>單頁結帳表單</h2>
  <Card title="驗收條件">…</Card>
</Inspector>
```

### Modal

<a id="pactuimodal"></a>`pactui.modal` · stable

暫時離開主要流程的視窗；關閉後回到原處。手機上自動改為底部抽屜。不是核准機制。

**何時用：** 建立／編輯表單（新任務、新專案、新執行）；設定類的次要面板（配對 runner、新增模組、匯入）；原本從右側滑出的面板

**何時不用：** 核准或確認對外動作 → DecisionCard（套件不得自建確認對話框）；對象詳情 → Inspector；需要邊看主畫面邊調整（例如 theme 即時編輯）→ Drawer modal={false}；快速跳轉與指令 → CommandPalette

**規則：**

- title 必填（可存取名稱）
- footer 放動作，最多一個 primary
- Esc 與點遮罩可關閉
- 不要在 Modal 裡再開 Modal 或 Drawer

**變體：** `sm`（420px，簡短表單）、`md`（560px（預設））、`lg`（760px，內容較多的面板）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `open` | `boolean` |  | 受控開關 |
| `onOpenChange` | `(open: boolean) => void` |  | 開關變更 |
| `trigger` | `ReactElement` |  | 觸發元素 |
| `title`（必填） | `ReactNode` | `"新任務"` | 標題 |
| `description` | `ReactNode` |  | 說明 |
| `size` | `"sm" \\| "md" \\| "lg"` | `"md"` | 寬度 |
| `footer` | `ReactNode` |  | 底部動作 |
| `children`（必填） | `ReactNode` |  | 內容 |
| `container` | `HTMLElement \| null` |  | Portal 容器 |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.hover` `color.scrim` `radius.lg` `radius.sm` `motion.normal` `color.shadow`

**無障礙：** Radix Dialog：role=dialog、aria-modal、焦點鎖定、Esc 關閉並還原焦點；Dialog.Title 提供名稱，description 提供說明

**響應式：** 寬度不超過視窗減 32px；≤ 640px 視窗改為底部抽屜，高度上限 85dvh

**相關：** `pactui.drawer`、`pactui.decision-card`、`pactui.command-palette`

```tsx
<Modal title="新任務" open={open} onOpenChange={setOpen} footer={<Button variant="primary">建立</Button>}>…</Modal>
```

### Drawer

<a id="pactuidrawer"></a>`pactui.drawer` · stable

暫時離開主要流程的面板；關閉後回到原處。不是核准機制。

**何時用：** 需要邊看主畫面邊調整的面板（catalog 的 theme 編輯器，modal={false}）；手機的「更多」選單（side=bottom）

**何時不用：** 核准或確認對外動作 → DecisionCard（套件不得自建確認對話框）；建立／編輯表單、設定類次要面板 → Modal（置中彈出）；對象詳情 → Inspector；Shell 的 sidebar／inspector 浮層 → 由 Shell 自動處理

**規則：**

- title 必填（可存取名稱）
- footer 放動作，最多一個 primary
- Esc 與點遮罩可關閉
- 不要在 Drawer 裡再開 Drawer

**變體：** `right`（右側（預設））、`left`（左側）、`bottom`（底部抽屜（手機））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `open` | `boolean` |  | 受控開關 |
| `onOpenChange` | `(open: boolean) => void` |  | 開關變更 |
| `trigger` | `ReactElement` |  | 觸發元素 |
| `title`（必填） | `ReactNode` | `"編輯 theme"` | 標題 |
| `description` | `ReactNode` |  | 說明 |
| `side` | `"right" \\| "left" \\| "bottom"` | `"right"` | 滑出方向 |
| `width` | `string` |  | 左右抽屜寬度 |
| `footer` | `ReactNode` |  | 底部動作 |
| `children`（必填） | `ReactNode` |  | 內容 |
| `container` | `HTMLElement \| null` |  | Portal 容器 |
| `modal` | `boolean` | `true` | 強制回應（有遮罩、鎖定背景） |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.hover` `color.scrim` `radius.lg` `radius.sm` `motion.normal` `color.shadow`

**無障礙：** Radix Dialog：role=dialog、焦點鎖定、Esc 關閉並還原焦點；Dialog.Title 提供名稱，description 提供說明

**響應式：** 左右抽屜最寬 92vw；手機建議 side=bottom

**相關：** `pactui.shell`、`pactui.decision-card`

```tsx
<Drawer side="bottom" title="新任務" open={open} onOpenChange={setOpen} footer={<Button variant="primary">建立</Button>}>…</Drawer>
```

## 動作（actions）

按鈕、圖示按鈕與選單：使用者發起的動作。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Button`](#pactuibutton) | 觸發一個動作（送出、建立、核准、取消）。 | sidebar、stage、inspector |
| [`IconButton`](#pactuiicon-button) | 只有圖示的按鈕：關閉、切換面板、附加檔案、更多動作。 | rail、sidebar、stage、inspector |
| [`Menu`](#pactuimenu) | 把一組次要動作收進一個按鈕後面（更多、排序、移到…）。 | sidebar、stage、inspector |

### Button

<a id="pactuibutton"></a>`pactui.button` · stable

variant 表示動作的重要性，不表示顏色喜好：primary＝這個區域唯一的主要動作；secondary＝一般動作；ghost＝低強調的次要動作；danger＝破壞性動作（刪除、封存）。

**何時用：** stage 標頭右側的主要動作（例如「＋ 任務」「＋ 新 Project」）；表單送出、對話框確認；卡片內的明確動作（例如「全部待決」）

**何時不用：** 只有圖示沒有文字 → 用 IconButton（必須有 aria-label）；換頁或導覽到其他區域 → 用 ListItem、RailItem 或連結；回答待決事項（核准、拒絕） → 用 DecisionCard，不要自己排按鈕；對外動作（寄信、發 PR 留言）的確認 → 一律送 Decision，不得自建確認對話框

**規則：**

- 每個 stage 標頭最多一個 primary；同一張卡片最多一個 primary
- primary 用 color.accent 底、color.accentInk 字，不可改成狀態色
- danger 只用於破壞性動作，且不可作為品牌色或強調色
- 標籤用動詞開頭的短句（「建立任務」），不用全大寫英文
- 高 32px（density 縮放）；觸控裝置最小 44px
- 非同步動作用 loading，避免重複送出

**變體：** `primary`（區域內唯一的主要動作）、`secondary`（預設；一般動作）、`ghost`（低強調動作，常用在工具列與卡片內）、`danger`（破壞性動作（刪除、封存、停用））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `variant` | `"primary" \\| "secondary" \\| "ghost" \\| "danger"` | `"secondary"` | 動作的重要性 |
| `size` | `"md" \\| "sm"` | `"md"` | md＝32px；sm＝28px（表格列、密集工具列） |
| `children` | `ReactNode` | `"建立任務"` | 按鈕文字 |
| `icon` | `ReactNode` |  | 前置圖示（lucide-react） |
| `iconEnd` | `ReactNode` |  | 後置圖示 |
| `loading` | `boolean` | `false` | 顯示轉圈、停用並設定 aria-busy |
| `disabled` | `boolean` | `false` | 停用 |
| `fullWidth` | `boolean` | `false` | 撐滿容器寬度（手機表單） |
| `onClick` | `(e: MouseEvent) => void` |  | 點擊處理 |

**Token：** `color.accent` `color.accentInk` `color.surface` `color.hover` `color.ink` `color.ink2` `color.line` `color.danger` `color.focus` `radius.sm` `border.style` `font.ui` `motion.fast` `density`

**無障礙：** 原生 <button>，預設 type="button" 避免誤送表單；Enter／Space 觸發；焦點外框來自 color.focus；loading 時設定 aria-busy 並停用；只有圖示時改用 IconButton

**響應式：** 觸控裝置（pointer: coarse）最小高度 44px；手機表單可用 fullWidth

**相關：** `pactui.icon-button`、`pactui.menu`、`pactui.decision-card`、`pactui.stage-header`

```tsx
<Button variant="primary" icon={<Plus />}>任務</Button>
```

### IconButton

<a id="pactuiicon-button"></a>`pactui.icon-button` · stable

圖示代表動作；label 是它的名稱（aria-label 與 tooltip），型別上必填。

**何時用：** 工具列、標頭中意義明確的圖示動作（關閉、切換 inspector、選單）；空間有限的列內動作；Composer 的附加與送出（round）

**何時不用：** 動作意義不明確時 → 用有文字的 Button；區域的主要動作 → 用 Button variant=primary 帶文字

**規則：**

- label 必填，寫成動作（「關閉」「切換 inspector」），不寫圖示名稱
- stage 標頭最右側固定是殼層的切換 inspector 鍵，套件不要在那裡放 IconButton
- toggle 類按鈕用 pressed 表示狀態
- 觸控裝置最小 44×44px

**變體：** `secondary`（有邊框；標頭與卡片中的一般動作）、`ghost`（無邊框；清單列與密集工具列）、`primary`（強調；只用於 Composer 送出這類區域主要動作）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `string` | `"關閉"` | 可存取名稱（aria-label、tooltip） |
| `icon`（必填） | `ReactNode` |  | lucide-react 圖示 |
| `variant` | `"secondary" \\| "ghost" \\| "primary"` | `"secondary"` | 強調程度 |
| `size` | `"md" \\| "sm"` | `"md"` | md≈34px；sm＝28px |
| `shape` | `"square" \\| "round"` | `"square"` | round 用於送出鍵 |
| `tooltip` | `boolean` | `true` | 滑過／聚焦時顯示 label |
| `shortcut` | `string` |  | tooltip 顯示的快捷鍵 |
| `pressed` | `boolean` |  | toggle 狀態（aria-pressed） |
| `disabled` | `boolean` | `false` | 停用 |

**Token：** `color.surface` `color.hover` `color.ink` `color.ink2` `color.line` `color.accent` `color.accentInk` `color.focus` `radius.sm` `border.style` `motion.fast`

**無障礙：** label 型別上必填，輸出為 aria-label；toggle 用 aria-pressed；tooltip 同時在鍵盤聚焦時出現

**響應式：** 觸控裝置最小 44×44px

**相關：** `pactui.button`、`pactui.tooltip`、`pactui.menu`

```tsx
<IconButton label="關閉" icon={<X />} variant="ghost" onClick={close} />
```

### Menu

<a id="pactuimenu"></a>`pactui.menu` · stable

下拉動作清單；每個項目是一個立即生效的動作。破壞性項目以 danger 標示。

**何時用：** 卡片或列上的「更多」動作；標頭空間不足時收納次要動作；鍵盤可用的替代操作（例如任務卡「移到…」取代拖拉）

**何時不用：** 在多個值之間選一個並保留狀態 → 用 Select 或 Tabs；全域搜尋與跳轉 → 用 CommandPalette；只有一個動作 → 直接用 Button

**規則：**

- 項目標籤用動詞開頭
- 破壞性項目設 danger，且放在最後並以分隔線隔開
- 不要在選單裡放主要動作
- 對外動作（寄信、發 PR 留言）選了之後走 Decision，不在選單中直接執行

**變體：** `item`（一般動作）、`item（danger）`（破壞性動作）、`label／separator`（分組標題與分隔線）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `trigger`（必填） | `ReactElement` |  | 觸發元素（Button 或 IconButton） |
| `items`（必填） | `MenuEntry[]` |  | 項目：item｜separator｜label |
| `align` | `"start" \\| "center" \\| "end"` | `"end"` | 對齊觸發元素的位置 |
| `side` | `"top" \\| "right" \\| "bottom" \\| "left"` | `"bottom"` | 出現方向 |
| `label` | `string` |  | 選單的可存取名稱 |
| `open` | `boolean` |  | 受控開關 |
| `onOpenChange` | `(open: boolean) => void` |  | 開關變更 |

**Token：** `color.surface` `color.hover` `color.ink` `color.ink2` `color.line` `color.danger` `radius.md` `radius.sm` `motion.fast` `color.shadow`

**無障礙：** Radix DropdownMenu：方向鍵移動、Enter 選擇、Esc 關閉並把焦點還給觸發元素；支援輸入字首跳到項目；role=menu／menuitem

**響應式：** 觸控裝置項目高度 44px；自動避開視窗邊緣

**相關：** `pactui.icon-button`、`pactui.button`、`pactui.command-palette`

```tsx
<Menu trigger={<IconButton label="更多" icon={<MoreHorizontal />} variant="ghost" />}
  items={[
    { id: "edit", label: "編輯", icon: <Pencil />, onSelect: edit },
    { type: "separator", id: "s" },
    { id: "archive", label: "封存", danger: true, onSelect: archive },
  ]} />
```

## 輸入（inputs）

文字、搜尋、選擇、勾選與對話輸入框。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Checkbox`](#pactuicheckbox) | 開／關一個選項，或在清單中標記多個項目。 | stage、inspector |
| [`Composer`](#pactuicomposer) | 對話型 stage 底部的輸入框：發訊息、@ 提及成員或 Worker、/ 下指令、附加檔案。 | stage |
| [`CopyField`](#pactuicopy-field) | 唯讀文字＋複製鍵：要貼到終端機的指令、一次性配對碼、只顯示一次的 token。 | stage、inspector |
| [`SearchField`](#pactuisearch-field) | 即時篩選目前區域的清單（Project、Run、頻道、元件）。 | sidebar、stage |
| [`Select`](#pactuiselect) | 從一組固定選項中挑一個值（指派人、狀態、theme）。 | stage、inspector |
| [`TextField`](#pactuitext-field) | 輸入一行或多行文字，含標籤、說明與錯誤訊息。 | stage、inspector |

### Checkbox

<a id="pactuicheckbox"></a>`pactui.checkbox` · stable

勾選＝這一項成立（例如驗收條件達成、訊息「作為任務」送出）；indeterminate＝部分成立。

**何時用：** 驗收條件逐條標記達成；設定中的獨立開關；Composer 旁的「作為任務」

**何時不用：** 互斥的多選一 → Select 或 Tabs；立即執行的動作 → Button

**規則：**

- label 必填且描述「勾選後成立的狀態」
- 群組全選用 indeterminate 表示部分勾選

**變體：** `unchecked／checked`（不成立／成立）、`indeterminate`（部分成立）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `ReactNode` | `"表單錯誤即時提示"` | 標籤 |
| `description` | `ReactNode` |  | 補充說明 |
| `checked`（必填） | `boolean` | `false` | 是否勾選 |
| `onCheckedChange`（必填） | `(checked: boolean) => void` |  | 勾選變更 |
| `indeterminate` | `boolean` | `false` | 部分勾選 |
| `disabled` | `boolean` | `false` | 停用 |

**Token：** `color.accent` `color.accentInk` `color.surface` `color.ink` `color.ink2` `color.line` `color.focus` `radius.sm` `motion.fast`

**無障礙：** 原生 input type=checkbox（Space 切換）；indeterminate 透過 DOM 屬性設定，讀屏會讀出「部分勾選」；點擊範圍比方框大

**響應式：** 觸控裝置列高 44px

**相關：** `pactui.select`、`pactui.composer`

```tsx
<Checkbox label="三個步驟合併為單頁" checked={c.met} onCheckedChange={(v) => mark(c.id, v)} />
```

### Composer

<a id="pactuicomposer"></a>`pactui.composer` · stable

殼層統一的對話入口。@Worker 會以該 Worker 的綁定開始 Run（F-08）；/ 指令由殼層統一定義；chips 顯示這次送出的上下文（harness、agent 來源、環境）。

**何時用：** 聊天頻道、Worker 私訊、討論串的底部；Run transcript 底部（追加指示給 agent）

**何時不用：** 一般表單欄位 → TextField；搜尋 → SearchField；全域指令 → CommandPalette

**規則：**

- 對話型 stage 一律使用殼層的 Composer，不自製輸入框（design-guidelines §3.2）
- 圓角卡片：左側附件鍵、中段 chips、右側圓形送出鍵
- Enter 送出、Shift+Enter 換行；輸入法組字中按 Enter 不送出
- @ 與 / 的建議清單行為由殼層統一，套件只提供候選資料
- 閱讀型內容最大寬 860px 置中

**變體：** `default`（空白，送出鍵停用）、`with chips`（顯示上下文 chips（harness、來源、環境））、`with attachments`（上方列出附件；上傳中不能送出）、`sending`（送出中，送出鍵顯示轉圈）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `value` | `string` |  | 受控文字 |
| `defaultValue` | `string` |  | 非受控初始文字 |
| `onValueChange` | `(value: string) => void` |  | 文字變更 |
| `onSend`（必填） | `(text: string) => void \| Promise<void>` |  | 送出（Enter 或送出鍵） |
| `placeholder` | `string` | `"輸入訊息（@ 提及 Worker 會在它的執行環境開始工作）"` | 提示文字 |
| `label` | `string` |  | 可存取名稱 |
| `mentions` | `ComposerSuggestion[]` |  | @ 候選（人與 Worker） |
| `commands` | `ComposerSuggestion[]` |  | / 候選指令 |
| `chips` | `ReactNode` |  | 中段上下文 chips |
| `extra` | `ReactNode` |  | 送出鍵左側的額外控制（例如「作為任務」） |
| `attachments` | `ComposerAttachment[]` |  | 附件清單 |
| `onRemoveAttachment` | `(id: string) => void` |  | 移除附件 |
| `onAttach` | `() => void` |  | 提供時顯示附件鍵 |
| `disabled` | `boolean` | `false` | 停用（例如離線） |
| `sending` | `boolean` | `false` | 送出中 |
| `maxRows` | `number` | `8` | 自動長高的最大行數 |

**Token：** `color.surface` `color.surface2` `color.ink` `color.ink2` `color.line` `color.hover` `color.accent` `color.accentInk` `color.danger` `radius.lg` `radius.md` `radius.sm` `font.ui` `motion.fast` `color.shadow`

**無障礙：** textarea 為 combobox，建議清單為 listbox，以 aria-activedescendant 標示目前項目；↑↓ 移動、Enter／Tab 選擇、Esc 關閉建議清單；附件鍵、送出鍵、移除附件鍵都有 aria-label

**響應式：** 寬度撐滿 stage，最大 860px 置中；觸控裝置按鈕 44px、字級 ≥ 16px

**相關：** `pactui.transcript-item`、`pactui.text-field`、`pactui.command-palette`

```tsx
<Composer
  placeholder="輸入訊息（@ 提及 Worker 會在它的執行環境開始工作）"
  mentions={[{ id: "wkr_pm", label: "PM Worker", kind: "worker" }]}
  commands={[{ id: "task", label: "task", description: "把訊息轉成任務" }]}
  chips={<><Chip>多角色協作 v2</Chip><Chip>lab-gpu-01</Chip></>}
  onAttach={pickFile}
  onSend={post}
/>
```

### CopyField

<a id="pactuicopy-field"></a>`pactui.copy-field` · draft

值以等寬字顯示、不可編輯；按複製後按鈕短暫顯示「已複製」並以 role=status 宣告。size=lg 給短代碼（配對碼）放大顯示。

**何時用：** Host Runner 配對指令與配對碼（F-22 AC-1）；外部 session token、API token 的一次性顯示；ACP 設定片段（pactui acp --project …）

**何時不用：** 可編輯的欄位 → TextField；長段程式碼或檔案內容 → Markdown code block 或 CodeDiff

**規則：**

- 值必須是可直接貼上執行的完整文字，不要省略參數
- 祕密值（token）只在建立當下顯示一次；之後的清單一律遮蔽
- 複製失敗時不顯示「已複製」（使用者可手動選取，值設為 user-select: all）

**變體：** `md`（指令、URL）、`lg`（短代碼放大顯示（配對碼））、`showLabel`（上方顯示標籤）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `value`（必填） | `string` | `"pactui runner pair --url http://localhost:7300 --code 7KQ-29X"` | 要複製的完整文字 |
| `label`（必填） | `string` | `"配對指令"` | 無障礙名稱（showLabel 時也顯示在上方） |
| `showLabel` | `boolean` | `false` | 顯示標籤 |
| `size` | `"md" \\| "lg"` | `"md"` | 尺寸 |
| `onCopied` | `() => void` |  | 複製成功後呼叫 |

**Token：** `color.surface` `color.surface2` `color.ink` `color.ink2` `color.line` `color.hover` `color.focus` `color.ok` `radius.sm` `font.mono`

**無障礙：** 值以 label 命名；複製鍵的名稱含 label（「複製：配對指令」）；複製成功以 role=status（aria-live polite）宣告；觸控裝置上複製鍵 44px 高

**響應式：** 值過長時水平捲動，不換行，避免指令被斷開

**相關：** `pactui.text-field`、`pactui.countdown`

```tsx
<CopyField label={t("pair.command")} value={`pactui runner pair --url ${origin} --code ${code}`} />
```

### SearchField

<a id="pactuisearch-field"></a>`pactui.search-field` · stable

篩選目前可見的對象；不是全域搜尋（全域搜尋是殼層的 ⌘K CommandPalette）。

**何時用：** 左 sidebar 標題下方，篩選對象清單；表格或長清單上方的篩選

**何時不用：** 全域跳轉、執行指令 → CommandPalette（⌘K）；需要送出的表單欄位 → TextField

**規則：**

- 放在左 sidebar 標題下方、分組清單之前（design-guidelines §3.1）
- 輸入即篩選，不需要送出鍵
- Esc 先清空內容，再交給殼層關閉抽屜

**變體：** `empty`（顯示放大鏡與可選的快捷鍵提示）、`filled`（右側出現清除鍵）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `value`（必填） | `string` | `""` | 目前內容 |
| `onValueChange`（必填） | `(value: string) => void` |  | 內容變更 |
| `placeholder` | `string` | `"搜尋 Project"` | 提示文字 |
| `label` | `string` |  | 可存取名稱（預設用 placeholder） |
| `shortcut` | `string` |  | 右側快捷鍵提示，例如 ⌘K |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.hover` `color.focus` `radius.sm` `border.style` `font.ui`

**無障礙：** input type=search 並有 aria-label；清除鍵有 aria-label「清除搜尋」；Esc 清空內容

**響應式：** 觸控裝置高度 44px、字級 ≥ 16px

**相關：** `pactui.sidebar`、`pactui.command-palette`、`pactui.list-item`

```tsx
<SearchField value={q} onValueChange={setQ} placeholder="搜尋 Project" />
```

### Select

<a id="pactuiselect"></a>`pactui.select` · stable

原生 <select>：保留目前選中的值，變更即生效或隨表單送出。

**何時用：** 4 個以上的互斥選項；inspector 中的屬性欄位（狀態、指派人）；設定頁的偏好選擇

**何時不用：** 2–4 個選項且需要一眼看到全部 → Tabs（segmented）；執行一個動作 → Menu；需要搜尋大量選項 → CommandPalette 式的挑選器

**規則：**

- label 必填
- 選項文字簡短、互斥
- 不可用的選項設 disabled 並在 hint 說明原因（例如不允許的狀態轉移）

**變體：** `md`（預設 32px）、`sm`（28px，用於密集的 inspector 屬性列）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `string` | `"狀態"` | 欄位標籤 |
| `hideLabel` | `boolean` | `false` | 視覺隱藏標籤 |
| `options`（必填） | `SelectOption[]` |  | { value, label, disabled? }[] |
| `value`（必填） | `string` |  | 目前值 |
| `onValueChange`（必填） | `(value: string) => void` |  | 值變更 |
| `hint` | `ReactNode` |  | 說明 |
| `error` | `ReactNode` |  | 錯誤訊息 |
| `size` | `"md" \\| "sm"` | `"md"` | 高度 |
| `disabled` | `boolean` | `false` | 停用 |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.focus` `color.danger` `radius.sm` `border.style` `font.ui`

**無障礙：** 原生 select：鍵盤、讀屏、行動裝置選單皆為系統行為；<label for> 連結；error 時 aria-invalid

**響應式：** 行動裝置使用系統選單；觸控高度 44px

**相關：** `pactui.tabs`、`pactui.menu`、`pactui.text-field`

```tsx
<Select label="狀態" size="sm" value={task.status} onValueChange={transition}
  options={[{ value: "todo", label: "待辦" }, { value: "in_progress", label: "進行中" }]} />
```

### TextField

<a id="pactuitext-field"></a>`pactui.text-field` · stable

表單欄位：label 說明要填什麼，hint 補充格式，error 說明哪裡錯、怎麼改。

**何時用：** 建立／編輯表單（任務標題、Project 名稱、登入）；inspector 中的可編輯欄位（任務描述用 multiline）

**何時不用：** 搜尋清單 → 用 SearchField；對話與下指令給 Worker → 用 Composer；從固定選項中挑一個 → 用 Select

**規則：**

- label 必填，不以 placeholder 取代 label
- 錯誤訊息說明原因與修正方式，放在欄位下方
- 同一份資料只在一個區域編輯（design-guidelines §1.1）

**變體：** `single-line`（一行文字）、`multiline`（多行文字（描述、驗收條件））、`invalid`（有 error 時邊框為 color.danger）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `string` | `"任務標題"` | 欄位標籤 |
| `hideLabel` | `boolean` | `false` | 視覺隱藏標籤（仍可被讀屏讀到） |
| `placeholder` | `string` | `"例如：串接金流 sandbox"` | 範例輸入 |
| `hint` | `ReactNode` |  | 欄位說明 |
| `error` | `ReactNode` |  | 錯誤訊息 |
| `multiline` | `boolean` | `false` | 多行（textarea） |
| `required` | `boolean` | `false` | 必填（標籤加 *） |
| `disabled` | `boolean` | `false` | 停用 |
| `type` | `string` | `"text"` | input type（text、email、password…） |
| `value` | `string` |  | 受控值 |
| `onChange` | `(e: ChangeEvent) => void` |  | 變更處理 |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.focus` `color.danger` `radius.sm` `border.style` `font.ui` `motion.fast`

**無障礙：** <label for> 連結欄位；hint 與 error 以 aria-describedby 連結；error 時 aria-invalid；觸控裝置字級 ≥ 16px 以免 iOS 自動縮放

**響應式：** 寬度撐滿容器；觸控裝置高度 44px

**相關：** `pactui.search-field`、`pactui.select`、`pactui.composer`

```tsx
<TextField label="任務標題" required value={title} onChange={(e) => setTitle(e.target.value)} />
```

## 導覽（navigation）

清單項目、分組標題、分頁、麵包屑與指令面板（⌘K）。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Breadcrumb`](#pactuibreadcrumb) | stage 標題上方的所在位置（Team ／ Project ／ 設定）。 | stage、inspector |
| [`CommandPalette`](#pactuicommand-palette) | 全域搜尋與指令（⌘K／Ctrl+K）：跳到任何 Project、任務、畫面，或執行指令。 | stage |
| [`ListItem`](#pactuilist-item) | 左 sidebar 與 inspector 清單中的一個對象（Project、頻道、Run、Worker、篩選）。 | sidebar、inspector |
| [`SectionHeader`](#pactuisection-header) | 清單分組的標題（進行中、已封存、Team 資產）。 | sidebar、inspector |
| [`Tabs`](#pactuitabs) | 在同一區域內切換幾個平行的檢視（inspector 的白板／詳情、對話／任務／檔案）。 | stage、inspector |

### Breadcrumb

<a id="pactuibreadcrumb"></a>`pactui.breadcrumb` · stable

由大到小的路徑；最後一項是目前位置，不可點。

**何時用：** StageHeader 的 breadcrumb；inspector 對象名稱上方的類型標示（任務、討論串）

**何時不用：** 切換同層檢視 → Tabs；主要導覽 → Rail 與左 sidebar

**規則：**

- color.ink2、0.82em（design-guidelines §3.2）
- 最多 3 層；過長時截斷中間項
- 最後一項是目前位置

**變體：** `default`（斜線分隔）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `items`（必填） | `BreadcrumbItem[]` |  | { label, href?, onClick? }[] |

**Token：** `color.ink` `color.ink2` `font.ui` `radius.sm`

**無障礙：** nav aria-label="麵包屑" 包 ol；最後一項 aria-current="page"；分隔符 aria-hidden

**響應式：** 窄寬度換行；手機可只顯示上一層

**相關：** `pactui.stage-header`

```tsx
<Breadcrumb items={[{ label: "新版結帳流程", onClick: openProject }, { label: "設定" }]} />
```

### CommandPalette

<a id="pactuicommand-palette"></a>`pactui.command-palette` · stable

殼層擁有的全域入口；套件透過 manifest 的 contributes.commands 提供項目，不自建第二個 ⌘K。

**何時用：** 殼層全域搜尋；鍵盤使用者快速跳轉與執行指令

**何時不用：** 篩選目前清單 → SearchField；一個按鈕後面的少量動作 → Menu

**規則：**

- ⌘K／Ctrl+K 由殼層統一綁定；套件不得覆蓋
- 項目依 group 分組（Project、任務、指令）
- 選擇後關閉並執行；不在面板內做多步驟流程
- 對外動作的指令仍須走 Decision

**變體：** `results`（依相關度排序、分組顯示）、`empty`（沒有符合的結果）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `open`（必填） | `boolean` | `false` | 是否開啟 |
| `onOpenChange`（必填） | `(open: boolean) => void` |  | 開關變更 |
| `commands`（必填） | `CommandItem[]` |  | { id, label, group?, icon?, hint?, keywords?, onSelect }[] |
| `placeholder` | `string` |  | 輸入框提示 |
| `enableShortcut` | `boolean` | `true` | 監聽 ⌘K／Ctrl+K |
| `container` | `HTMLElement \| null` |  | Portal 容器 |

**Token：** `color.surface` `color.hover` `color.ink` `color.ink2` `color.line` `color.scrim` `radius.md` `radius.sm` `font.ui` `motion.normal` `color.shadow`

**無障礙：** Radix Dialog：開啟時焦點進入輸入框、Esc 關閉並還原焦點；輸入框為 combobox，結果為 listbox，aria-activedescendant 指向目前項目；↑↓ 移動、Enter 執行

**響應式：** 手機貼近頂端並撐滿高度

**相關：** `pactui.search-field`、`pactui.menu`、`pactui.shell`

```tsx
<CommandPalette open={open} onOpenChange={setOpen}
  commands={[{ id: "go-board", label: "看板", group: "畫面", onSelect: () => go("board") }]} />
```

### ListItem

<a id="pactuilist-item"></a>`pactui.list-item` · stable

選中它會改變 stage 的內容（rail 換功能、左 sidebar 換對象）。active 表示目前 stage 顯示的對象。

**何時用：** 左 sidebar 的對象清單與篩選；inspector 卡片中的相關項目（相關 Run）；設定頁的分類清單

**何時不用：** 切換功能 → RailItem；同一畫面內切換檢視 → Tabs；執行動作 → Button 或 Menu

**規則：**

- 高度 ≥ 34px（手機 ≥ 44px）；左圖示、中文字、右側計數或狀態點
- 選中狀態用 color.hover 底色＋粗體，不用 accent
- 右側只放計數、狀態點或時間，不放按鈕
- 選中後改變 stage，不跳頁

**變體：** `default`（一般項目）、`active`（目前 stage 顯示的對象）、`with description`（兩行：名稱＋說明）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `ReactNode` | `"新版結帳流程"` | 名稱 |
| `icon` | `ReactNode` |  | 前置圖示或 Avatar |
| `description` | `ReactNode` |  | 第二行說明 |
| `meta` | `ReactNode` | `"3 待決"` | 右側計數／狀態 |
| `active` | `boolean` | `false` | 目前選中（aria-current=page） |
| `href` | `string` |  | 提供時輸出 <a> |
| `onClick` | `(e: MouseEvent) => void` |  | 點擊 |
| `disabled` | `boolean` | `false` | 停用 |

**Token：** `color.hover` `color.ink` `color.ink2` `color.focus` `radius.sm` `font.ui` `motion.fast` `density`

**無障礙：** button 或 a；選中時 aria-current="page"；文字截斷時以 title 提供全名

**響應式：** 觸控裝置最小高度 44px；在 320px 寬的抽屜中文字截斷

**相關：** `pactui.section-header`、`pactui.sidebar`、`pactui.search-field`、`pactui.rail-item`

```tsx
<ListItem label="新版結帳流程" meta="3 待決" active onClick={() => select(id)} />
```

### SectionHeader

<a id="pactuisection-header"></a>`pactui.section-header` · stable

把左 sidebar 或 inspector 的清單分組；count 計算的是標題所指的東西。

**何時用：** 左 sidebar 清單分組；inspector 內的清單分組

**何時不用：** stage 的頁面標題 → StageHeader；卡片標題 → Card 的 title

**規則：**

- 用 color.ink2、0.84em，不用全大寫英文（design-guidelines §3.1）
- action 只放一個小型 IconButton（例如新增頻道）
- 標題用名詞短語

**變體：** `plain`（只有標題）、`with count`（標題＋計數）、`with action`（右側小型動作）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `label`（必填） | `ReactNode` | `"進行中"` | 分組名稱 |
| `count` | `number` |  | 計數 |
| `action` | `ReactNode` |  | 右側動作（IconButton size=sm） |
| `level` | `2 \\| 3 \\| 4` | `3` | 標題層級（文件大綱） |

**Token：** `color.ink2` `font.ui` `density`

**無障礙：** 輸出 h2–h4，讓讀屏可依標題跳轉；action 需有 aria-label

**響應式：** 抽屜中寬度可窄至 320px

**相關：** `pactui.list-item`、`pactui.sidebar`

```tsx
<SectionHeader label="頻道" action={<IconButton size="sm" variant="ghost" label="新增頻道" icon={<Plus />} />} />
```

### Tabs

<a id="pactuitabs"></a>`pactui.tabs` · stable

切換同一對象的不同面向，不換對象、不換功能、不跳頁。

**何時用：** inspector 的分頁（白板固定第一個，其次是詳情）；stage 標頭下的檢視切換；手機看板的欄切換（segmented）

**何時不用：** 換對象 → 左 sidebar 的 ListItem；換功能 → RailItem；4 個以上且需要保留值的選項 → Select

**規則：**

- 分頁標題 ≤ 6 個中文字（inspector 分頁）
- segmented 用於 2–5 個短選項；underline 用於頁面段落
- 選中 stage 內的對象時，殼層自動切到「詳情」分頁

**變體：** `segmented`（膠囊式切換器，選中項目為白底）、`underline`（底線式分頁）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `items`（必填） | `TabItem[]` |  | { value, label, count?, disabled?, content? }[] |
| `value` | `string` |  | 受控值 |
| `defaultValue` | `string` |  | 非受控初始值 |
| `onValueChange` | `(value: string) => void` |  | 切換 |
| `variant` | `"segmented" \\| "underline"` | `"segmented"` | 外觀 |
| `label`（必填） | `string` | `"檢視"` | 分頁清單的可存取名稱 |
| `fullWidth` | `boolean` | `false` | 平均撐滿寬度 |

**Token：** `color.surface` `color.surface2` `color.hover` `color.ink` `color.ink2` `color.line` `radius.sm` `radius.full` `font.ui` `motion.fast` `color.shadow`

**無障礙：** Radix Tabs：role=tablist／tab／tabpanel；← → 切換、Home／End 到頭尾；tablist 需有 label

**響應式：** 超出寬度時水平捲動；觸控裝置高度 44px

**相關：** `pactui.inspector`、`pactui.select`

```tsx
<Tabs label="inspector" items={[{ value: "board", label: "白板" }, { value: "detail", label: "詳情" }]} value={tab} onValueChange={setTab} />
```

## 資料展示（data-display）

卡片、徽章、頭像、看板欄、任務卡與表格。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Avatar`](#pactuiavatar) | 代表一位成員或一個 Worker。 | sidebar、stage、inspector |
| [`Badge`](#pactuibadge) | 用一個短詞標示狀態或類型（進行中、待決、失敗、已封存）。 | rail、sidebar、stage、inspector |
| [`Card`](#pactuicard) | 把一個主題的內容框成一塊（KPI、Project、驗收條件、相關 Run）。 | stage、inspector |
| [`Chip`](#pactuichip) | 中性的小標籤：上下文（harness、環境）、任務標籤、篩選條件。 | sidebar、stage、inspector |
| [`CodeDiff`](#pactuicode-diff) | 顯示一個檔案的變更：路徑、新增／刪除行數、逐行 diff；長段未變更的行自動折疊。 | stage、inspector |
| [`KanbanColumn`](#pactuikanban-column) | 看板的一欄：同一狀態的任務卡集合，也是拖拉的放置區。 | stage |
| [`Progress`](#pactuiprogress) | 顯示已知比例的完成度（Project 任務完成比例、驗收條件達成數）。 | stage、inspector |
| [`Table`](#pactuitable) | 多欄位的同類資料（觸發器、執行環境、成員、token）。 | stage |
| [`TaskCard`](#pactuitask-card) | 看板上的一個任務：編號、標題、標籤、指派人與狀態徽章。 | stage |

### Avatar

<a id="pactuiavatar"></a>`pactui.avatar` · stable

形狀即身分：人＝圓形、中性底；Worker＝方形、color.accent 底。使用者一眼分辨誰是人、誰是 agent。

**何時用：** 任務卡的指派人；訊息與 transcript 的發言者；清單項目的前置圖示；在線狀態（PresenceDots）

**何時不用：** 一般圖示 → lucide-react 圖示；Team／Project 標誌 → 用文字縮寫按鈕

**規則：**

- 人一律 kind=person（圓形），Worker 一律 kind=worker（方形 accent 底）
- 名字已在旁邊顯示時設 decorative，避免讀屏重複
- 沒有圖片時顯示縮寫（中文取第一字，英文取兩個字首）

**變體：** `person`（成員：圓形）、`worker`（Worker：方形、accent 底）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `kind` | `"person" \\| "worker"` | `"person"` | 人或 Worker |
| `name`（必填） | `string` | `"chiayu"` | 名稱（縮寫與可存取名稱） |
| `src` | `string` |  | 圖片網址 |
| `size` | `"xs" \\| "sm" \\| "md" \\| "lg"` | `"sm"` | 20／24／32／40px |
| `decorative` | `boolean` | `false` | 旁邊已有名字時隱藏於讀屏 |

**Token：** `color.surface2` `color.ink` `color.line` `color.accent` `color.accentInk` `radius.sm` `font.ui`

**無障礙：** 預設 role=img＋aria-label＝名稱；decorative 時 aria-hidden；圖片載入失敗時退回縮寫

**響應式：** 尺寸固定，不隨容器縮放

**相關：** `pactui.presence-dots`、`pactui.task-card`、`pactui.transcript-item`

```tsx
<Avatar name="chiayu" />
```

### Badge

<a id="pactuibadge"></a>`pactui.badge` · stable

tone 的語意固定，套件不可挪用：ok＝完成；warn＝待決與等待核准；danger＝失敗與離線；info＝執行中與任務；dim＝中性（已封存、未指派、類型）。

**何時用：** 任務卡、Project 卡、清單列上的狀態；rail 與分頁上的數量（count）；Decision 的類型（warn）

**何時不用：** 可點擊的篩選或標籤 → Chip；長句說明 → 一般文字；品牌或裝飾色 → 不要用 Badge

**規則：**

- 顏色只能是 ok／warn／danger／info／dim（design-guidelines §5）
- 不可把 danger 當品牌色、不可把 info 用在非執行中／非任務的東西
- 文字 1–6 個字；不要只靠顏色傳達，文字本身要說清楚
- count 超過 99 顯示 99+

**變體：** `ok`（完成、已通過）、`warn`（待決、等待核准）、`danger`（失敗、離線、高優先）、`info`（執行中、任務）、`dim`（中性：已封存、未指派、類型）、`count`（實心數字徽章（rail、分頁））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `tone` | `"ok" \\| "warn" \\| "danger" \\| "info" \\| "dim"` | `"dim"` | 固定語意的狀態色 |
| `dot` | `boolean` | `false` | 前置狀態點 |
| `count` | `number` |  | 數字徽章（提供時忽略 children） |
| `children` | `ReactNode` | `"進行中"` | 文字 |

**Token：** `color.ok` `color.warn` `color.danger` `color.info` `color.ink2` `color.surface` `color.bg` `radius.full` `font.ui`

**無障礙：** 文字本身表達狀態，不只靠顏色；count 徽章旁的元素需有含數量的 aria-label（例如「待決 4」）；所有內建 theme 下文字對自身淡色底 ≥ 4.5:1（validateTheme 檢查）

**響應式：** 不換行；過長時截斷

**相關：** `pactui.run-status`、`pactui.task-card`、`pactui.decision-card`

```tsx
<Badge tone="info">Run 執行中</Badge>
```

### Card

<a id="pactuicard"></a>`pactui.card` · stable

一張卡片＝一個主題。inspector 由上到下是對象名稱 → 狀態列 → 卡片群組。

**何時用：** inspector 的區塊；stage 的 KPI 與 Project 卡片；設定頁的分組

**何時不用：** 看板任務 → TaskCard；待決事項 → DecisionCard；單純的分隔 → 用間距或 SectionHeader，不要卡片套卡片

**規則：**

- 每張卡片一個主題，標題用名詞
- 不要卡片套卡片
- 卡片內最多一個 primary 按鈕
- 可點的卡片要有可聚焦的標題按鈕或連結

**變體：** `default`（白底、細邊框、radius.md）、`interactive`（可點；滑過加深邊框）、`selected`（目前在 inspector 顯示的對象）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title` | `ReactNode` | `"驗收條件"` | 標題 |
| `subtitle` | `ReactNode` |  | 標題旁的次要文字 |
| `actions` | `ReactNode` |  | 標頭右側動作 |
| `padding` | `"none" \\| "sm" \\| "md" \\| "lg"` | `"md"` | 內距 |
| `interactive` | `boolean` | `false` | 可點的卡片 |
| `selected` | `boolean` | `false` | 選中 |
| `as` | `"section" \\| "div" \\| "article" \\| "li"` | `"section"` | 輸出的元素 |
| `children` | `ReactNode` | `"三個步驟合併為單頁"` | 內容 |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.accent` `radius.md` `border.style` `motion.fast` `color.shadow`

**無障礙：** 預設 <section>，標題為 h3；interactive 卡片內需有可聚焦的按鈕或連結

**響應式：** 寬度隨容器；KPI 列在窄寬度改為 2 欄

**相關：** `pactui.task-card`、`pactui.decision-card`、`pactui.section-header`

```tsx
<Card title="相關 Run"><ListItem label="Run #42 · 執行中" meta="12 分" /></Card>
```

### Chip

<a id="pactuichip"></a>`pactui.chip` · stable

描述屬性，不表示狀態；狀態一律用 Badge。可點時是篩選或挑選器，可移除時是可編輯的標籤。

**何時用：** Project 卡片上的環境與 harness；Composer 的上下文 chips；任務標籤（可移除）；篩選條件（可切換）

**何時不用：** 狀態（執行中、失敗、待決） → Badge；主要動作 → Button

**規則：**

- 中性色，不使用狀態色
- 文字簡短（≤ 16 字）
- 可移除的 chip 必須有含名稱的 aria-label

**變體：** `static`（純展示）、`clickable`（可切換（aria-pressed））、`removable`（右側移除鍵）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `children`（必填） | `ReactNode` | `"lab-gpu-01"` | 文字 |
| `icon` | `ReactNode` |  | 前置圖示 |
| `onClick` | `(e: MouseEvent) => void` |  | 提供時成為切換按鈕 |
| `selected` | `boolean` | `false` | 切換狀態 |
| `onRemove` | `() => void` |  | 提供時顯示移除鍵 |
| `removeLabel` | `string` | `"移除"` | 移除鍵的標籤前綴 |

**Token：** `color.surface` `color.surface2` `color.hover` `color.ink` `color.ink2` `color.line` `radius.full` `font.ui`

**無障礙：** 可點時為 button＋aria-pressed；移除鍵 aria-label 含標籤名稱

**響應式：** 容器中自動換行（由父層 flex-wrap 控制）

**相關：** `pactui.badge`、`pactui.composer`

```tsx
<Chip icon={<Server />}>ssh · lab-gpu-01</Chip>
```

### CodeDiff

<a id="pactuicode-diff"></a>`pactui.code-diff` · draft

輸入是變更前後的全文（ACP tool call 的 diff 內容：path、oldText、newText），元件自己算逐行差異。oldText 為 null 代表新檔案。新增行用 ok、刪除行用 danger，與工具卡的語意一致。

**何時用：** Run transcript 裡 agent 修改檔案的工具呼叫（F-11 AC-2）；審查任務時檢視產出的變更

**何時不用：** 已經是 unified diff 字串 → TranscriptItem kind=diff；一般程式碼片段 → Markdown 的 code block

**規則：**

- 新增 ok、刪除 danger；不要用其他顏色表示變更
- 每行前有 +／− 符號，不只靠顏色區分
- 未變更超過 context×2 行時折疊並顯示「N 行未變更」
- 放在工具卡內時可用 hideHeader 避免重複顯示路徑

**變體：** `modified`（修改既有檔案）、`new file`（oldText 為 null：全部是新增行，標頭顯示「新檔案」）、`hideHeader`（不顯示標頭（外層已有路徑））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `path`（必填） | `string` | `"src/coupon/coupon.service.ts"` | 檔案路徑 |
| `oldText`（必填） | `string \| null` | `"if (coupon.expired) {\n  throw new CouponError('expired')\n}"` | 變更前全文；null＝新檔案 |
| `newText`（必填） | `string` | `"if (coupon.expired) {\n  throw new CouponError('expired')\n}\nif (coupon.currency !== cart.currency) {\n  throw new CouponError('currency_mismatch')\n}"` | 變更後全文 |
| `context` | `number` | `3` | 每個變更前後保留的未變更行數 |
| `hideHeader` | `boolean` | `false` | 不顯示標頭 |

**Token：** `color.ok` `color.danger` `color.ink2` `color.line` `color.surface` `color.surface2` `radius.sm` `font.mono` `font.ui`

**無障礙：** <figure> 以路徑為 figcaption；diff 區以路徑命名；每行有 +／− 符號文字，不只靠顏色；可水平捲動，不截斷程式碼

**響應式：** 窄螢幕水平捲動；高度上限 360px，超過時垂直捲動

**相關：** `pactui.transcript-item`、`pactui.decision-card`

```tsx
{toolCall.diffs.map((d) => <CodeDiff key={d.path} path={d.path} oldText={d.oldText} newText={d.newText} />)}
```

### KanbanColumn

<a id="pactuikanban-column"></a>`pactui.kanban-column` · stable

欄＝任務狀態（TASK_BOARD_COLUMNS：待辦、進行中、受阻、審查中、完成）。放入另一欄＝要求轉移狀態，可能被拒（canTransition）。

**何時用：** PM 看板（pactui.board）；任何依狀態分欄的集合

**何時不用：** 一般分組清單 → SectionHeader＋ListItem；表格資料 → Table

**規則：**

- 欄順序依 TASK_BOARD_COLUMNS，不自行增減狀態
- 拖到不允許的欄時顯示 dropRejected；放開後卡片回原位並在原處說明原因（F-23 AC-2）
- 欄顏色點來自 color.task.*，不要自訂顏色
- 手機上一次顯示一欄，以分段控制或左右滑動切換

**變體：** `default`（surface2 底）、`dropActive`（可放置：邊框與底色帶狀態色）、`dropRejected`（不允許的轉移：虛線 danger 邊框）、`empty`（沒有任務時的虛線佔位）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"進行中"` | 欄名 |
| `status` | `"todo" \\| "in_progress" \\| "blocked" \\| "in_review" \\| "done" \\| "cancelled"` | `"in_progress"` | 狀態（決定顏色點） |
| `count` | `number` | `2` | 任務數 |
| `action` | `ReactNode` |  | 欄標頭動作 |
| `footer` | `ReactNode` |  | 欄底部（新增任務） |
| `dropActive` | `boolean` | `false` | 拖拉中且可放置 |
| `dropRejected` | `boolean` | `false` | 拖拉中但不允許 |
| `emptyLabel` | `ReactNode` |  | 空欄文字 |
| `listRef` | `Ref<HTMLDivElement>` |  | 卡片清單（放置區）的 ref |

**Token：** `color.surface2` `color.line` `color.ink` `color.ink2` `color.danger` `color.task.todo` `color.task.inProgress` `color.task.blocked` `color.task.inReview` `color.task.done` `color.task.cancelled` `radius.md` `radius.sm` `motion.fast`

**無障礙：** <section> 以欄名為標題（h3）；拖拉需提供鍵盤替代（dnd-kit KeyboardSensor 或卡片的「移到…」）；拖拉結果以 aria-live 宣告

**響應式：** 桌面並排；≤ 640px 一次一欄（85–100% 寬）並可左右滑動

**相關：** `pactui.task-card`、`pactui.badge`

```tsx
<KanbanColumn title="進行中" status="in_progress" count={tasks.length}>
  {tasks.map((t) => <TaskCard key={t.id} number={t.number} title={t.title} />)}
</KanbanColumn>
```

### Progress

<a id="pactuiprogress"></a>`pactui.progress` · stable

確定的進度（0–100%）。不確定時間的等待用 Skeleton 或 spinner，不用 Progress。

**何時用：** Project 卡片的任務完成度；驗收條件 n／m 達成

**何時不用：** 載入中 → Skeleton；Run 執行中 → RunStatus

**規則：**

- 必須有 label（讀屏）
- 預設用 accent；ok 只在 100% 或全部達成時使用

**變體：** `accent`（預設）、`ok`（已完成）、`info`（執行中的工作量）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `value`（必填） | `number` | `58` | 0–100 |
| `label`（必填） | `string` | `"任務完成度"` | 可存取名稱 |
| `showValue` | `boolean` | `false` | 顯示百分比 |
| `tone` | `"accent" \\| "ok" \\| "info"` | `"accent"` | 顏色 |

**Token：** `color.accent` `color.ok` `color.info` `color.hover` `color.ink2` `radius.full` `motion.normal`

**無障礙：** role=progressbar 搭配 aria-valuenow／min／max 與 aria-label

**響應式：** 撐滿容器寬度

**相關：** `pactui.card`、`pactui.run-status`

```tsx
<Progress value={58} label="任務完成度" showValue />
```

### Table

<a id="pactuitable"></a>`pactui.table` · stable

每列一個對象、每欄一個屬性。點列＝在 inspector 顯示該對象（不跳頁）。

**何時用：** 設定頁的資源清單；需要比較多個屬性的資料

**何時不用：** 依狀態分組的任務 → KanbanColumn；左 sidebar 的對象清單 → ListItem；只有一兩個屬性 → 清單

**規則：**

- 必須有 caption（可視覺隱藏）
- 窄容器隱藏次要欄（hideOnNarrow）或水平捲動，不要擠壓
- 列可點時要能用鍵盤（Enter）
- 沒有資料時用 EmptyState 並給下一步

**變體：** `comfortable`（預設列高）、`compact`（密集列高）、`clickable`（提供 onRowClick 時列可選取）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `columns`（必填） | `TableColumn<T>[]` |  | { key, header, render?, align?, width?, hideOnNarrow? }[] |
| `rows`（必填） | `T[]` |  | 資料列 |
| `rowKey`（必填） | `(row: T) => string` |  | 每列唯一鍵 |
| `caption`（必填） | `string` | `"觸發器"` | 表格標題（讀屏） |
| `showCaption` | `boolean` | `false` | 顯示標題 |
| `onRowClick` | `(row: T) => void` |  | 點列（在 inspector 顯示） |
| `selectedKey` | `string` |  | 選中的列 |
| `empty` | `ReactNode` |  | 沒有資料時顯示（EmptyState） |
| `density` | `"comfortable" \\| "compact"` | `"comfortable"` | 列高 |

**Token：** `color.ink` `color.ink2` `color.line` `color.hover` `color.focus` `font.ui`

**無障礙：** <caption> 與 th scope=col；可點列 tabIndex=0、Enter／Space 觸發、aria-selected

**響應式：** 容器 ≤ 640px 隱藏 hideOnNarrow 欄，其餘水平捲動

**相關：** `pactui.empty-state`、`pactui.list-item`

```tsx
<Table caption="觸發器" rows={triggers} rowKey={(t) => t.id}
  columns={[{ key: "name", header: "名稱" }, { key: "next", header: "下次", hideOnNarrow: true }]}
  onRowClick={(t) => select(t.id)} />
```

### TaskCard

<a id="pactuitask-card"></a>`pactui.task-card` · stable

點卡片＝在 inspector 打開 Task 詳情（stage 保持看板，不跳頁）。拖到別欄＝要求轉移狀態；被拒時卡片回原位並以 error 在原處說明原因。

**何時用：** KanbanColumn 中的任務；任何以卡片呈現任務的清單

**何時不用：** 通用內容區塊 → Card；待決事項 → DecisionCard

**規則：**

- 點擊或 Enter 打開 inspector 的詳情，不換頁（design-guidelines §1.1）
- 指派人用 Avatar：人圓形、Worker 方形
- 徽章只放狀態（Run 執行中＝info、待決＝warn），用 Badge
- 被拒的轉移以 error 顯示原因，數秒後自動消失或下次操作時清除
- realtime 更新以 flash 短暫高亮，遵守 prefers-reduced-motion

**變體：** `default`（一般）、`selected`（目前在 inspector 顯示）、`dragging／overlay`（拖拉中的原位佔位與跟隨游標的複本）、`error`（被拒的轉移，在原處說明原因）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `number`（必填） | `number` | `12` | Project 內的任務編號 |
| `title`（必填） | `string` | `"單頁結帳表單"` | 標題 |
| `assignee` | `{ kind: 'person' \| 'worker'; name: string } \| null` |  | 指派人 |
| `labels` | `array` |  | 標籤 |
| `badges` | `ReactNode` |  | 狀態徽章 |
| `selected` | `boolean` | `false` | 選中 |
| `dragging` | `boolean` | `false` | 拖拉中（原位） |
| `overlay` | `boolean` | `false` | 拖拉複本 |
| `error` | `ReactNode` |  | 被拒原因（F-23 AC-2） |
| `flash` | `boolean` | `false` | realtime 更新高亮 |

**Token：** `color.surface` `color.surface2` `color.ink` `color.ink2` `color.line` `color.accent` `color.focus` `color.danger` `color.info` `radius.sm` `radius.full` `motion.fast` `motion.normal` `color.shadow`

**無障礙：** role=button、tabIndex=0、aria-pressed＝selected；Enter 打開詳情；拖拉的鍵盤操作：Space 開始、方向鍵移動、Space 放下、Esc 取消（dnd-kit）；error 以 role=alert 宣告

**響應式：** 寬度隨欄；手機欄寬 85–100%；觸控時長按開始拖拉，避免與捲動衝突

**相關：** `pactui.kanban-column`、`pactui.avatar`、`pactui.badge`、`pactui.inspector`

```tsx
<TaskCard number={12} title="單頁結帳表單" assignee={{ kind: "worker", name: "前端開發 Worker" }}
  labels={["frontend"]} badges={<Badge tone="info">Run 執行中</Badge>} onClick={() => open(t.id)} />
```

## 回饋（feedback）

載入、空、錯誤、離線、通知與提示：每個區域都必須處理的狀態。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`Countdown`](#pactuicountdown) | 顯示距離期限還剩多少時間（一次性配對碼、Decision 逾時），每秒更新，到期時呼叫 onExpire。 | stage、inspector |
| [`EmptyState`](#pactuiempty-state) | 區域沒有資料時，說明為什麼空、下一步做什麼。 | sidebar、stage、inspector |
| [`ErrorState`](#pactuierror-state) | 區域內容載入失敗時，說明發生什麼事並提供重試。 | sidebar、stage、inspector |
| [`OfflineBanner`](#pactuioffline-banner) | 連線中斷或依賴（Host Runner、執行環境）不可用時，在區域頂端持續標示並說明原因。 | stage、sidebar、inspector |
| [`Skeleton`](#pactuiskeleton) | 內容載入中時，以內容的形狀佔位，避免畫面跳動。 | sidebar、stage、inspector |
| [`Toast`](#pactuitoast) | 一次性操作的短暫回饋（已儲存、建立失敗、可復原）。 | stage |
| [`Tooltip`](#pactuitooltip) | 在滑過或聚焦時，為圖示按鈕或截斷文字補充一句說明。 | rail、sidebar、stage、inspector |

### Countdown

<a id="pactuicountdown"></a>`pactui.countdown` · draft

剩餘時間低於 warnBelow 秒轉為 warn；到期後顯示「已逾時」（danger）並只呼叫一次 onExpire。時間以 mm:ss（超過一小時為 h:mm:ss）顯示。

**何時用：** Host Runner 配對碼的 10 分鐘有效期（F-22 AC-1）；有逾時設定的 Decision（F-09 AC-5）

**何時不用：** 相對時間（3 分鐘前）→ 一般文字；進度 → Progress

**規則：**

- 到期後相關動作要停用或提供重新產生，不要讓使用者拿過期的代碼操作
- 接近到期轉 warn、到期轉 danger；顏色之外一定有文字

**變體：** `normal`（時間充足）、`warn`（低於 warnBelow 秒）、`expired`（已到期）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `until`（必填） | `string \| Date \| number` | `"2099-01-01T00:00:00.000Z"` | 期限（ISO、Date 或 epoch ms） |
| `onExpire` | `() => void` |  | 到期時呼叫一次 |
| `label` | `string` |  | 時間前的文字（預設「剩餘」） |
| `expiredLabel` | `string` |  | 到期後的文字（預設「已逾時」） |
| `warnBelow` | `number` | `60` | 低於幾秒轉為 warn |

**Token：** `color.ink` `color.ink2` `color.warn` `color.danger` `font.ui`

**無障礙：** role=timer（不主動朗讀每秒變化）；到期狀態以文字表達，不只靠顏色

**響應式：** 不換行

**相關：** `pactui.copy-field`、`pactui.decision-card`

```tsx
<Countdown until={pairing.expiresAt} onExpire={() => setExpired(true)} />
```

### EmptyState

<a id="pactuiempty-state"></a>`pactui.empty-state` · stable

「空」是正常狀態，不是錯誤；一定附上下一步（建立第一個、調整篩選）。

**何時用：** 沒有 Project、沒有任務、篩選後無結果；功能尚未提供（「M2 起提供」）；inspector 沒有選中對象

**何時不用：** 載入中 → Skeleton；請求失敗 → ErrorState；離線 → OfflineBanner

**規則：**

- 每個區域都要有空狀態畫面（design-guidelines §7）
- 標題說事實，描述說原因，action 給一個下一步
- action 最多一個 primary

**變體：** `md`（stage 主內容）、`sm`（sidebar、inspector、看板欄等小區域）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"還沒有任務"` | 標題 |
| `description` | `ReactNode` | `"建立第一個任務，或在聊天中把訊息轉成任務。"` | 原因與說明 |
| `icon` | `ReactNode` |  | 圖示 |
| `action` | `ReactNode` |  | 下一步（通常一個 Button） |
| `size` | `"sm" \\| "md"` | `"md"` | 尺寸 |

**Token：** `color.ink` `color.ink2` `color.surface2` `radius.md` `font.ui`

**無障礙：** 純文字結構，標題可被讀屏讀到；action 為一般按鈕，可用鍵盤操作

**響應式：** 置中、最大寬 420px；小區域用 sm

**相關：** `pactui.skeleton`、`pactui.error-state`、`pactui.offline-banner`

```tsx
<EmptyState icon={<ListTodo />} title="還沒有任務" description="建立第一個任務。" action={<Button variant="primary">＋ 任務</Button>} />
```

### ErrorState

<a id="pactuierror-state"></a>`pactui.error-state` · stable

可恢復的錯誤：保留區域框架，只把內容換成錯誤說明與重試鍵；其他區域照常運作。

**何時用：** API 請求失敗（5xx、逾時）；外掛區域當掉（顯示錯誤卡與停用鍵）

**何時不用：** 沒有資料 → EmptyState；整個連線中斷 → OfflineBanner；表單欄位錯誤 → TextField error；一次性操作失敗 → Toast

**規則：**

- 只影響出錯的區域，不要整頁錯誤
- 標題說發生什麼，描述說使用者能做什麼
- 可重試時一定提供 onRetry；技術細節放 details

**變體：** `md`（stage）、`sm`（sidebar、inspector）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"無法載入任務"` | 標題 |
| `description` | `ReactNode` | `"伺服器暫時沒有回應，請稍後再試。"` | 說明 |
| `onRetry` | `() => void` |  | 提供時顯示重試鍵 |
| `retryLabel` | `string` |  | 重試鍵文字 |
| `retrying` | `boolean` | `false` | 重試中 |
| `details` | `string` |  | 技術細節（錯誤碼、requestId） |
| `size` | `"sm" \\| "md"` | `"md"` | 尺寸 |

**Token：** `color.danger` `color.surface` `color.surface2` `color.ink` `color.ink2` `radius.md` `radius.sm`

**無障礙：** role=alert，出現時讀屏會宣告；重試鍵為一般按鈕；重試中設 aria-busy

**響應式：** 置中、最大寬 420px

**相關：** `pactui.empty-state`、`pactui.offline-banner`、`pactui.toast`

```tsx
<ErrorState title="無法載入任務" description="伺服器暫時沒有回應。" onRetry={refetch} />
```

### OfflineBanner

<a id="pactuioffline-banner"></a>`pactui.offline-banner` · stable

danger＝離線（語意固定）；reconnecting 用 warn。畫面繼續顯示最後同步的資料，相關動作停用。

**何時用：** 瀏覽器離線或即時連線中斷（F-29 AC-2）；Host Runner 或環境離線時的 stage 頂端

**何時不用：** 單次請求失敗 → ErrorState 或 Toast；沒有資料 → EmptyState

**規則：**

- 每個區域都要處理離線（design-guidelines §7）：顯示原因並停用相關動作
- 保留最後同步的資料，不要清空畫面
- 恢復後自動消失

**變體：** `offline`（離線（danger））、`reconnecting`（重新連線中（warn））、`unavailable`（依賴不可用（danger），訊息需說明是哪個資源）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `kind` | `"offline" \\| "reconnecting" \\| "unavailable"` | `"offline"` | 類型 |
| `message` | `ReactNode` |  | 原因與影響 |
| `onRetry` | `() => void` |  | 提供時顯示重試鍵 |
| `retryLabel` | `string` |  | 重試鍵文字 |

**Token：** `color.danger` `color.warn` `color.surface` `color.line` `radius.sm`

**無障礙：** role=status＋aria-live=polite，狀態變化會被宣告；不只靠顏色：有圖示與文字

**響應式：** 撐滿區域寬度，文字可換行

**相關：** `pactui.error-state`、`pactui.toast`

```tsx
<OfflineBanner />
```

### Skeleton

<a id="pactuiskeleton"></a>`pactui.skeleton` · stable

「資料在路上」：形狀接近即將出現的內容（文字行、卡片、頭像）。

**何時用：** 首次載入清單、看板、inspector 詳情；切換 Project 時的 stage 內容

**何時不用：** 按鈕送出中 → Button loading；已知進度 → Progress；載入失敗 → ErrorState

**規則：**

- 每個區域都要有載入畫面（design-guidelines §7）
- 形狀模仿真實內容，不用全頁轉圈
- 每個區域只設一次 label（role=status），其餘 Skeleton 純裝飾
- prefers-reduced-motion 時停止閃爍

**變體：** `text`（文字行（lines 指定行數））、`block`（卡片或區塊）、`circle`（頭像）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `variant` | `"text" \\| "block" \\| "circle"` | `"text"` | 形狀 |
| `width` | `string` |  | CSS 寬度 |
| `height` | `string` |  | CSS 高度 |
| `lines` | `number` | `3` | 文字行數 |
| `label` | `string` |  | 設定時包成 role=status 並提供讀屏文字 |

**Token：** `color.hover` `color.surface` `radius.sm` `radius.md` `motion.normal`

**無障礙：** 形狀本身 aria-hidden；區域層級用 label 宣告「載入中」（role=status）

**響應式：** 寬度隨容器

**相關：** `pactui.empty-state`、`pactui.error-state`

```tsx
<Skeleton label="載入 Project" lines={4} />
```

### Toast

<a id="pactuitoast"></a>`pactui.toast` · stable

通知剛剛發生的事，會自動消失；重要且需要處理的事不能只靠 Toast（改用 Decision 或 ErrorState）。

**何時用：** 操作成功或失敗的回饋；提供「復原」的機會

**何時不用：** 需要人決定的事 → DecisionCard（Decision）；區域載入失敗 → ErrorState；持續性的狀態（離線） → OfflineBanner；確認對話框 → 不要自建，對外動作走 Decision

**規則：**

- 透過 <ToastProvider> 與 useToast().show() 使用
- 標題一句話；最多一個 action
- tone 沿用固定語意：ok 完成、warn 待決、danger 失敗、info 執行中
- 不得用 Toast 取代 alert/confirm 做決策

**變體：** `neutral`（一般訊息）、`ok`（完成）、`warn`（需要注意）、`danger`（失敗（停留較久））、`info`（進行中）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `title`（必填） | `ReactNode` | `"已建立任務 #53"` | 標題 |
| `description` | `ReactNode` |  | 說明 |
| `tone` | `"neutral" \\| "ok" \\| "warn" \\| "danger" \\| "info"` | `"neutral"` | 語意 |
| `action` | `{ label: string; onClick: () => void }` |  | 一個動作（例如復原） |
| `onDismiss` | `() => void` |  | 關閉 |

**Token：** `color.surface` `color.ink` `color.ink2` `color.line` `color.hover` `color.ok` `color.warn` `color.danger` `color.info` `radius.md` `radius.sm` `motion.normal` `color.shadow`

**無障礙：** 堆疊為 role=status＋aria-live=polite；關閉鍵有 aria-label；danger 預設停留 8 秒，其餘 5 秒

**響應式：** 桌面右下；手機撐滿寬度並避開底部分頁

**相關：** `pactui.error-state`、`pactui.offline-banner`、`pactui.decision-card`

```tsx
const toast = useToast();
toast.show({ title: "已建立任務 #53", tone: "ok" });
```

### Tooltip

<a id="pactuitooltip"></a>`pactui.tooltip` · stable

補充資訊，不是唯一資訊來源；內容消失後使用者仍能完成操作。

**何時用：** rail 圖示的名稱；IconButton 的動作說明與快捷鍵；被截斷的長名稱

**何時不用：** 必要的說明或錯誤訊息 → 直接顯示在畫面上（TextField hint／error）；可互動的內容（按鈕、連結） → 用 Menu 或 Popover；觸控裝置上的主要說明（沒有 hover）

**規則：**

- 內容一句話以內，不放互動元素
- 觸發元素必須可聚焦（button、a）
- 不要重複 aria-label 已經說過且畫面上可見的文字

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `content`（必填） | `ReactNode` | `"切換 inspector"` | 提示文字 |
| `children`（必填） | `ReactElement` |  | 可聚焦的觸發元素 |
| `side` | `"top" \\| "right" \\| "bottom" \\| "left"` | `"top"` | 出現方向 |
| `delay` | `number` | `400` | 顯示延遲（毫秒） |
| `shortcut` | `string` |  | 快捷鍵，例如 ⌘K |

**Token：** `color.ink` `color.bg` `radius.sm` `font.ui` `motion.fast` `color.shadow`

**無障礙：** Radix Tooltip：聚焦時也會出現，Esc 關閉；以 aria-describedby 連到觸發元素

**響應式：** 觸控裝置不依賴 tooltip 傳達資訊

**相關：** `pactui.icon-button`、`pactui.rail-item`

```tsx
<Tooltip content="切換 inspector" shortcut="⌘I"><button aria-label="切換 inspector">…</button></Tooltip>
```

## 協作與 agent（collaboration）

待決卡、transcript、在線狀態與 Run 狀態：人與 agent 協作的專用元件。

| 元件 | 用途 | 區域 |
| --- | --- | --- |
| [`DecisionCard`](#pactuidecision-card) | 一件需要人決定的事（權限請求、提問、審查、對外動作）：類型、來源、問題、選項按鈕。 | stage、inspector |
| [`Markdown`](#pactuimarkdown) | 安全地顯示使用者或 agent 撰寫的 Markdown（訊息、想法、任務描述）。 | stage、inspector |
| [`PresenceDots`](#pactuipresence-dots) | 顯示此刻還有誰（人或 Worker）在看同一個 Project、任務或文件。 | stage、inspector |
| [`RunStatus`](#pactuirun-status) | 顯示一個 Run（agent 執行）的狀態。 | sidebar、stage、inspector |
| [`TranscriptItem`](#pactuitranscript-item) | Run transcript 與聊天中的一則內容：訊息、思考（預設折疊）、工具卡、diff、計畫、系統訊息。 | stage、inspector |

### DecisionCard

<a id="pactuidecision-card"></a>`pactui.decision-card` · stable

Decision 是 PactUI 唯一的核准機制。回答由殼層處理；同一個 Decision 同時出現在多處（inspector、待決清單、編輯器）時同步，任一處先回答即生效（F-09 AC-3）。

**何時用：** agent 的權限請求（F-09 AC-1）；Worker 提出的問題；審查退回需要人處理；任何宣告 effect: external 的動作（寄信、發 PR 留言、呼叫外部服務）的核准（D-0019）

**何時不用：** 一般表單確認 → Button；操作回饋 → Toast

**規則：**

- 對外動作一律送出 Decision，用 DecisionCard 核准；套件不得自建確認對話框、alert／confirm 或核准流程
- 第一個選項為主要選項（primary），其餘 secondary；選項文字是動作（允許一次、總是允許、拒絕）
- 類型徽章固定為 warn（待決）；已回答顯示 ok，逾時顯示 dim
- 已回答或逾時後不能再回答（顯示結果，不顯示按鈕）
- 回答時收到 409（別處先回答）：改顯示實際結果，並用 notice 說明「已在其他地方回答」
- 手機上從通知到回答不超過 2 次點擊（F-29 AC-4）

**變體：** `open`（待回答：顯示選項按鈕）、`answered`（已回答：顯示選擇與回答者）、`expired`（已逾時）、`compact`（inspector 與清單中的小尺寸）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `kindLabel`（必填） | `string` | `"權限"` | 類型（權限、提問、審查、對外動作） |
| `source` | `ReactNode` | `"新版結帳流程 · Run #41"` | 來源 |
| `question`（必填） | `ReactNode` | `"後端開發 Worker 要執行 npm install stripe"` | 問題 |
| `context` | `ReactNode` |  | 補充上下文（工具呼叫、政策） |
| `options`（必填） | `DecisionOption[]` |  | { id, label }[]；第一個為主要選項 |
| `onAnswer` | `(optionId: string) => void` |  | 回答（由殼層處理） |
| `status` | `"open" \\| "answered" \\| "expired"` | `"open"` | 狀態 |
| `answeredOptionId` | `string` |  | 已選的選項 |
| `answeredBy` | `ReactNode` |  | 回答者與時間 |
| `resultLabel` | `ReactNode` |  | 覆寫結果文字（已取消、文字回答） |
| `notice` | `ReactNode` |  | 選項或結果上方的提示（例如 409：已在其他地方回答） |
| `pendingOptionId` | `string` |  | 送出中的選項 |
| `compact` | `boolean` | `false` | 小尺寸 |

**Token：** `color.warn` `color.ok` `color.info` `color.line` `color.ink` `color.ink2` `color.surface2` `color.accent` `color.accentInk` `radius.sm` `font.mono`

**無障礙：** <article>；選項為 role=group 並以問題命名；回答結果以 role=status 宣告；送出中的選項 aria-busy，其餘停用

**響應式：** 手機上選項按鈕撐開，觸控 44px

**相關：** `pactui.badge`、`pactui.button`、`pactui.transcript-item`

```tsx
<DecisionCard kindLabel="權限" source="新版結帳流程 · Run #41"
  question="後端開發 Worker 要執行 npm install stripe"
  options={[{ id: "once", label: "允許一次" }, { id: "always", label: "總是允許" }, { id: "deny", label: "拒絕" }]}
  onAnswer={(id) => decisions.answer(dec.id, id)} />
```

### Markdown

<a id="pactuimarkdown"></a>`pactui.markdown` · stable

GitHub 風格 Markdown（表格、核取清單、刪除線）；原始 HTML 一律移除；@名稱 以 mention 黃底標示；連結開新分頁。

**何時用：** TranscriptItem 的訊息與想法內文（已內建）；任務描述、驗收條件、Decision 說明

**何時不用：** 一行純文字 → 直接輸出文字；程式碼差異 → TranscriptItem kind=diff；可編輯內容 → TextField multiline

**規則：**

- 永遠不要用 dangerouslySetInnerHTML 顯示使用者內容，改用 Markdown
- 標題層級在卡片內最多 h3 的視覺大小
- 長程式碼區塊水平捲動，不撐開版面

**變體：** `default`（內文樣式繼承容器字級）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `children`（必填） | `string` | `"請 @小林 確認 **驗收條件**：\n\n- [x] 單頁表單\n- [ ] 錯誤提示"` | Markdown 原文 |

**Token：** `color.ink` `color.ink2` `color.line` `color.surface2` `color.mention` `color.accent` `font.mono` `radius.sm`

**無障礙：** 輸出語意化 HTML（清單、表格、標題）；外部連結加 rel=noreferrer noopener

**響應式：** 表格與程式碼區塊在窄寬度下水平捲動

**相關：** `pactui.transcript-item`

```tsx
<Markdown>{task.description}</Markdown>
```

### PresenceDots

<a id="pactuipresence-dots"></a>`pactui.presence-dots` · stable

即時在線狀態（WS presence）。綠點＝活躍，灰點＝閒置。只表示「在看」，不表示權限。

**何時用：** stage 標頭右側（同一畫面還有誰）；任務詳情（還有誰在編輯）

**何時不用：** 指派人 → TaskCard 的 assignee；成員清單 → ListItem＋Avatar

**規則：**

- 最多顯示 3 個頭像，其餘用 +N
- 人圓形、Worker 方形（沿用 Avatar）
- 不要放在 stage 標頭最右側（那是 inspector 鍵）

**變體：** `xs`（20px，標頭與卡片）、`sm`（24px）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `users`（必填） | `PresenceUser[]` |  | { id, name, kind?, src?, idle? }[] |
| `max` | `number` | `3` | 顯示的頭像數 |
| `size` | `"xs" \\| "sm"` | `"xs"` | 尺寸 |

**Token：** `color.ok` `color.ink2` `color.bg` `color.surface2` `color.accent` `radius.full` `radius.sm`

**無障礙：** 整體 role=img，aria-label 列出人數與名字

**響應式：** 手機上可只顯示 +N

**相關：** `pactui.avatar`、`pactui.stage-header`

```tsx
<PresenceDots users={[{ id: "u1", name: "chiayu" }, { id: "w1", name: "PM Worker", kind: "worker" }]} />
```

### RunStatus

<a id="pactuirun-status"></a>`pactui.run-status` · stable

狀態對應固定語意：running＝info（紫色，脈動）、waiting_decision＝warn、completed＝ok、failed＝danger、pending／cancelled＝dim。

**何時用：** Run 清單、Worker 清單的狀態；任務卡上的「Run 執行中」；stage 標頭的目前 Run 狀態

**何時不用：** 任務狀態 → KanbanColumn 的欄位與 Badge；一般狀態詞 → Badge

**規則：**

- 不要自己挑顏色，一律用 RunStatus 對應
- dot 變體必須有可存取名稱（元件已提供）
- running 的脈動遵守 prefers-reduced-motion

**變體：** `badge`（膠囊＋文字）、`inline`（點＋文字（清單列））、`dot`（只有點（sidebar 項目右側））

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `status`（必填） | `"pending" \\| "running" \\| "waiting_decision" \\| "completed" \\| "failed" \\| "cancelled"` | `"running"` | Run 狀態 |
| `variant` | `"badge" \\| "dot" \\| "inline"` | `"badge"` | 外觀 |
| `label` | `string` |  | 覆寫文字（例如「Run 執行中」） |

**Token：** `color.ok` `color.warn` `color.danger` `color.info` `color.ink2` `color.surface` `radius.full` `motion.normal`

**無障礙：** 文字表達狀態；dot 變體以 role=img＋aria-label 提供名稱；脈動在 reduced-motion 下停止

**響應式：** 固定尺寸

**相關：** `pactui.badge`、`pactui.task-card`、`pactui.transcript-item`

```tsx
<RunStatus status="running" label="Run 執行中" />
```

### TranscriptItem

<a id="pactuitranscript-item"></a>`pactui.transcript-item` · stable

kind 決定呈現：message＝markdown 訊息；thought＝agent 的思考，預設折疊；tool＝一次工具呼叫及狀態（等待核准時內嵌 DecisionCard）；diff＝檔案變更；plan＝步驟清單；system＝置中的系統事件。

**何時用：** Run 檢視的即時 transcript（F-11、F-23）；聊天頻道的訊息與系統事件

**何時不用：** 一般內容區塊 → Card；待決清單 → DecisionCard

**規則：**

- 思考預設折疊（design-guidelines §5）
- markdown 一律經 rehype-sanitize，不允許原始 HTML
- @提及以 color.mention 底色標示
- 工具狀態沿用固定語意：執行中 info、完成 ok、失敗 danger、等待核准 warn
- 權限請求的核准按鈕放在工具卡內的 DecisionCard，不自製按鈕
- 工具參數與結果用 input／output，預設折疊；檔案變更放在工具卡內的 CodeDiff
- 閱讀型內容最大寬 860px 置中（由 stage 容器控制）

**變體：** `message`（訊息（markdown））、`thought`（思考，預設折疊）、`tool`（工具呼叫卡）、`diff`（檔案 diff）、`plan`（計畫步驟）、`system`（系統事件）

| prop | 型別 | 預設 | 說明 |
| --- | --- | --- | --- |
| `kind`（必填） | `"message" \\| "thought" \\| "tool" \\| "diff" \\| "plan" \\| "system"` | `"message"` | 內容類型 |
| `actor` | `{ kind: 'user' \| 'worker' \| 'agent' \| 'system'; name: string; meta?: string }` |  | 發言者 |
| `time` | `string` | `"20:58"` | 時間 |
| `text` | `string` | `"@PM Worker 手機結帳轉換率昨天上線後掉了，先看 **diff** 與埋點。"` | message／thought／system 的文字（markdown） |
| `defaultOpen` | `boolean` | `false` | thought 預設展開 |
| `tool` | `string` |  | 工具名稱（tool） |
| `target` | `string` |  | 工具對象（檔案、指令） |
| `status` | `"running" \\| "done" \\| "failed" \\| "waiting"` |  | 工具狀態 |
| `input` | `string` |  | 工具參數（raw input，預設折疊） |
| `output` | `string` |  | 工具結果（有參數時預設折疊） |
| `children` | `ReactNode` |  | 工具卡內嵌內容（DecisionCard） |
| `file` | `string` |  | diff 的檔名 |
| `diff` | `string` |  | unified diff 內容 |
| `additions` | `number` |  | 新增行數 |
| `deletions` | `number` |  | 刪除行數 |
| `steps` | `{ text: string; done: boolean }[]` |  | 計畫步驟 |

**Token：** `color.ink` `color.ink2` `color.surface` `color.surface2` `color.line` `color.mention` `color.ok` `color.warn` `color.danger` `color.info` `color.actor.user` `color.actor.worker` `color.actor.agent` `color.actor.system` `color.syntax.comment` `color.syntax.function` `font.mono` `radius.sm` `radius.md` `motion.fast`

**無障礙：** 思考、工具參數與結果用原生 <details>／<summary>，鍵盤可展開；計畫步驟以文字標示完成與否（不只靠圖示）；頭像在名字旁為 decorative

**響應式：** 程式碼與 diff 水平捲動，不擠壓；手機上頭像欄縮窄

**相關：** `pactui.composer`、`pactui.decision-card`、`pactui.code-diff`、`pactui.run-status`、`pactui.avatar`

```tsx
<TranscriptItem kind="message" actor={{ kind: "user", name: "chiayu" }} time="20:58" text="@PM Worker 先看 diff。" />
```
