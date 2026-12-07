# 待審清單：需求模擬的建議（2026-12-07）

> **2026-12-07 已全部套用**：chiayu 選擇「全部照建議套用」。V1–V9 正式編號為 Q21–Q29，決策紀錄見 D-0016 至 D-0024；B、C 節已改進文件。本清單保留作為紀錄。
>
> 來源：[validation/09-recommendations.md](../validation/09-recommendations.md)。以下項目**尚未套用**到構想文件與規劃書。請 chiayu 逐項標記「採納／修改／不採納」，確認後再依 [維護規則](../README.md#維護規則) 修訂文件。
> 「維護者意見」是構想文件維護者的看法，只供參考。

## A. 新待決問題（確認後正式編號為 Q21–Q29）

| 暫編 | 正式編號 | 問題 | 建議 | 維護者意見 | 你的決定 |
|------|---------|------|------|-----------|---------|
| V1 | Q21 | 系統發起的工作（排程、webhook、監看）何時進入範圍？ | 新增 M7.5「自動化基礎」（觸發器、確定性步驟、通知路由）；MVP 先預留接口 | 同意。但這一步會讓 PactUI 往自動化平台延伸，和 D-0004「n8n 能力之後再說」有關，值得你親自確認方向 | ☑ 採納 |
| V2 | Q22 | 資料集（Dataset）是否列為核心實體？ | 是，MVP 後實作；資料列不進事件日誌 | 同意 | ☑ 採納 |
| V3 | Q23 | 首要驗證情境改為 vibe coder？ | D-0001 不變；vibe coder 為第一個驗證情境，F-36 提前到 M4 | 同意。白板成本低、你本人可以馬上試用 | ☑ 採納 |
| V4 | Q24 | 「對外動作必經人」是否為 harness 不可覆寫的不變式？ | 是；工具宣告 `effect: external`，預設 `ask_human` | 強烈同意，與現有 Decision 機制一致 | ☑ 採納 |
| V5 | Q25 | 使用者自己開的 CLI session 如何接入？ | 個人 token 換發 session 範圍 MCP token；保證可讀寫白板與記憶 | 同意 | ☑ 採納 |
| V6 | Q26 | 同一 Project 多 session 的工作區隔離預設？ | workspace 新增 `isolation: project｜run`；vibe coder 範本預設 `run` | 同意 | ☑ 採納 |
| V7 | Q27 | 懸賞的「獎勵」語意（Q20 補充） | `priority`＋選用 `budget`＋選用 `capability`；完成率累積為信譽 | 依 [D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)，懸賞屬於 harness，這題改為 `builtin.bounty` 模組的設定，不進核心。前三項同意；「信譽」建議 MVP 後再做 | ☑ 採納（信譽延後） |
| V8 | Q28 | harness 沙盒是否開放網路？ | 不開放，一律經 `ctx.tools.run` | 同意，與現行規格一致 | ☑ 採納 |
| V9 | Q29 | 範圍外補上高風險自動化（自動下單、醫療診斷、法律最終判斷、繞過存取限制的爬取）？ | 是；只提供提醒、分析與草稿 | 同意 | ☑ 採納 |

## B. Q20 的回饋（白板與懸賞）

> 2026-12-07 更新：依 [D-0014](../decisions/0014-whiteboard-and-bounty-are-harness.md)，白板與懸賞都改為 harness 模組（`builtin.whiteboard`、`builtin.bounty`）。下列項目已改寫成這兩個模組的設計，先寫進 [spec/05 §6.3–6.4](../spec/05-harness-spec.md) 和 [F-36](../spec/06-features.md)，標示為建議。勾選代表你同意保留。

- ☑ `builtin.whiteboard`：經 PactUI 啟動的 session，每回合 prompt 自動帶入白板增量（`onBuildContext`）
- ☑ `builtin.bounty`：閒置 session 自動認領懸賞
- ☑ `builtin.bounty`：驗收條件可帶 `command`，通過即自動接受
- ☑ `builtin.whiteboard`：過期或被取代的項目不注入
- ☑ 外部 session 以 session token 讀寫白板（經模組動作；依 V5）
- ☑ 欄位：白板項目有 `expiresAt`、`supersedes`、`topic`；懸賞有 `reward`、`blockedBy`、`paths`。這些都是模組 schema，不是核心欄位

## C. 既有文件修改（採納 A、B 後連動）

| 文件 | 修改 | 依賴 |
|------|------|------|
| 01 vision | 補一句對外說明：「人與多個 agent 長期共用的工作記憶與分工機制」 | — |
| 02 concepts | 新增名詞：觸發器、監看狀態、確定性步驟、連接器、通知路由、資料集、外部 session、對外動作 | V1、V2、V4、V5 |
| 04 personas | 新增自動化使用者、領域研究者、vibe coder；「研究者」改名「AI 研究者」 | — |
| 05 scope | 後續版本加入觸發器、確定性步驟、通知、連接器、資料集、瀏覽器執行環境；範圍外加 V9 | V1、V2、V9 |
| 06 architecture、08 capabilities | 新增觸發器與排程、資料集、入站／出站 webhook；擴充點加觸發來源、連接器、通知通道、工具 | V1、V2 |
| 07 feasibility | 競品加入自動化類（n8n、自架 agent 平台） | — |
| spec/02、spec/05、spec/07 | Run `origin: trigger`；預留 Trigger、Connector、Dataset、Notification；`ctx.tools.run`、`ctx.notify`（`ctx.records.since` 已隨 D-0014 寫入）；`effect` 宣告；預算、隱私分級、保留政策、OAuth token 規則 | V1、V2、V4、V8 |
| spec/06 | 新功能 F-37～F-45（觸發器、確定性步驟、通知、連接器與 OAuth、預算配額、對外動作政策、多 session 總覽、每 Run worktree、資料集） | V1、V2、V4、V6 |
| spec/08 | F-36 提前到 M4；新增 M7.5；新增 E2E-9（12 session 白板協作）、E2E-10（排程信件分診） | V1、V3 |
| sdk/mcp、sdk/auth | session 範圍 MCP token；`pactui_records_read` 支援 `sinceSeq`（已寫入） | V5 |
| ui/ | 多 session 網格與注意力佇列、觸發器管理、通知設定畫面 | V1、V3（介面草圖工作串負責） |

## D. 新的待決問題（不是驗證建議）

- ~~Q30：harness 與工作介面如何綁定~~：已決定，見 [D-0015](../decisions/0015-harness-modules-and-contracts.md)。

## 回覆方式

最簡單的回法是直接在對話中寫，例如：「全部採納，V7 信譽延後」或「V1 先不要」。
