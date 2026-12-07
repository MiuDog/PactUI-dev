# @pactui/protocol

前後端共用的唯一契約來源（spec/02 資料模型、spec/03 API）。

- `ids.ts`：`<前綴>_<ULID>` ID 規則與產生器。
- `events.ts`：事件信封與各事件 payload 的 zod schema（`EventSchemas` 對照表）。
- `entities.ts`：投影後的讀取模型（Org、User、Team、Project、Task）。
- `api.ts`：REST 請求／回應 DTO、錯誤格式、分頁。
- `ws.ts`：`/ws` 即時訂閱訊息。
- `task-transitions.ts`：Task 狀態機。

規則：新增欄位不破壞相容；改語意要升 `schemaVersion` 並加 upcaster。前後端都只從這裡匯入型別，不自行重新定義。

原始碼以 TypeScript 直接匯出（`exports` 指向 `src`），由使用端的 bundler 或 tsx 編譯。
