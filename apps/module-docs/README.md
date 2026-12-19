# @pactui/module-docs

PactUI API 的公開網站（GitHub Pages）。讀者是兩種開發者：用工作空間當基礎設施的外部 harness，以及模組作者。內容在建置時從程式產生，程式是唯一的真相來源：

- 端點：`apps/server/src/http/*-routes.ts` 實際註冊的路由；請求格式是處理程式實際用來解析的 schema；權限是處理程式或它呼叫的服務方法實際檢查的動作（`src/catalog.ts`）
- 型別：`packages/protocol` 匯出的每個 zod schema 各一頁（欄位、限制、列舉值、JSON Schema、在哪裡用到）
- 事件：`EventSchemas` 的每種事件與 payload
- 沙盒與 Harness API：`apps/server/src/modules/sandbox.ts`、`harness-api.ts`
- 權限是否有檢查、manifest 欄位是否有程式讀取：掃描 `apps/server`、`apps/web`、`apps/runner`
- 內建模組與範例：`apps/server/src/modules/builtin.ts`、`apps/server/seed/modules/goal-board`

人寫的說明在 `src/content.ts`（模組）與 `src/docs/`（端點、型別、欄位、事件、規劃中）。程式多了端點、型別、欄位、列舉值、事件、權限、錯誤碼、Harness 方法或 MCP 工具而說明沒寫，或說明寫了程式已經沒有的東西，建置會失敗。`src/docs/planned.ts` 的每一項有偵測條件，出現在程式裡時建置也會失敗，提醒把它移到現況。

```sh
pnpm --filter @pactui/module-docs build     # 輸出到 apps/module-docs/dist
pnpm --filter @pactui/module-docs preview   # 建置並在 http://localhost:4310 預覽
pnpm --filter @pactui/module-docs test      # 只檢查，不寫檔
```

來源連結指向建置的 commit；本機建置要連結時設 `DOCS_REPO_URL=https://github.com/<owner>/<repo>`。部署見 `.github/workflows/module-docs.yml`（main 推送後發布到 GitHub Pages）。
