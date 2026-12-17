# D-0010 PactUI 要能連接 SSH 遠端與各種可用運算資源

- 狀態：已採用（需求）；實作切法見 [Q18](open-questions.md#q18)
- 日期：2026-12-07
- 提出：chiayu

## 決定

PactUI 要能透過本服務連接 SSH 等遠端，或以各種方式接上可用的運算資源（例如 Colab 執行環境）。

## 設計方向

新增「**執行環境（Execution Environment）**」概念：agent、工具、終端機、檔案操作實際發生的地方。D-0009 的 Host Runner 從「唯一的執行處」變成「執行環境的一種驅動者」。

| 類型 | 怎麼接 | 需要在遠端安裝東西嗎 | 適合 |
|------|--------|---------------------|------|
| `local` | Host Runner 所在的主機 | 否 | 預設；編輯器同機開發 |
| `ssh` | Host Runner 以使用者主機的 SSH 設定連到遠端，在遠端執行 agent、指令與檔案操作；ACP stdio 直接走 SSH 通道 | 否（遠端需有 agent CLI 才能跑外部 agent） | 自己的伺服器、實驗室機器、雲端 VM |
| `runner` | 在遠端安裝 `pactui runner`，主動連回 PactUI | 是 | Colab、Kaggle、臨時容器、無法從主機 SSH 進去的環境 |
| 外掛 | 依擴充點（D-0008）新增，例如 Kubernetes、Jupyter kernel | 視外掛 | 之後 |

## 與 Host Runner 拓撲的關係

- 所有執行環境都講同一套 Runner Protocol；容器內的 Harness Engine 不需要知道環境是本機、SSH 還是 Colab。
- `ssh` 環境由某個 Host Runner 代理：SSH 金鑰與設定永遠留在使用者主機，不進容器、不進資料庫。
- `runner` 環境需要能連到 PactUI。PactUI 預設只綁 `127.0.0.1`，因此要由使用者明確開啟對外連線（例如 Tailscale、Cloudflare Tunnel），並強制 TLS 與環境專屬 token。
- Project 的 workspace 改為綁定「執行環境＋路徑」；harness 的角色可以指定不同環境（例如 dev 在本機、訓練工作在 Colab GPU）。

## 影響

- 構想：[02 名詞](../concept/02-concepts.md)、[06 架構](../concept/06-architecture.md)、[08 能力邊界](../concept/08-capabilities-api.md)。
- 規劃書：[spec/01](../spec/01-system-overview.md)、[spec/02](../spec/02-data-model.md)、[spec/04](../spec/04-protocols.md)、[spec/06 F-26](../spec/06-features.md#f-26-執行環境ssh遠端與可用資源)。
