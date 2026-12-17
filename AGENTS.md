# PactUI：給開發 agent 的規則

規格在 `docs/`（唯一正式版本，程式不得與之矛盾；要改規格先問 chiayu）。撰寫或修改 `docs/` 時依 `docs/AGENTS.md`。

## 結構

| 路徑 | 內容 |
|------|------|
| `packages/protocol` | 前後端唯一契約：ID、事件、投影、REST DTO、WS 訊息。型別只從這裡匯入，不要重新定義 |
| `packages/tokens` | design tokens：`TOKEN_SCHEMA`、內建 theme、CSS 變數產生、對比檢查 |
| `packages/ui` | 元件庫 `@pactui/ui`；每個元件旁有 `*.meta.ts` |
| `packages/sdk` | API client `@pactui/sdk` |
| `apps/web` | 第一方 Web UI（四區殼層、PWA） |
| `apps/catalog` | design system catalog（即時預覽、theme 即時編輯） |
| `apps/server` | API Gateway＋Core（事件日誌、投影、REST、WS） |
| `apps/runner` | `pactui` CLI（Host Runner、`pactui acp`） |
| `design-system/catalog.json` | 由元件 meta 產生的語意參考，**寫介面前先查這份** |

## 介面規則

1. 寫畫面前先查 `design-system/catalog.json`（或 `packages/ui/src/**/*.meta.ts`），能用既有元件就不要自製。
2. 只用語意 token（`var(--pactui-*)`），不得寫死色碼、字型、px 圓角。狀態色語意固定：`ok` 完成、`warn` 待決、`danger` 失敗與離線、`info` 執行中。
3. 新增或修改元件必須同步更新它的 `*.meta.ts`，再跑 `pnpm --filter @pactui/ui catalog:build` 重產 `catalog.json`。
4. 四區分工：rail 換功能、左 sidebar 換對象、stage 做事、inspector 看細節；不跳頁。詳見 `docs/ui/design-guidelines.md`。
5. 字串集中在 i18n 檔，繁體中文為預設。

## 後端規則

1. 事件日誌是唯一真相；所有寫入都是追加事件，再更新投影。
2. 每個 scope 的 `seq` 單調遞增無間隙；寫入衝突回 `409 conflict`。
3. 錯誤格式與 HTTP 對照用 `@pactui/protocol` 的 `ApiError`、`ERROR_STATUS`。
4. 跨 scope 無權存取一律回 404。

## 工具

- Node 24、pnpm 11、TypeScript 7。`pnpm typecheck`、`pnpm test`、`pnpm build`。
- 不要 push、不要開 PR、不要安裝全域工具。
- `D:\Projects\dev-self\Panergo` 是舊版專案，只能讀，不能改。
