# 變更紀錄

## 2026-12-16

- 新增 [analysis/02](analysis/02-capability-layer-boundaries.md)、[analysis/03](analysis/03-module-platform-boundaries.md)：原在 MiuDog/prototyper 的 PactUI 轉向評估與平台驗證，照 chiayu 指示移入，並改寫成能力邊界分析（只列現有產品的功能與邊界，不下判定、不給建議）。
- [analysis/README](analysis/README.md) 加上兩份文件。

## 2026-12-07（十二）

- D-0012 新增「後續方向」：前端 design system catalog 與設計規範成熟後沉澱到 Kallopis 專案；目前不改實作。
- 05 後續版本加上同一條。

## 2026-12-07（十一）

chiayu 決定待審清單「全部照建議套用」，V7 的信譽延到 MVP 之後。

- 新增 D-0016 至 D-0024，對應 Q21–Q29（原 V1–V9）：
  - M7.5 自動化基礎。
  - 資料集。
  - vibe coder 為第一個驗證情境。
  - 對外動作必經人。
  - 外部 session token。
  - 工作區隔離。
  - 懸賞獎勵屬於模組。
  - harness 沙盒不開放網路。
  - 高風險自動化列入範圍外。
- 構想文件：
  - 01：新增對外一句話。
  - 02：新增 8 個名詞。
  - 04：新增 vibe coder、自動化使用者、領域研究者三類使用者；研究者改名 AI 研究者。
  - 05：後續版本與範圍外更新。
  - 06：核心層新增共享狀態原語、觸發器、資料集；harness 改為三層模組；新增 webhook。
  - 07：新增自動化類競品。
  - 08：新增擴充點與能力。
- spec：
  - 02：actor `external_session`；Run origin `trigger`／`external_session`；workspace `isolation`；預留 Trigger、Connector、Notification、Dataset、Budget 與 `effect` 宣告。
  - 03、04：外部 session token；`workspace.prepare` 每 Run worktree。
  - 05：新增 `ctx.tools.run`、`ctx.notify`，manifest `permissions.tools`、`notify`；不開放網路與對外動作不變式；懸賞 `reward`、`paths`、`blockedBy`。
  - 06：F-05 AC-6、F-21 AC-5～6、F-36 AC-13～14；新增 F-38～F-46（原建議編號 F-37～F-45，因 F-37 已用於模組管理而順延一號）。
  - 07：外部 session token、對外動作不變式、§6a 預算、隱私分級、保留政策、OAuth、高風險自動化。
  - 08：M4 加入 F-36、F-37、F-44、F-45 與 E2E-9；新增 M7.5 與 E2E-10；M8 加入 F-46。
- sdk：
  - 新增 automation.md（第 10 組，預留）。
  - auth、mcp：外部 session、`effect` 標註。
  - harness：`tools.run`、`notify`、不變式。
  - ui-design-guidelines：上架政策。
- 待審清單標示已全部套用。
- sdk/ui 第一方清單新增 `pactui.sessions`（多 session 總覽，F-44）。

## 2026-12-07（十）

- 新增 D-0015（Q30）：harness 由上下文、指揮流程、迴圈三層模組組合；模組與 UI 以契約綁定；Personal 模式由本人、Team 模式由 Project lead 設定模組；Project 預設不裝任何模組，只有核心底層能力。
- D-0014 的「每個 Project 預設安裝白板」作廢。
- spec、sdk 中「依 Q30 建議」的標示改為正式內容；spec/05 §6.3 與 F-36 AC-5 改為需另外安裝。
- 新增 F-37「Project 模組管理」。
- 02 概念與 03 scope 模型補上 harness 組合與模組；分析 01 標示已決定，並把不存在的 `builtin.passthrough` 改為 `builtin.focus`，以及「核心直通」。

## 2026-12-07（九）

- 新增 D-0014（Q20）：白板與懸賞都屬於 harness。白板是上下文層模組 `builtin.whiteboard`，懸賞是指揮流程層模組 `builtin.bounty`；核心只提供共享狀態原語。
- 新增待決問題 Q30（harness 與工作介面的綁定），並新增 `analysis/` 目錄與分析文件 01。
- 規格依 Q30 建議改寫並標示待確認：
  - spec/02：WhiteboardItem 改為核心的 Collection、Record、Action；租約 target 改為通用。
  - spec/04、sdk/mcp：白板與懸賞工具改為模組動作 `<moduleId>__<action>`；核心工具保留 `pactui_records_read`、`pactui_claim`、`pactui_release`。
  - spec/05、sdk/harness：manifest 新增 `layer`、`provides`、`requires`、`interfaces`、`actions`；新增 `onAction`、`onRecordsChange`、`onBuildContext`、`ctx.collections`、`ctx.records`、`ctx.leases`；新增 §6.3 `builtin.whiteboard`、§6.4 `builtin.bounty`。
  - spec/06：F-36 改為「共享狀態原語、白板與懸賞模組」，AC-1 至 AC-12。
  - sdk/collaboration、sdk/ui：共享集合與動作 API；UI manifest 新增 `requires`、`recordRenderers`，以及 `record:read`、`action:invoke` 能力。
- 02 概念新增「指揮流程」「共享集合」「動作」，並改寫白板與懸賞。
- 待審清單：V7 與 B 節改為模組設計項目，新增 D 節（Q30）。

## 2026-12-07（八）

- 命名：右 sidebar 改稱 **inspector**（02、08、spec/01、spec/06、sdk/ui）。
- 新增「共享上下文白板」與「懸賞」概念（chiayu 提出）：02 名詞、spec/02 WhiteboardItem、spec/04 與 sdk/mcp 新增 4 個 MCP tools、sdk/collaboration 白板 API、spec/06 F-36、sdk/ui 第一方 `pactui.whiteboard`；語意待 Q20 確認。

## 2026-12-07（七）

- 索引加入 `ui/`（介面草圖工作串新增的 wireframes.html、README.md、design-guidelines.md）。
- 統一介面擴充規格：`sdk/ui.md` 改採 `ui/design-guidelines.md` 的四區分工、斷點與語意 token，並定稿介面套件 manifest（`kind: ui|panel`、`rail`／`sidebar`／`stage`／`inspector`／`inspectorTabs`／`views`、`mobile.priority`、`capabilities`）與 theme manifest（沿用 `base`，加 `version`、`specVersion`）。
- `sdk/ui-design-guidelines.md` 改為上架技術檢查，視覺規範以 `ui/design-guidelines.md` 為唯一來源。

## 2026-12-07（六）

- 新增 D-0011 三種部署模式（同一映像＋三種設定檔，Runner 主動往外連，新增 Org 層）、D-0012 前端 React＋TS＋PWA、D-0013 Personal／Team 兩大產品模式。
- Q3、Q19 結案；Q7 建議改為分層同步（事件溯源＋CRDT＋租約）。
- 規劃書：新增 F-27～F-35（theme、UI 外掛、PWA、部署模式、產品模式、多人協作、租約、RBAC、跨 Team 視察）；權限矩陣改為 Org／Team／Project 三層；里程碑新增 M7 Team 模式、E2E-8。
- 新增 SDK reference `sdk/`：README（邊界總覽）、types、auth、scope、work、execution、memory、resources、events、collaboration、mcp、acp、harness、runner、ui、ui-design-guidelines、server-spi。
- 能力邊界新增 theme、UI 外掛（四區版面）、驗證提供者、儲存後端。

## 2026-12-07（五）

- 新增 D-0009：主機放一個 Host Runner（Q10、Q11）。
- 新增 D-0010：連接 SSH 遠端與可用運算資源，新增「執行環境」概念；新增待決問題 Q18（MVP 範圍）。
- 新增規劃書 `spec/` v0.1：01 系統總覽、02 資料模型與事件、03 API、04 協定契約、05 harness 規格、06 功能與驗收條件（F-01 至 F-26）、07 非功能需求與安全、08 里程碑與 E2E 驗收。
- 02、05、06、08 構想文件補上執行環境與 Host Runner。

## 2026-12-07（四）

- 新增 D-0004 到 D-0008（Q13–Q17）：編排策略屬於 harness、harness 涵蓋兩層 scope、Worker、MVP 支援 Ollama、能力邊界與 API。
- 新增 [08 能力邊界與 API](08-capabilities-api.md) 骨架。
- 02 新增 Worker 概念與相關名詞；03 新增「Harness 與 scope」；05 MVP 加入 API 規格、Worker、Ollama 與兩種 harness 形式；06 架構加入 Worker 與本地模型邊界；01 前作主張改為已整合。
- Q4 更新建議（兩種 harness 形式都進 MVP）；Q12 補充 n8n 授權注意事項。

## 2026-12-07（三）

- 填寫舊版專案文件：Orkist、Sculpt、Panergo（依 chiayu 說明）。
- 新增待決問題 Q13（工作流整合）、Q14（工作流與 Project 生命週期）、Q15（agent 長期責任）、Q16（本地模型）、Q17（擴充套件生態）；Q4、Q9 補充現況。
- 01 新增「從前作延續的主張」；07 新增「上下文控管」風險；prior-art README 新增綜合觀察。

## 2026-12-07（二）

- 新增 D-0002：部署形態為本機自架（Docker）（Q1）。
- 新增 D-0003：先保持開源（Q8）。
- 新增待決問題 Q10（編輯器如何接上容器）、Q11（agent 執行位置）、Q12（開源授權）。
- 新增 `prior-art/`：舊版 Orkist、Sculpt、Panergo 的空白文件，以及 AcpAgentClient、AionUi、open-tag 的分析與落差。
- 更新 05、06、07、README、references。

## 2026-12-07

- 建立文件目錄。內容由初稿〈PactUI 產品構想與範圍〉依主題拆分為 01–07、待決問題、決策紀錄與參考來源。
- 新增 D-0001：MVP 首要使用者為開發者＋PM（Q2）。
- Q9 補充現況：專案資料夾內沒有舊版程式碼或前版構想可核對。
- 新增 07 的「待補的可行性驗證」兩項（建議）。
