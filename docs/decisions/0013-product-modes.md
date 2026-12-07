# D-0013 Personal 與 Team 兩大產品模式

- 狀態：已採用（需求由 chiayu 提出；機制為建議，依此展開）
- 日期：2026-12-07
- 相關：Q3（Team 的意義）、Q7（衝突策略）、[D-0011](0011-deployment-profiles.md)（部署模式）

## 需求

- 產品提供 **Personal** 與 **Team** 兩大模式（與「多 agent 協作」無關）。
- Team 模式給大型團體使用：可建立**多人 × 多 AI Worker** 的團隊。
- Team 模式需要更嚴格的**多人即時協作同步機制**與**權限機制**。
- 公司管理者可以**高權限角色加入各部門的 Team** 進行視察與管理。

## 命名釐清

| 名詞 | 意思 | 不是 |
|------|------|------|
| **Personal 模式／Team 模式** | 產品模式（Org 的版本設定 `edition`） | 不是部署模式（solo／team／hosted），也不是 harness |
| **Org** | 公司或個人的最上層容器 | |
| **Team**（scope） | Org 底下的一個團隊（例如一個部門）：人類成員 × Worker 的集合，同時是資產庫 | 不是「多 agent 協作」 |
| **多角色協作 harness** | `builtin.trio` 這類讓多個 agent 角色分工的 harness | 一律不稱為「agent team」 |

兩種模式用的是**同一套 Org → Team → Project 結構**，差別只在規模、協作機制與權限的嚴格程度。這也回答了 Q3：Team 是「人 × Worker 的團隊＋資產庫」。

## 兩種模式的差異

| 面向 | Personal | Team |
|------|----------|------|
| Org | 一個人的 Org（自動建立） | 公司 Org |
| Team | 一個預設 Team（介面上不強調） | 多個 Team（部門、專案組），可巢狀分組（P2） |
| 人類成員 | 1 人 | 多人，每個 Team 數十人以上 |
| Worker | 個人的 Worker | Team 的 Worker，可設定誰能指揮哪個 Worker |
| 即時協作 | 基本即時同步（同一人多裝置） | 在線狀態、編輯中提示、Task／Run 租約、富文字共同編輯、衝突處理介面 |
| 權限 | 擁有者擁有全部權限 | 角色制（RBAC）：Org、Team、Project 三層角色＋自訂角色（P2）＋Worker 權限 |
| 管理 | 無 | Org 管理者可以「視察」或「管理」身分加入任一 Team；完整稽核 |
| 預設部署 | `solo` | `team`、`hosted` |

部署模式與產品模式大致對應但互相獨立：例如 `hosted` 可以同時服務多個 Personal Org 與 Team Org。

## 即時協作同步機制（建議）

在 A-2（事件溯源）的基礎上分層處理，而不是改用單一機制：

| 資料 | 機制 | 理由 |
|------|------|------|
| 結構化狀態（Task 狀態、指派、Worker、Decision…） | 事件溯源＋樂觀並發（`ifVersion`）；衝突時由介面顯示差異讓使用者選擇 | 需要稽核與重播；欄位級衝突少 |
| 長文字（Project 目標、Task 描述、記憶內文、文件） | **CRDT（Yjs）** 即時共同編輯；停止編輯 5 秒或離開時把結果寫成一個 `*.updated` 事件 | 多人同時打字無法用樂觀鎖處理 |
| 執行中的工作（Run、Worker 正在處理的 Task） | **租約（lease）**：同一時間只有一個人能對某個 Run 下 prompt、只有一個 Worker 能處理某個 Task；其他人看到「誰正在處理」並可請求接手 | 避免兩人同時指揮同一個 agent |
| 在線狀態 | 暫態（不寫事件）：誰在線、誰在看哪個 Task／Run、游標位置 | 高頻、無需持久 |

## 權限機制（建議）

### 角色

| 層級 | 角色 | 能力摘要 |
|------|------|----------|
| Org | `owner` | 全部，包括帳務與刪除 Org |
| Org | `admin` | 管理成員、驗證、Runner、外掛、theme；**可加入任一 Team** |
| Org | `auditor` | 可以**視察**身分唯讀加入任一 Team；可讀稽核紀錄 |
| Org | `member` | 只能存取被加入的 Team |
| Team | `owner` | 管理 Team 成員、Worker、資產、審核沉澱 |
| Team | `maintainer` | 管理 Project、Worker、harness、agent 來源；不能管理成員 |
| Team | `member` | 在 Project 中工作：Task、訊息、指揮被允許的 Worker、回答 Decision |
| Team | `viewer` | 唯讀 |
| Project | `lead`／`contributor`／`viewer` | 選用：在 Team 角色之上針對單一 Project 收緊或放寬 |

### Worker 權限（Team 模式）

- 每個 Worker 有「可指揮者」清單（角色或個人）：誰能 @它、指派任務給它、替換它的 binding。
- Worker 自身的權限上限 = 指揮者的權限 ∩ Worker 設定的權限（例如可寫哪些 Project、可用哪些工具）。Worker 不會因為被高權限者指揮而取得超出自身設定的權限。

### 跨部門視察與管理

- Org `admin`／`auditor` 加入某個 Team 時，選擇**視察**（唯讀）或**管理**（等同 Team `owner`）身分。
- 加入是**明確的動作**：寫入 `team.supervisor_joined` 事件，Team 成員清單顯示「管理者／視察者」標記，並通知 Team owner。
- 管理身分的每個寫入動作都在稽核紀錄中標示「以 Org 管理者身分」。
- 可設定加入時效（例如 24 小時後自動退出）。

## 影響

- Q3 結案：Team = 人 × Worker 的團隊＋資產庫。
- Q7 更新：結構化狀態用事件溯源、長文字用 CRDT、執行中工作用租約（見上）。
- 規劃書：[spec/02](../spec/02-data-model.md)、[spec/03](../spec/03-api.md)、[spec/06 F-31～F-34](../spec/06-features.md)、[spec/07](../spec/07-nfr-security.md)。
- SDK：[auth.md](../sdk/auth.md)、[scope.md](../sdk/scope.md)、新增 [collaboration.md](../sdk/collaboration.md)。
