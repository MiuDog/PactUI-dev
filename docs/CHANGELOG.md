# 變更紀錄

## 2026-12-19（模組 UI 層實作）

- 依 chiayu 的「開始」，[spec/11](spec/11-module-ui-layer.md) 的兩個階段（宣告式視圖與 modal、iframe app 與 Host Bridge）都已實作；新增第六節記下實際格式、檔案端點、沙盒規則與這一版的限制。

## 2026-12-18（次要面板改為置中 Modal）

- 依 chiayu 的要求「建立中心彈出視窗，將所有原本右側的選單都移到中心」，[ui/design-guidelines.md](ui/design-guidelines.md) §2 新增一條：建立／編輯表單與設定類次要面板一律用置中 `Modal`，手機改為底部抽屜；inspector 維持原樣（chiayu 選定）。

## 2026-12-18（產品定位：輕量框架與模組）

- 新增 [concept/product-positioning.md](concept/product-positioning.md)：整理 chiayu 對產品定位的構想，包含出發點、定位（開發者自己決定管理多少內容）、價值、多模態溝通介面、模組是小型 harness 且規則只管自己、可擴充的能力、主要問題，以及兩個待釐清的問題（方法論會過時、如何對接專業工具），結論留給 chiayu。
- [README.md](README.md) 的「專案原型計畫發想」新增「產品定位：輕量框架」，「構想」表加一列；同步 [STATUS.md](STATUS.md) 與 [AGENTS.md](AGENTS.md)。

## 2026-12-17（模組接上工作空間就能讀取指定欄位）

- 依 chiayu 的補充「真相來源只有該工作空間內的資料狀態，當然不包含敏感資訊，只需要各確保模組介面接到工作空間就能自動讀取特定欄位取得資訊」，[D-0028](decisions/0028-workspace-source-of-truth.md) 加上第 4、5 條。
- [09](spec/09-next-version-plan.md) 新增第 6.5a 節：模組 manifest 用 `reads` 宣告要讀的欄位，安裝時核准，之後自動可讀且只拿到宣告的欄位；不可宣告的敏感欄位清單；模組安裝加 `grantedReads`；新增讀取端點、`host.data`、錯誤碼 `field_not_readable` 與驗收條件 V-16；讀取類能力改由 `reads` 取代。

## 2026-12-17（下版本計畫：W1 至 W13 定案）

- 依 chiayu 的回覆「workspace 類似 obsidian 的 vault、discord 的 server」新增 [D-0027](decisions/0027-workspace-top-scope.md)：工作空間是最上層範圍，取代 Team。
- 依 chiayu 的回覆「包含所有資料、上下文的真相來源」新增 [D-0028](decisions/0028-workspace-source-of-truth.md)；[09](spec/09-next-version-plan.md) 刪掉「資料來源」實體與模組的資料來源宣告，改為工作空間本身就是資料來源，新增上下文端點、整包匯出與匯入（WP11）與驗收條件 V-15。
- 依「其他採建議」新增 [D-0029](decisions/0029-m2-5-design-choices.md)（W3 至 W13）；chiayu 問「project 內還有工作空間？」，答案寫在 D-0029 與 09 的 W4。
- 09 第三節改為已決定的事；同步 [D-0025](decisions/0025-module-hot-plug.md) 的影響、[README.md](README.md)、[STATUS.md](STATUS.md)。

## 2026-12-17（下版本計畫：工作空間、模組與真實資料）

- 依 chiayu 的要求「規劃好模組要如何導入到工作空間中、要暴露的 api、並將產品改成真實資料模型（不要用 mock，而是可以 crud 的具體資料格式）」，新增 [09 下版本計畫（M2.5）](spec/09-next-version-plan.md)：現況（事實）、待決事項 W1 至 W13（選項、取捨、暫採、影響）、名詞、範圍模型、模組套件格式與生命週期、資料模型（實體、欄位、ID、關聯、CRUD、事件、儲存）、REST／WebSocket／MCP／Host Bridge／SDK、遷移（Team 改工作空間、瀏覽器資料匯入、移除 mock）、工作項目與排序、驗收條件 V-01 至 V-14 與 E2E-11、E2E-12。
- 新增 [D-0025](decisions/0025-module-hot-plug.md)，記錄 chiayu 的規範「工作空間具有資料來源，所有模組可以由開發者或 agent 開發並打包，在任何專案熱插拔，接上後便可以根據模組呈現資訊或使用規定好的方式進行互動」。
- 新增 [D-0026](decisions/0026-worker-core.md)，記錄 chiayu 以「目標看板」與「worker團隊」兩個模組為例得出的結論「如果要解藕這個能力，需要將 multi agent(worker) 做成核心能力」；範例寫在 09 第 6.8 節。
- [08 里程碑](spec/08-milestones.md) 加入 M2.5（建議）；同步 [README.md](README.md)（規劃書與決策紀錄）、[STATUS.md](STATUS.md)、[工作空間結構](sop/03-workspace-structure.md)。

## 2026-12-17（介面原型改以工作空間為最上層）

- 依 chiayu 的方向「應該將原本最大的 scope 改為『工作空間』，點擊介面左上角可以切換工作空間，工作空間中的所有環境各自獨立。接著使用者可以在 rail 加入工作介面，核心底層能力則是在工作空間設定控制（例如 llm api），當然工作介面皆可以使用核心能力的資訊並進行渲染」，`apps/web` 原型改成：rail 左上角切換與新增工作空間；rail 依工作空間的工作介面清單產生，可加入、移除、排序；設定頁新增「工作空間」一組（核心能力：LLM API、agent 來源、執行環境；工作介面）；「流程」頁改為工作介面之一，每個工作空間各有示範任務，並讀核心能力呈現。
- 新增 [工作空間結構](sop/03-workspace-structure.md)：結構、示範工作空間、換掉了什麼（原本最上層是 Team）與對不上的地方（伺服器沒有工作空間、範圍模型仍是 Org → Team → Project、agent 來源與 Runner 有兩份等）。
- 同步 [SOP 總覽](sop/00-overview.md)、[README.md](README.md)、[STATUS.md](STATUS.md)、[AGENTS.md](AGENTS.md)。

## 2026-12-17（統一使用 SOP 與介面原型）

- 依 chiayu 的要求「分析所有任務類型，設計一份統一 SOP 作為本工具使用方式，主要步驟為通用層級，子步驟根據任務類型拆分，再用 PactUI 目前的風格做成目標應用的 prototype」，新增 `sop/`：[總覽](sop/00-overview.md)、[任務類型分類](sop/01-task-types.md)（依「交出什麼、怎麼判斷完成」分七類，另有九份範例屬工作空間層）、[統一使用 SOP](sop/02-unified-sop.md)（八個主要步驟，每步的通用與各類型子步驟，附現況與依據）。
- `apps/web` 新增「流程」頁（`/sop`）當介面原型，沿用現有元件與四區版面，資料是示範用，不連伺服器。
- [README.md](README.md) 的文件架構加 05，新增「使用 SOP」章節；同步 [STATUS.md](STATUS.md) 與 [AGENTS.md](AGENTS.md)（sop/ 的格式）。

## 2026-12-17（使用情境應用範例）

- 依 chiayu 的要求「模擬真實使用情境去考量本工具的使用方式，窮舉所有類型的專案開發／接案，以及之前提到的各種場景，全部做成應用範例」，新增 `examples/`：[總覽](examples/00-overview.md) 與 46 份範例（自己的專案開發 17、接案 11、先前提過的場景 18）。每份寫情境、工作空間七個層怎麼搭、流程、對應的問題一到四、現況對照（M2 程式或排在哪個里程碑）與實質、潛在生產力。
- [README.md](README.md) 的文件架構加 04，新增「應用範例」章節；同步 [AGENTS.md](AGENTS.md)（examples/ 的格式）與 [STATUS.md](STATUS.md)（新列與三處規劃書和程式的不一致）。

## 2026-12-17（計畫發想：專案定位）

- [README.md](README.md) 的「專案原型計畫發想」新增「專案定位」：chiayu 定為實驗性專案，不以市場為導向，開發來適應自己的開發模式，通過驗證後才考慮公開。
- [concept/cost-benefit-and-feasibility.md](concept/cost-benefit-and-feasibility.md) 的看法一節補一句定位說明，事實部分沒有改動。

## 2026-12-17（文件架構：01、03 放進 concept/）

- 依 chiayu 的調整，把「現有問題分析與需求定義」的四題（問題、解法、覆蓋表、結論）從 [README.md](README.md) 搬到 [concept/problem-1-interaction.md](concept/problem-1-interaction.md) 至 [concept/problem-4-harness-protocol.md](concept/problem-4-harness-protocol.md)，README 只留一張表與簡短說明。
- 新增 [concept/cost-benefit-and-feasibility.md](concept/cost-benefit-and-feasibility.md)：工作空間與範本的現有覆蓋（11 個產品）、PactUI 現況、各層還要做什麼，以及 chiayu 要求的看法。
- README 的「文件架構」表改指向新位置，「構想」表加入五份新文件；同步 [STATUS.md](STATUS.md) 與 [AGENTS.md](AGENTS.md)。02 的去留另外處理。

## 2026-12-17（計畫發想：核心價值）

- [README.md](README.md) 的「專案原型計畫發想」新增「核心價值：工作空間」：chiayu 說明工作空間是沒有實際功能的基地層，可接上 AI 能力、互動介面與工作模式，並能打包成範本。

## 2026-12-17（現有問題分析：第四題）

- [README.md](README.md) 的「現有問題分析與需求定義」新增第四題「實驗 harness 缺少共通協定，只能依賴現成工具」，寫入 chiayu 的問題與解法（透過 API 設計自己的能力層），並列出 8 個現有產品的覆蓋表；結論留給 chiayu。

## 2026-12-17（現有問題分析：第三題）

- [README.md](README.md) 的「現有問題分析與需求定義」第三題寫入 chiayu 的問題與解法（自由建立與管理 agent、控制上下文），並列出 13 個現有產品的覆蓋表；結論留給 chiayu。

## 2026-12-17（現有問題分析：第二題）

- [README.md](README.md) 的「現有問題分析與需求定義」第二題寫入 chiayu 的問題：「工具量級」與「工作模式抽出」兩個子問題；解法還在想，先留空。列出 11 個現有產品的覆蓋表，結論留給 chiayu。

## 2026-12-17（現有問題分析：第一題）

- [README.md](README.md) 的「現有問題分析與需求定義」第一題寫入 chiayu 的問題與解法（自由介面 API，第一階段由開發者設計介面，第二階段由 agent 即時設計的「多模態介面」），並列出 9 個現有產品的覆蓋表，出處為 analysis/ 各產品文件的項目編號；結論留給 chiayu。

## 2026-12-17（計畫發想：生產力的定義）

- [README.md](README.md) 的「專案原型計畫發想」新增「什麼是『生產力』」：chiayu 把生產力分成實質生產力與潛在生產力，並要求證明產品能力覆蓋這兩點。

## 2026-12-17（整合 analysis/01–03、新增 Prototyper 報告）

- analysis/02、03 合併成根目錄的 [02 現成產品重疊性分析](02-product-overlap-analysis.md)（README「文件架構」表規劃的 02）：兩份的現有產品整理併成第二節，03 的出入整理併入 2.8；方向一、二、三分在第三至五節。03 原本的 Q1、Q2 改稱問題一、問題二，U1–U6 改稱 V1–V6，避免和 02 的編號撞名；P、Q、T 編號不變。
- analysis/01 併入 [D-0015](decisions/0015-harness-modules-and-contracts.md)：問題、觀察、考慮過的選項放進「背景」，分層組合、契約綁定、核心原語、跨介面一致放進新的「設計細節」。
- 刪除 analysis/01、02、03；產品報告、README.md、AGENTS.md、STATUS.md 的連結與「對應」說明改到新位置。下方舊紀錄裡指向這三份的連結保留原樣作為紀錄。
- 新增 [analysis/prototyper.md](analysis/prototyper.md)：Protochase 的 Prototyper（prototyper.co），和 MiuDog/prototyper 同名但不同產品；chiayu 確認對應的階段是 T7（prototyper 當旗艦模組），README「分析」新增「設計與原型」分類。

## 2026-12-17（讀者入口集中）

- 子目錄不再放 README.md，[README.md](README.md) 是唯一的讀者入口，各子目錄的文件清單寫在它的對應章節（構想、規劃書、SDK reference、介面、決策紀錄、分析、前作、審查紀錄）。上半部的專案簡介與文件架構是 chiayu 寫的，保留原文。
- 子目錄 README 的其他內容改放：spec/README → [spec/00-overview.md](spec/00-overview.md)（假設、用語、協定版本）；sdk/README → [sdk/00-overview.md](sdk/00-overview.md)；ui/README → [ui/wireframes.md](ui/wireframes.md)；prior-art/README 的綜合觀察 → [prior-art/summary.md](prior-art/summary.md)。
- decisions/、analysis/、prior-art/ 的 README 刪除：索引併入 README.md，決策範本、產品報告格式與寫法規則、前作範本移到 [AGENTS.md](AGENTS.md) 的「各子目錄的格式」。
- 取消上一筆的 guide/ 與 concept/README。全目錄連結改到新位置。

## 2026-12-17（逐產品調研報告）

- [analysis/](README.md#分析) 改成「一個產品一份報告」：照 [hermes-agent.md](analysis/hermes-agent.md) 的格式（只列事實、邊界、使用成本與來源，最後一欄留給 chiayu 評估），新增 34 份產品報告，涵蓋 02、03 與 07 提到的產品：Agor、Vibe Kanban、Cline、Claude Squad、Emdash、AionUi、open-tag、Zed、AcpAgentClient、Memorix、Mem0、Basic Memory、claude-mem、Letta、Mastra、Claude Code、Codex、Cursor、Agent Skills、goose、Continue、Kiro、OpenSpec、CodeRabbit Verify、Momentic、n8n、Make、Dify、Open WebUI、OwnPilot、Gobii、MCP Apps、A2UI、AG-UI。
- [analysis/README](README.md#分析) 改寫：兩種文件的分工、產品報告索引（依類別）、提到但沒單獨寫報告的名稱、產品報告格式。
- [02](analysis/02-capability-layer-boundaries.md)、[03](analysis/03-module-platform-boundaries.md) 第 4 版：產品名稱連到報告；各新增一節列出報告查到、和原文寫法不同的事實（例如 Memorix 已有編排與鎖、Claude Code 外掛已有 `dependencies`、Cursor 改名 Grok Build、Continue 已停止、Letta 共享記憶區塊標為 legacy），原文保留。
- prior-art/references/ 的 AionUi、open-tag、AcpAgentClient 三份報告併入 analysis/ 後刪除；[prior-art/README](README.md#前作) 與 [panergo](prior-art/legacy/panergo.md) 的連結改到 analysis/。
- [concept/07](concept/07-feasibility.md)：產品比較表連到 analysis/ 的報告；ACP 風險補上 AcpAgentClient 因實作碎片化封存的事實；待補驗證加一項跨 agent 的 ACP 實測（建議）。
- [concept/references](concept/references.md)：n8n 授權連結失效，改連 repo 內 LICENSE.md；加上指向 analysis/ 產品報告來源的說明。

## 2026-12-17（目錄整理）

- 給讀者看的頂層文件搬進子目錄：01 至 08 與參考來源移到 [concept/](README.md#構想)（新增該目錄的 README），待決問題移到 [decisions/open-questions.md](decisions/open-questions.md)。讀者入口 README 移到 [guide/](README.md)，repo 根目錄 README 的連結同步更新。docs/ 根目錄只留 AGENTS、CLAUDE、STATUS、CHANGELOG。
- 讀者文件開頭的狀態、版本、最後更新日期移到 [STATUS.md](STATUS.md)（concept 01 至 07、參考來源、待決問題、spec、sdk、ui 的 README 與設計規範）。
- [AGENTS.md](AGENTS.md) 的文件分工改寫成目錄分工；STATUS.md 新增「已知問題」。
- 全目錄的相對連結已改到新路徑；analysis/ 與 prior-art/ 待另一個工作串收工後再改。

## 2026-12-17（README 讀者導向）

- [README](README.md) 改為只給讀者的導覽：依閱讀目的排的入口、分組的文件地圖、閱讀標記；移除「目前狀態」、狀態欄與維護規則。
- 新增 [STATUS.md](STATUS.md)：原「目前狀態」與各文件狀態移到這裡，給維護者看。
- 新增 [AGENTS.md](AGENTS.md)（與指向它的 `CLAUDE.md`）：撰寫習慣、文件分工與維護流程；原 README 的維護規則移到這裡。

## 2026-12-16

- 新增 [analysis/02](analysis/02-capability-layer-boundaries.md)、[analysis/03](analysis/03-module-platform-boundaries.md)：原在 MiuDog/prototyper 的 PactUI 轉向評估與平台驗證，照 chiayu 指示移入，並改寫成能力邊界分析（只列現有產品的功能與邊界，不下判定、不給建議）。
- [analysis/README](README.md#分析) 加上兩份文件。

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
- 新增 [08 能力邊界與 API](concept/08-capabilities-api.md) 骨架。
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
