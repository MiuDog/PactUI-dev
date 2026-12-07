# PactUI

共享工作狀態與記憶的中介平台：介面、agent 來源與 harness 都可以抽換，工作狀態與記憶留在使用者手上。

- 規格與決策：[docs/](docs/README.md)
- 開發規則：[AGENTS.md](AGENTS.md)

## 開發

```sh
pnpm install
pnpm dev:server    # API（http://localhost:7300）
pnpm dev:web       # Web UI（Vite）
pnpm dev:catalog   # Design system catalog
```
