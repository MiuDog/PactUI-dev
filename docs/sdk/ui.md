# ⑥ UI Extension API（`@pactui/ui`）：版面、Theme、UI 外掛

## 邊界

| 項目 | 內容 |
|------|------|
| 呼叫者 | Theme 作者、UI 外掛作者、第一方介面本身 |
| 前端 | React＋TypeScript（[D-0012](../decisions/0012-frontend.md)） |
| 管理 API | `client.themes`、`client.plugins`（PactUI API） |
| 執行 | Theme：靜態 tokens；外掛：沙盒 iframe＋Host Bridge（第一方元件以同一套 contribution 註冊，但在主程式內執行） |
| 權限 | Org admin 核准外掛；外掛只能呼叫 manifest 宣告的 SDK 方法 |
| 設計規範 | [docs/ui/design-guidelines.md](../ui/design-guidelines.md)（視覺與互動）、[ui-design-guidelines.md](ui-design-guidelines.md)（上架技術檢查） |

## 1. 版面（Shell）

桌面版為四區殼層（chiayu 指定）：**rail ｜ 左 sidebar ｜ stage ｜ inspector**。視覺、互動與響應式的完整規範以 [docs/ui/design-guidelines.md](../ui/design-guidelines.md) 為準，草圖見 [docs/ui/wireframes.html](../ui/wireframes.html)；本節只列實作契約。

| 區域 | 擁有者 | 套件可提供 | manifest 欄位 |
|------|--------|-----------|----------------|
| rail | 殼層 | 一個項目（圖示、名稱、徽章），由殼層繪製 | `contributes.rail` |
| 左 sidebar | 套件 | 對象清單、篩選、已存檢視 | `contributes.sidebar` |
| stage | 套件（必填） | 主要工作畫面 | `contributes.stage` |
| inspector | 套件；其他套件可加分頁 | 詳情、上下文、事件流 | `contributes.inspector`、`contributes.inspectorTabs` |

殼層固定提供、套件不能覆蓋：rail、Team／Project 切換、全域搜尋（⌘K）、待決徽章與通知、theme、帳號、手機底部分頁、抽屜與浮層行為、stage 標頭最右側的「切換 inspector」鍵。

響應式斷點（殼層以 container query 判斷，套件不需判斷裝置）：> 1180 px 四區常駐；901–1180 px inspector 浮層；641–900 px 左 sidebar 與 inspector 皆浮層；≤ 640 px rail 改底部 5 分頁、左 sidebar 為左抽屜、inspector 為底部抽屜。手機底部分頁依各套件 `mobile.priority` 決定。

## 2. Theme

### 2.1 Theme 套件

Theme 只改外觀，不能帶程式碼。格式沿用 [docs/ui/README.md 的 theme manifest](../ui/wireframes.md#theme-擴充建議)，加上發布所需欄位：

```ts
interface ThemeManifest {
  id: ThemeId; name: string;
  version: number;                 // 整數，發布後不可變（與 harness、外掛一致）
  specVersion: 1;
  base: "light" | "dark";          // 系統元件配色與缺漏 token 的回退來源；要同時提供淺深色請發布兩個 theme
  author?: string; description?: string;
  tokens: DesignTokens;            // 未提供的 token 回退到同 base 的內建 theme
  fonts?: { family: string; src: string; weight?: string; style?: string }[];
  advancedCss?: string;            // 選用；需 Org 設定允許，且被包在 @layer pactui-theme
}
```

### 2.2 Design tokens

三層：**基礎 token**（調色盤）→ **語意 token**（theme 作者主要撰寫這層）→ **元件 token**（選用，例如 `kanban.column.bg`）。執行時輸出為 CSS 變數 `--pactui-<group>-<name>`。

| 群組 | 語意 token | 用途 |
|------|-----------|------|
| `color` | `bg`、`surface`、`surface2`、`hover` | stage 底色、卡片與 inspector、左 sidebar 與次要區塊、滑過與選中 |
| `color` | `ink`、`ink2`、`line` | 主要文字、次要文字、邊框 |
| `color` | `accent`、`accentInk` | 主要動作及其文字 |
| `color` | `rail`、`railInk`、`railActive` | rail 專用 |
| `color` | `mention` | @提及底色 |
| `color` | `ok`、`warn`、`danger`、`info` | 完成／待決與等待核准／失敗與離線／執行中與任務徽章；語意固定，不可挪用 |
| `color.task` | `todo`、`inProgress`、`blocked`、`inReview`、`done`、`cancelled` | 看板狀態色（選用，缺漏時由 `ok`／`warn`／`danger`／`info`／`ink2` 推導） |
| `color.actor` | `user`、`worker`、`agent`、`system` | transcript 發言者（選用） |
| `color.syntax` | `keyword`、`string`、`comment`、`number`、`function` | 程式碼高亮（選用） |
| `radius` | `sm`、`md` | 按鈕與清單項目、卡片 |
| `border` | `style` | 邊框樣式 |
| `font` | `ui`、`mono`、`display` | 介面、程式碼、sidebar 大標題 |
| `density` | 數值（1 = 14 px 基準） | 整體縮放 |
| `motion` | `fast`、`normal` | 動畫時長；`prefers-reduced-motion` 時為 0 |

完整清單以 `@pactui/ui` 匯出的 `TOKEN_SCHEMA`（JSON Schema）為準，視覺語意以 [design-guidelines §4](../ui/design-guidelines.md#4-theme-與-token) 為準。

### 2.3 管理 API

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `themes.upload(zip)` → `{ theme, contrastReport }` | `POST /themes` | `theme.published` | `validation_failed`（缺必填 token；對比未達 AA 時只警告，owner 可帶 `force`） |
| `themes.list()`、`get(id)` | `GET /themes` | — | |
| `themes.setDefault({ scope: "org" \| TeamId, themeId })` | `PUT /themes/default` | `theme.default_changed` | |
| `themes.setMine(themeId \| null)` | `PUT /me/theme` | `user.theme_changed` | |

選用順序：個人 > Team > Org > 內建（簡潔淺色、簡潔深色、高對比；預設跟隨系統）。

## 3. 介面套件（UI 外掛）

### 3.1 Manifest（最終格式）

以 [design-guidelines §6](../ui/design-guidelines.md#6-套件-manifest介面部分建議) 的草案為基礎定稿：

```ts
interface UiPackageManifest {
  id: PluginId; name: string;
  version: number;                       // 整數，發布後不可變
  displayVersion?: string;               // 選用，給人看的 semver
  specVersion: 1;
  kind: "ui" | "panel";                  // ui：佔一個 rail 項目；panel：只提供 inspectorTabs，不佔 rail
  entry: string;                         // ESM，於沙盒 iframe 載入；各 view 以 viewId 在 entry 中註冊
  contributes: {
    rail?: { icon: string /* 單色 SVG，用 currentColor */; label: string; badge: "none" | "count" | "dot"; order?: number };   // kind=ui 必填
    sidebar?: { view: string };                                   // 左 sidebar；省略時 stage 延伸
    stage?: { view: string };                                     // kind=ui 必填
    inspector?: { view: string } | null;                          // inspector 預設內容
    inspectorTabs?: { id: string; label: string /* ≤6 個中文字 */; view: string; when: { host?: PluginId; stageKind?: "task" | "run" | "artifact" | "memory" | "board" | string } }[];
    views?: { host: PluginId; label: string; view: string }[];   // 出現在其他套件左 sidebar 的「檢視」清單（例如 pactui.board 多一個「時間軸」）
    artifactRenderers?: { kind: string; mimeTypes?: string[]; view: string }[];
    commands?: { id: string; title: string; keybinding?: string; when?: string }[];
    settingsPages?: { id: string; title: string; view: string }[];
  };
  requires?: { contracts: string[] };                            // D-0015：例如 ["context.board@1"]；目前 scope 沒有模組提供時，此套件不顯示
  recordRenderers?: { type: string; view: string }[];            // D-0015：harness 模組註冊的記錄類型渲染器（例如懸賞卡片）
  mobile?: { priority: "high" | "normal" | "low" };              // 預設 normal
  capabilities: Capability[];                                    // 安裝時顯示給使用者確認
}

type Capability =
  | "project:read" | "task:read" | "task:write" | "message:read" | "message:write"
  | "decision:read" | "decision:answer" | "run:read" | "run:control" | "worker:read"
  | "memory:read" | "memory:write" | "artifact:read" | "artifact:write"
  | "subscribe:project" | "storage:plugin"
  | "record:read" | "action:invoke";                             // D-0015：讀共享集合、呼叫 harness 動作
```

第一方功能（Project 總覽 `pactui.overview`、看板 `pactui.board`、聊天 `pactui.chat`、Run `pactui.runs`、Worker `pactui.workers`、記憶 `pactui.memory`、待決 `pactui.decisions`、設定 `pactui.settings`、共享上下文白板 `pactui.whiteboard`（`kind: panel`，`requires: ["context.board@1"]`；Project 裝有提供該契約的模組時固定為每個 stage 的 inspector 第一個分頁；Project 預設不裝，未裝時 inspector 只顯示選中對象詳情，項目類型由各 harness 模組的 `recordRenderers` 呈現，F-36、[D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)））也以同一份 manifest 格式註冊。

| 擴充點 | 位置 | 例子 |
|--------|------|------|
| `rail`＋`sidebar`＋`stage`＋`inspector` | 一整個新功能 | 「時間軸」「研究儀表板」 |
| `inspectorTabs` | 任一套件的 inspector 加分頁 | Task 成本統計、Run 評估結果 |
| `views` | 其他套件的左 sidebar「檢視」清單 | 看板多一個甘特圖檢視 |
| `artifactRenderers` | 產出物檢視 | `.ipynb`、CSV 圖表 |
| `commands` | 指令面板（⌘K）、快捷鍵 | 「把選取的 Task 交給 Worker」 |
| `settingsPages` | 設定 | 套件自身設定 |

### 3.2 Host Bridge（外掛端 API）

```ts
import { connect } from "@pactui/ui/plugin";

const host = await connect();             // 與 Shell 握手，取得權限內的 SDK 代理
host.context;                              // { orgId, teamId?, projectId?, stage?: { kind, id } }
host.sdk.tasks.list(projectId);            // 與 @pactui/sdk 同簽章；只有 capabilities 涵蓋的方法可用
host.realtime.subscribe(scope, opts);      // 需 "subscribe:project"
host.theme.tokens;                         // 目前 tokens；host.theme.onChange(cb)
host.ui.openStage(viewId, params);         // 開啟 Stage 分頁
host.ui.showToast({ text, tone });
host.ui.setTitle(text); host.ui.setBadge(count);
host.commands.register(id, handler);
host.storage.get/set(key, value);          // 套件專屬設定（需 "storage:plugin"）
host.ui.setRailBadge(countOrDot);          // 更新自己的 rail 徽章
host.selection.onChange(cb);               // stage 內選取變更 → inspector 更新（不跳頁）
```

第一方元件透過 `registerBuiltin(contribution, ReactComponent)` 註冊到同一個 contribution 登錄表。

### 3.3 管理 API

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `plugins.upload(zip)` | `POST /plugins` | `plugin.published` | `validation_failed` |
| `plugins.list()` | `GET /plugins` | — | |
| `plugins.approve(id, version)`／`disable(id)` | `POST /plugins/{id}/approve|disable` | `plugin.approved`／`plugin.disabled` | `forbidden`（非 Org admin） |

## 4. 實作要點

- **Token 管線**：`TOKEN_SCHEMA` 是唯一來源，產生 TypeScript 型別、CSS 變數、預設 theme 與驗證器；第一方程式碼以 lint 規則禁止寫死色碼與尺寸。
- **對比檢查**：上傳時計算 `color.text.*` 對 `color.surface.*` 與 `onAccent`／`onStatus` 對其底色的對比，低於 4.5:1（一般文字）或 3:1（大字、圖示）列入報告。
- **外掛沙盒**：每個外掛一個 `iframe sandbox="allow-scripts"`（不含 `allow-same-origin`），以 `postMessage` 走 Host Bridge；Shell 端依 manifest 權限代理呼叫 `@pactui/sdk`，並以使用者身分執行（外掛權限不能超過使用者）。
- **Theme 傳入外掛**：Shell 在握手時與每次變更時把 tokens 推送給 iframe，`@pactui/ui/plugin` 自動寫成 iframe 內的 CSS 變數。
- **版面持久化**：Sidebar 寬度、收合狀態、Stage 分頁以使用者為單位保存（`user.layout_changed` 不寫事件日誌，存設定表）。
- **錯誤隔離**：外掛 iframe 當掉或無回應 5 秒，Shell 在該區域顯示錯誤卡與「停用外掛」按鈕。
- **Capability 對應**：每個 capability 對應一組 `@pactui/sdk` 方法（對照表由 `@pactui/ui` 匯出）；Host Bridge 以此表檢查，且永遠不超過使用者本身的權限。
- 必測：未宣告 capability 的 Host Bridge 呼叫被拒；theme 切換即時套用到套件；四個斷點的版型轉換；`kind=panel` 不出現在 rail。
