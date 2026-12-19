# PactUI

共享工作狀態與記憶的中介平台：介面、agent 來源與 harness 都可以抽換，工作狀態與記憶留在使用者手上。

- 規格與決策：[docs/](docs/README.md)
- 開發規則：[AGENTS.md](AGENTS.md)
- 模組 API 網站：[apps/module-docs](apps/module-docs/README.md)（從程式產生，GitHub Pages 發布）

## 開發

```sh
pnpm install
pnpm seed:dev      # 首次設定＋示範 Project（帳密見 apps/server/seed/dev.json）
pnpm dev:server    # API（http://localhost:7300，資料在 apps/server/data）
pnpm dev:web       # Web UI（Vite）
pnpm dev:catalog   # Design system catalog
pnpm --filter @pactui/module-docs preview  # 模組 API 網站（http://localhost:4310）
pnpm typecheck && pnpm test
```

- 伺服器設定見 [apps/server/.env.example](apps/server/.env.example)（`PACTUI_PROFILE`、`PACTUI_PORT`、`PACTUI_DATA_DIR`、`PACTUI_WEB_DIR`…）。
- 重建投影：`pnpm --filter @pactui/server rebuild-projections`（先停伺服器）。
- 主機程式：`pnpm --filter @pactui/runner dev --version`（見 [apps/runner](apps/runner/README.md)）。

## Docker（solo）

```sh
pnpm docker:build                                  # 或 docker build -f docker/Dockerfile -t pactui:dev .
docker compose -f docker/compose.yml up -d --build # 只綁定 127.0.0.1:7300，資料在具名 volume pactui-data
```
