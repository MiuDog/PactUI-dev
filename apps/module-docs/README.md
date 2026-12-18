# @pactui/module-docs

模組 API 的公開網站（GitHub Pages）。內容在建置時從程式產生，程式是唯一的真相來源：

- 型別與限制：`packages/protocol` 的 zod schema（`ModuleManifest`、`FieldRead`、`Capability`、`ErrorCode`、`ENDPOINTS`、`MCP_TOOLS`…）
- 路由：`apps/server/src/http/*-routes.ts` 實際註冊的路由，與 `ENDPOINTS` 比對
- 沙盒與 Harness API：`apps/server/src/modules/sandbox.ts`、`harness-api.ts`
- 權限是否有檢查、欄位是否有程式讀取：掃描 `apps/server`、`apps/web`、`apps/runner` 的程式
- 內建模組與範例：`apps/server/src/modules/builtin.ts`、`apps/server/seed/modules/goal-board`

人寫的說明只在 `src/content.ts`。程式多了欄位、權限、錯誤碼、Harness 方法或 MCP 工具而這裡沒寫，或這裡寫了程式已經沒有的東西，建置會失敗。

```sh
pnpm --filter @pactui/module-docs build     # 輸出到 apps/module-docs/dist
pnpm --filter @pactui/module-docs preview   # 建置並在 http://localhost:4310 預覽
pnpm --filter @pactui/module-docs test      # 只檢查，不寫檔
```

來源連結指向建置的 commit；本機建置要連結時設 `DOCS_REPO_URL=https://github.com/<owner>/<repo>`。部署見 `.github/workflows/module-docs.yml`（main 推送後發布到 GitHub Pages）。
