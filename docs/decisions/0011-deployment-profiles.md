# D-0011 三種部署模式，同一個伺服器映像

- 狀態：已採用（需求由 chiayu 提出；通用做法為建議，依此展開）
- 日期：2026-12-07
- 修訂：擴充 [D-0002](0002-deployment.md)（本機自架 Docker 成為三種模式之一）

## 需求

chiayu 預計三種部署模式：

1. **單人本機**：在自己電腦上運行。
2. **公司主機＋內網**：公司主機提供服務，員工電腦經內網連線操作；專案可能在自己電腦，也可能在公司雲端。
3. **本公司託管**：由本公司提供伺服器運行，統一管理帳號與服務（僅參考，不在 MVP）。

## 通用做法

**同一個伺服器映像，三種設定檔（profile）；所有執行都發生在 Runner，Runner 一律主動往外連到伺服器。**

| 項目 | `solo` 單人本機 | `team` 公司主機＋內網 | `hosted` 本公司託管 |
|------|-----------------|----------------------|---------------------|
| 伺服器 | 自己電腦的 Docker Compose | 公司主機的 Docker Compose | 雲端 Kubernetes（Helm） |
| 網路 | 只綁 `127.0.0.1` | 內網位址＋TLS | 公開網域＋TLS |
| 資料庫 | SQLite | SQLite 或 PostgreSQL | PostgreSQL |
| 檔案 | 本機 volume | volume 或 S3 相容儲存 | S3 相容儲存 |
| 帳號 | 本機帳號 | 本機帳號，可接公司 SSO（OIDC／LDAP） | 統一帳號（OIDC） |
| 租戶 | 一個預設 Org | 一個 Org（公司） | 多個 Org |
| Runner | 同一台電腦一個 | 每位員工電腦一個；公司雲端機器用 SSH 環境或遠端 Runner | 同 `team` |
| 擴展 | 單一程序 | 單一程序 | API 無狀態、可水平擴展；事件寫入依 scope 分區 |

### 為什麼這樣能通用

- **伺服器不在自己身上執行任何 agent 或指令**（harness 沙盒除外），所以伺服器放在哪都不影響「專案在哪」。
- **Runner 主動往外連**，穿過 NAT 與防火牆都不需要額外設定；專案在自己電腦就由自己電腦的 Runner 處理，在公司雲端就由該環境的 Runner 或 SSH 環境處理（[D-0010](0010-execution-environments.md)）。
- 編輯器的 `pactui acp` 連到設定的伺服器網址即可，不論是 `localhost` 還是公司主機。

### 現在就要預留的設計

- 資料模型最上層新增 **Org**（租戶）：Team 屬於 Org；`solo` 模式自動建立一個預設 Org，使用者感受不到。
- 儲存層介面：事件、投影、檔案皆可替換（SQLite／PostgreSQL、volume／S3）。
- 驗證層介面：本機帳號為內建提供者，OIDC／LDAP 為可插拔提供者。
- API 程序不保存工作階段狀態，WebSocket 訂閱可在多個實例間轉移（`hosted` 才需要實作）。
- Runner 與 `pactui acp` 對非 `localhost` 伺服器一律要求 TLS。

## 影響

- MVP 實作 `solo` 與 `team`（SQLite、本機帳號、TLS、多 Runner）；`hosted` 只預留介面。
- Q3 的假設由「個人與小團隊」放寬為「個人到公司規模」。
- 規劃書：[spec/01](../spec/01-system-overview.md#4-部署模式d-0011)、[spec/02](../spec/02-data-model.md)、[spec/07](../spec/07-nfr-security.md)。
