# @pactui/runner（`pactui`）

主機端程式：Host Runner（D-0009、F-22）與 `pactui acp` 編輯器轉接（M3，目前仍是 stub）。

```sh
pnpm --filter @pactui/runner dev -- --version       # 開發時直接跑 TypeScript
pnpm --filter @pactui/runner build                  # 打包成單一檔案 dist/pactui.mjs
node apps/runner/bin/pactui.mjs --version

# 1. 在 Web UI（或 POST /teams/{T}/runners/pairing-codes）取得配對碼（10 分鐘內有效、只能用一次）
node apps/runner/bin/pactui.mjs runner pair --url http://localhost:7300 --code ABCD-EFGH [--name my-laptop]
# 2. 允許 agent 存取的目錄（預設只有家目錄）
node apps/runner/bin/pactui.mjs runner roots add D:\work\my-repo
node apps/runner/bin/pactui.mjs runner roots list
# 3. 連線並等待工作（Ctrl+C 結束）
node apps/runner/bin/pactui.mjs runner start
```

- 設定檔 `runner.json`：Windows 在 `%APPDATA%\pactui\`，其他平台在 `$XDG_CONFIG_HOME/pactui/`（預設 `~/.config/pactui/`），權限 0600；`PACTUI_CONFIG_DIR` 可覆寫。內含 runner token，不要提交或分享。
- `runner start`：送 hello（本機環境、allowedRoots、可用的 agent 指令），每 15 秒 heartbeat，斷線後以 1→30 秒退避重連；被撤銷（401／close 4401）就停止。
- 路徑守門（`PathGuard`）：只接受絕對路徑、拒絕 `..`、解析 symlink／junction 後必須仍在 allowedRoots 內；Windows 不分大小寫。
- agent 指令以 PATH（Windows 含 PATHEXT，`.cmd` shim 經 cross-spawn）尋找；`pactui-mock-agent` 找不到時改用工作區內的 `@pactui/mock-agent`。
- `--version` 同時印出支援的 API 版本；`pair` 會先用 `/api/v1/status` 檢查相容性（spec/07 §1）。
- 打包：esbuild 產生單一 ESM 檔；之後以 Node SEA 包成執行檔（F-25 AC-2）。
