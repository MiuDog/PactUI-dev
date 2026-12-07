# @pactui/runner（`pactui`）

主機端程式：Host Runner（D-0009）與 `pactui acp` 編輯器轉接。目前是 M0 骨架，子命令只印出 `not implemented yet (M2)`。

```sh
pnpm --filter @pactui/runner dev -- --version       # 開發時直接跑 TypeScript
pnpm --filter @pactui/runner build                  # 打包成單一檔案 dist/pactui.mjs
node apps/runner/bin/pactui.mjs --version
node apps/runner/bin/pactui.mjs runner pair --server http://localhost:7300 --code 123456
node apps/runner/bin/pactui.mjs acp --project prj_...
```

- `--version` 同時印出支援的 API 版本（`@pactui/protocol` 的 `API_VERSION`）；`checkServerCompat` 用伺服器 `/api/v1/status` 判斷哪一方需要升級（spec/07 §1）。
- 打包：esbuild 產生不依賴 `node_modules` 的單一 ESM 檔；之後以 **Node SEA**（Single Executable Applications）包成 Windows `.exe` 與 macOS／Linux binary（F-25 AC-2），屆時改輸出 CJS 或用 SEA 的 ESM 支援。
