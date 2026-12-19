# 模組 UI 層：stage、primary sidebar 與置中 modal

本文件是模組介面層的設計。U1 至 U5 已決定，見 [D-0031](../decisions/0031-module-ui-layer.md)；兩個階段都已實作，實際格式見第六節，以下保留提案時的比較。chiayu 在 2026-12-18 要求模組 API「設計 stage／primary sidebar 的 UI 層（或有更推薦作法）」；同一天另一項工作把原本右側的 inspector 改成置中 modal，本提案一併納入。

同一天 chiayu 對模組定位的補充（另寫成決策紀錄），本提案以它為前提：

- 工作介面就是模組：啟用模組就是啟用它的介面，只能在「設定」裡啟用，不在其他地方加入 rail。
- agent 不自主開發模組，而是自主「搜尋並啟用」模組；可以啟用到什麼程度由使用者設定。啟用模組屬於工作空間 harness 的權限，AI 的自由發揮限制在模組內部。

## 一、現況（main，M2.5）

- 殼層有四區：rail、primary sidebar、stage、inspector（[design-guidelines](../ui/design-guidelines.md)）；inspector 正在改成置中 modal。
- 模組 manifest 的 `interfaces[]` 可以宣告 `stage.view`、`sidebar.view`、`badge`、`mobile`，但上傳模組沒有前端程式：PactUI 一律依第一個有 `states` 的集合畫成看板，不讀 `view`、`sidebar`、`badge`、`mobile`、`icon` 以外的欄位（`apps/web/src/features/modules/ModuleBoardPage.tsx`）。
- 內建模組的畫面寫在網頁程式裡，以 `apps/web/src/registry` 註冊，不經 manifest。
- 舊的 [sdk/ui](../sdk/ui.md) 第三節已規劃「沙盒 iframe＋Host Bridge」的 UI 外掛，但沒有實作，也沒有接到 M2.5 的模組格式。

## 二、要解決的事

1. 上傳模組（包含 agent 寫的模組）能決定自己的 stage 與 sidebar 長什麼樣子。
2. 產品定位要求「超過一維」的介面：2D 草圖、3D、圖表、時間軸，這些無法只靠固定元件做到。
3. 介面不能繞過權限：畫面能讀寫的資料，和 REST、MCP、Harness API 用同一套核准（`reads`、`capabilities`、動作）。
4. 手機、深淺色與主題要一致；inspector 改成 modal 之後，「看細節」改由 modal 承接。

## 三、做法比較

| | A. 宣告式視圖 | B. 沙盒 iframe app | C. 兩層並用（建議） |
|---|---|---|---|
| 怎麼做 | manifest 用 JSON 描述視圖（看板、清單、表格、表單、詳情、Markdown、圖表），綁定集合與動作，PactUI 畫 | 模組附 HTML／JS，在 `sandbox="allow-scripts"` 的 iframe 執行，經 postMessage 的 Host Bridge 呼叫 API | sidebar 與一般畫面用 A；需要畫布、3D、特殊編輯器的 stage 或 modal 用 B |
| 表現力 | 有限，只能用提供的元件 | 完全自由 | 兩者兼得 |
| 上架前檢查 | 容易，就是 JSON，`module check` 可驗證每個綁定 | 只能檢查檔案存在，行為要靠沙盒與 Bridge 擋 | 大多數模組只需要 A |
| 一致性、手機、主題 | PactUI 保證 | 靠模組作者；主題以 CSS 變數傳入 | sidebar 一定一致 |
| 安全 | 沒有模組程式在瀏覽器執行 | iframe 隔離，所有呼叫經 Bridge 檢查 | 同 B |
| 實作量 | 中（元件與綁定） | 中（Bridge、握手、錯誤隔離） | 兩者相加，可分兩階段 |

## 四、建議的形狀（C）

### 4.1 Manifest

```ts
interfaces: [{
  id, label, icon, needsProject, badge, mobile,
  sidebar?: ViewSpec,                       // 只能宣告式：清單、樹、篩選、已存檢視
  stage:    ViewSpec | AppSpec,             // 宣告式，或 iframe app
}]
modals?: [{ id, title, size: "sm" | "md" | "lg" | "full", body: ViewSpec | AppSpec }]   // 取代 inspector
type ViewSpec = { kind: "board" | "list" | "table" | "form" | "detail" | "markdown" | "chart", source: "collection:<id>" | <reads 來源>, ...綁定 }
type AppSpec  = { kind: "app", entry: "ui/index.html" }   // 套件內的檔案
```

- 視圖的資料只能來自核准的 `reads` 與自己的集合；按鈕與拖曳只能呼叫宣告的動作。
- 「選中一筆 → 看細節」由 `onSelect: { openModal: "<modal id>" }` 宣告，不再有右側 inspector。

### 4.2 Host Bridge（iframe app）

沿用 [sdk/ui §3.2](../sdk/ui.md) 的握手，但方法改成 M2.5 的模組 API，權限與 REST 相同：

| 方法 | 對應 |
|------|------|
| `host.data.read(source, query)` | `GET /workspaces/{W}/modules/{M}/data/{source}` |
| `host.records.list(collection, query)`、`host.records.subscribe(...)` | 集合記錄與即時事件 |
| `host.actions.invoke(name, input)` | `POST /actions/{M}.{name}/invoke`（LLM 也走動作，見 D-0030） |
| `host.ui.openModal(id, params)`、`host.ui.toast(...)`、`host.ui.setBadge(n)` | 殼層 |
| `host.theme.tokens`、`host.theme.onChange(cb)` | 主題 |
| `host.context` | `{ workspaceId, projectId, interfaceId, params }` |

iframe 無回應 5 秒顯示錯誤卡；app 檔案隨套件上傳，大小計入 5 MB 上限。

### 4.3 和「介面就是模組」的關係

- 一個模組的 `interfaces` 就是它在 rail 上的入口；模組在設定裡啟用（安裝、接上專案）後入口才出現，停用就消失。現在另外存在的「把介面加到 rail」（`POST /workspaces/{W}/interfaces`）只保留排序與改名，不再是啟用的入口。
- agent 經 MCP 只能搜尋目錄與在使用者允許的範圍內啟用模組；在模組裡，agent 只能呼叫該模組宣告的動作，畫面也只畫該模組宣告的視圖。模組以外的版面（rail、殼層、其他模組）agent 改不了。

### 4.4 分兩階段

1. 宣告式視圖：`list`、`board`、`form`、`detail`，加上 modal；sidebar 一律宣告式。現有「依狀態畫看板」改成 `board` 視圖的預設。
2. iframe app 與 Host Bridge，先只開放 stage 與 modal。

## 五、決定（D-0031）

| # | 問題 | 選項 | 決定 |
|---|------|------|------|
| U1 | 整體做法 | A、B、C（第三節） | C（chiayu 選定） |
| U2 | primary sidebar 能不能用 iframe | 只能宣告式／也可以 iframe | 只能宣告式（照建議）：sidebar 要在窄螢幕當抽屜，一致性比自由度重要 |
| U3 | 內建模組要不要改用同一套宣告 | 改／維持網頁程式內註冊 | 維持（照建議）；只要求內建模組的 manifest 寫實際的 interfaces，文件與實作一致 |
| U4 | 第一階段的宣告式元件 | list、board、form、detail／再加 table、chart、markdown | 先四種（照建議），其他看模組實際需要 |
| U5 | modal 是否也接受別的模組開啟（例如看板點卡片開另一個模組的詳情） | 只能開自己的／可開宣告了契約的 | 只能開自己的（照建議）；跨模組之後用 `requires.contracts` 再談 |

## 六、實作（兩階段）

兩個階段都已實作，對外說明以 [模組 API 文件](https://miudog.github.io/PactUI-dev/module-ui.html) 為準。和第四節的提案相比，實際做法如下：

- 格式（`packages/protocol/src/workspace.ts`）：`stage` 是 `ViewSpec`、`AppSpec`，或舊寫法 `{ view }`（仍畫成預設看板）；`sidebar` 只接受 `ViewSpec` 或舊寫法；manifest 新增 `modals`。`ViewSpec` 目前有 `list`、`board`、`form`、`detail` 四種，`detail` 只能放在 modal。
- 檢查：`checkManifest` 會檢查來源、欄位、狀態、動作是否開放給 `ui`、modal ID、表單欄位；`module check`、`pack` 與伺服器上傳用同一套。app 的 `entry` 要是套件內的 `.html` 檔。
- 檔案：新增 `GET /modules/{moduleId}/versions/{version}/files?path=`，回傳套件內的檔案（文字為 utf8，其他為 base64）；`pactui.module.json` 不提供。
- iframe：`sandbox="allow-scripts"`，以 `srcdoc` 載入，加上 CSP（不能連網，圖片與字型只能用 `data:`、`blob:`）；只載入 `entry` 一個檔案。
- Host Bridge：方法名稱去掉 `host.` 前綴，掛在 `window.pactui`：`data.read`、`records.list`、`actions.invoke`、`ui.openModal`、`ui.close`、`ui.toast`、`ui.setBadge`、`theme.get`、`context.get`。主題變更以事件推送，取代 `theme.onChange`。`records.subscribe` 這一版沒有做。
- 範例模組 `example.idea-board`（`apps/server/seed/modules/idea-board`）用到四種視圖、三個 modal 與一個 iframe 白板。
- 限制：一個模組在 rail 上只畫第一個 `interface`；D-0033 的「只在設定裡啟用」不在這次範圍，接上專案的流程維持原樣。
