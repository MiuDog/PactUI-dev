# 07 非功能需求、安全與權限

## 1. 非功能需求

| 類別 | 需求 | 驗證方式 |
|------|------|----------|
| 效能 | API 讀取 p95 < 100 ms、寫入 p95 < 150 ms（本機、單一 Project 10 萬事件） | 負載測試 |
| 效能 | WebSocket 事件延遲 p95 < 500 ms（本機） | F-02.AC-1 |
| 效能 | 記憶全文搜尋 p95 < 300 ms（1 萬條） | F-12.AC-6 |
| 規模 | Personal：1 人、≤ 20 個 Project、同時 ≤ 4 個 Run。Team（`team` 部署、PostgreSQL）：≤ 500 位使用者、≤ 50 個 Team、每個 Project 同時在線 ≤ 50 人、全 Org 同時 ≤ 100 個 Run | 負載測試 |
| 資源 | 容器閒置記憶體 < 512 MB；Host Runner 閒置 < 100 MB | 量測 |
| 可靠性 | 容器意外重啟不遺失已確認的事件（SQLite WAL＋同步寫入） | 故障注入測試 |
| 可靠性 | 進行中的 Run 在容器重啟後標記為 `failed`（`stopReason: server_restart`），不留下懸空狀態 | 故障注入測試 |
| 可觀測性 | 結構化 JSON 日誌；每個請求帶 `requestId`；`/healthz`、`/readyz`；Prometheus 指標（請求數、延遲、Run 數、事件寫入量） | 檢查端點 |
| 相容性 | Host Runner 支援 Windows 10+、macOS 13+、主流 Linux（x64、arm64） | CI 矩陣＋人工 |
| 相容性 | 容器版本與 `pactui` 主機程式版本不相容時，連線被拒並顯示需要升級的那一方 | 整合測試 |
| 可維護性 | 公開 API 與 MCP tools 以 OpenAPI／JSON Schema 描述，由同一份來源產生文件與型別 | CI 檢查 |
| 在地化 | 介面繁體中文；文字資源集中管理 | 人工 |

## 2. 權限矩陣

角色分三層（[D-0013](../decisions/0013-product-modes.md)）：Org（owner／admin／auditor／member）、Team（owner／maintainer／member／viewer）、Project（選用：lead／contributor／viewer）。Personal 模式只有一個人，擁有全部權限。

### 2.1 Org 層

| 動作 | Org owner | Org admin | Org auditor | Org member |
|------|:--:|:--:|:--:|:--:|
| 刪除 Org、變更 edition | ✓ | — | — | — |
| 管理 Org 成員、驗證提供者 | ✓ | ✓ | — | — |
| 建立 Team | ✓ | ✓ | — | 依 Org 設定 |
| 配對／撤銷 Runner、管理執行環境 | ✓ | ✓ | — | — |
| 核准 UI 外掛、設定 Org 預設 theme | ✓ | ✓ | — | — |
| 以「管理」身分加入任一 Team | ✓ | ✓ | — | — |
| 以「視察」身分加入任一 Team | ✓ | ✓ | ✓ | — |
| 讀取 Org 稽核紀錄 | ✓ | ✓ | ✓ | — |

### 2.2 Team 層

| 動作 | Team owner | maintainer | member | viewer | Run token | Runner token |
|------|:--:|:--:|:--:|:--:|:--:|:--:|
| 管理 Team 成員 | ✓ | — | — | — | — | — |
| 建立／封存 Project、設定 Project 角色 | ✓ | ✓ | — | — | — | — |
| 讀取 Project 資料 | ✓ | ✓ | ✓ | ✓ | 僅所屬 Project | — |
| 建立／修改 Task、訊息 | ✓ | ✓ | ✓ | — | 僅所屬 Project | — |
| 回答 Decision | ✓ | ✓ | ✓ | — | — | — |
| 建立／修改 Worker、設定可指揮者 | ✓ | ✓ | — | — | — | — |
| 指揮 Worker（@、指派） | 依 Worker 可指揮者清單 | 同左 | 同左 | — | 經 `pactui_handoff` | — |
| 啟動／取消 Run | ✓ | ✓ | ✓ | — | — | — |
| 寫入 Project 記憶 | ✓ | ✓ | ✓ | — | ✓（`proposed`） | — |
| 直接寫入 Team 記憶、審核沉澱 | ✓ | — | — | — | — | — |
| 提出沉澱 | ✓ | ✓ | ✓ | — | 經 harness（需宣告權限） | — |
| 上傳 harness、管理 agent 來源 | ✓ | ✓ | — | — | — | — |
| 修改 toolPolicy、憑證映射 | ✓ | ✓ | — | — | — | — |
| 讀取事件日誌、匯出 | ✓ | ✓ | ✓（讀） | ✓（讀） | — | — |
| 連上 Runner 通道 | — | — | — | — | — | ✓ |

### 2.3 規則

- 有效權限 = Org 角色帶來的權限 ∪ Team 角色 ∩（若有設定）Project 角色。
- 以 `supervisor` 身分加入：`observe` 等同 viewer，`manage` 等同 Team owner；所有寫入標示 `actor.via = "supervisor"`。
- Worker 的有效權限 = 指揮者的有效權限 ∩ Worker `permissions`。
- 跨 Org、跨 Team、跨 Project 的存取一律回 `404`（不洩漏存在與否）；看得到但無權操作回 `403`。
- Run token 對所屬 Team 共享層只有讀取權。

## 3. 驗證與 token

| Token | 取得方式 | 有效期 | 範圍 |
|-------|----------|--------|------|
| Session token | Web UI 登入 | 7 天（滑動） | 使用者全部權限 |
| 個人存取 token | `POST /tokens` | 使用者設定，上限 1 年 | 可縮小範圍（例如只讀、只限某 Project） |
| Run token | Run 建立時自動產生 | Run 結束即失效 | 單一 Project（Team 共享層唯讀） |
| Runner token | 配對碼換取 | 直到撤銷 | 只能連 Runner 通道 |
| 外部 session token | 個人 token 換發（[D-0020](../decisions/0020-external-sessions.md)） | 使用者設定，上限 30 天；可撤銷 | 單一 Project；actor `external_session` |

- 密碼以 Argon2id 雜湊；token 只存雜湊。
- MVP 內建本機帳密；OIDC 為 P1（`team` 模式接公司 SSO），LDAP 為 P2。驗證提供者為可插拔介面（D-0011）。
- Org admin 可管理 Org 成員、驗證提供者、外掛允許清單；Team 權限依第 2 節。

## 4. 憑證與祕密

- 祕密（API key、agent 環境變數中的金鑰）存於容器內的祕密庫，以 Team 主金鑰加密（AES-256-GCM）；主金鑰來自環境變數或 Docker secret，不寫入資料庫。
- 資料模型中只存 `secretRef`；API 回傳一律遮蔽。
- 每個 Project 有獨立的 `credentialMap`，Run 只能取得所屬 Project 映射到的祕密（A-5）。
- SSH 金鑰、agent CLI 的登入狀態留在 Runner 所在機器，PactUI 不接觸（D-0010）。
- 事件與記憶寫入前掃描憑證樣式字串，命中時遮蔽並產生警告事件。

## 5. 網路暴露

- `solo` 預設只綁定 `127.0.0.1:7300`；`team` 綁定內網位址且必須啟用 TLS（D-0011）。
- 對外開放（例如給遠端 Runner 或其他裝置）需明確設定，且必須經 TLS（自帶憑證或由通道提供）；開啟時 Web UI 顯示警示。
- CORS 只允許設定的來源；WebSocket 檢查 `Origin`。

## 6. Harness 與 agent 的安全邊界

- Harness 程式在沙盒中執行，只能使用 Harness API（F-14.AC-5）。
- 第三方 harness 可看到 Run 中的全部對話；上傳時 Web UI 顯示其宣告的權限，需 owner 或 member 確認。
- harness 沙盒不開放網路，對外一律經 `ctx.tools.run`（[D-0023](../decisions/0023-harness-no-network.md)）。
- **對外動作必經人**（[D-0019](../decisions/0019-external-effects.md)）：`effect: external` 的工具、連接器動作與模組動作預設 `ask_human`；只有 Project lead 以上可以設定例外，harness 無法覆寫。這是不變式，所有 harness 與模組都必須通過同一組測試。
- 外部 agent 是黑盒：所有檔案與終端機操作都經 Runner，受 `allowedRoots`、`toolPolicy` 與 Decision 控制；但 agent 自身內建、不經 ACP 的工具（例如直接網路存取）不在 PactUI 控制範圍內，文件需明示。

## 6a. 預算、隱私分級與保留政策（M7.5 起；MVP 預留欄位）

- **預算與配額**：Org、Team、Project、Worker、Trigger 可設 token 與金額上限（日、月）。用量達 80% 時通知；達 100% 時暫停新 Run，並建立 Decision（F-42）。
- **隱私分級**：Project、連接器、資料集可標記 `sensitivity: normal | confidential`。`confidential` 的內容只能送往標記為 `local` 的 agent 來源；違反時拒絕啟動 Run，並寫入 `access.denied`。
- **保留政策**：每種事件類別與資料集可設保留期限。到期時以「墓碑事件加投影清除」處理，不破壞事件日誌的連續性。
- **OAuth token**：連接器的 access token 和 refresh token 存在祕密庫（同 §4）。伺服器在到期前自動更新；更新失敗時連接器轉為 `needs_reauth` 並通知擁有者。授權範圍在連接時顯示給人核准。
- **高風險自動化**（[D-0024](../decisions/0024-high-risk-out-of-scope.md)）：PactUI 與官方擴充不主動執行自動交易下單、醫療診斷、法律意見的最終判斷、繞過網站存取限制的爬取，只提供提醒、分析與草稿。

## 7. 稽核

- 事件日誌即稽核紀錄：每個變更都有 actor、時間與因果鏈。
- 權限被拒（`access.denied`）、token 撤銷、Runner 配對與撤銷、祕密存取、supervisor 加入與退出皆產生事件。
- Team 模式提供稽核頁（F-35），可篩選與匯出。
