/*
 * 統一使用 SOP 的內容，逐字取自 docs/sop/02-unified-sop.md（八個主要步驟、通用子步驟、各類型子步驟與現況）。
 * 這是 prototype 的示範內容：文件改了，這裡要一起改。內容只有繁體中文，介面文字才走 i18n。
 */
import type { SopStep } from "./sopModel";

export const SOP_STEPS: SopStep[] = [
  {
    n: 1,
    name: "準備工作空間",
    purpose: "決定在哪做、用哪些 agent、套哪種工作模式",
    lead: "人",
    gates: "（流程之外）",
    generic: [
      { text: "開 Project，綁本機 repo 路徑；agent 讀寫範圍限在這個路徑內", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-05 AC-1、F-22 AC-4" },
      { text: "選 agent 來源（Claude Agent、Codex CLI），祕密值遮蔽", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-18 AC-3、AC-4" },
      { text: "選工作模式：單 agent 專注 builtin.focus", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-15" },
      { text: "選工作模式：三角色 builtin.trio", mark: { kind: "planned", milestone: "M5", text: "規劃於 M5" }, basis: "F-16" },
      { text: "在 Project 裝流程模組（白板、懸賞、自訂關卡）", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-37、D-0015" },
      { text: "建 Worker（職責、個人記憶），從 Team 的 Worker 範本建立", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-10、F-12" },
      { text: "從 Team 範本開 Project 並鎖定版本", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-06" },
      { text: "不同 Project 的資料互不可見", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-05 AC-4、F-21 AC-4" },
      { text: "每個 Project 用自己的憑證", mark: { kind: "none", text: "規劃書未排入" }, basis: "agent 來源屬於 Team（packages/protocol/src/agents.ts 的 teamId）" },
      { text: "把介面、工作模式、Worker 編組整個打包成一個範本", mark: { kind: "none", text: "規劃書未排入" }, basis: "工作空間範本格式不在里程碑內" },
    ],
    byType: {
      A: [
        { text: "本機 Host Runner 跑建置、燒錄等指令", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-22" },
      ],
      B: [
        { text: "接手他人 repo 時，先讀對方給 agent 的說明檔，寫成 Project 記憶", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12（範例 15）" },
        { text: "經 SSH 讀舊伺服器的程式與日誌", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-26" },
      ],
      C: [
        { text: "綁遠端 GPU 主機當執行環境", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-26、E2E-6" },
        { text: "含個資或機密的資料只給本機 agent 來源讀", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5 至 M8" }, basis: "F-41 AC-4、F-46 AC-3" },
      ],
      D: [
        { text: "從已結案 Project 匯出事件，匯入成實驗用 Project", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-24 AC-1" },
      ],
      E: [
        { text: "工作區限定在案子資料夾", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-05 AC-1" },
      ],
      F: [
        { text: "建長期的家教 Worker，記住已掌握的觀念", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-10、F-12" },
      ],
      G: [
        { text: "設排程或監看觸發器、接信箱等連接器", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-38、F-41、D-0016" },
      ],
    },
  },
  {
    n: 2,
    name: "定目標與驗收條件",
    purpose: "在動手前把「怎樣算完成」寫下來並固定",
    lead: "人",
    gates: "前置價值驗證、G0、G1、G2",
    generic: [
      { text: "建父任務，用標籤標出任務類型（例如 type:A）", mark: { kind: "has", text: "已有（M2 程式），標籤寫法是使用慣例" }, basis: "F-07；packages/protocol/src/entities.ts 的 labels" },
      { text: "人逐條寫驗收條件", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07" },
      { text: "每條條件標出層級：確定性、性質與統計、判斷型、人工", mark: { kind: "none", text: "規劃書未排入；目前可在條件文字開頭寫層級（使用慣例）" }, basis: "資料模型的條件只有 {id, text, met}" },
      { text: "agent 經 MCP 改不到條件文字", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "apps/server/src/mcp/tools.ts 的 pactui_update_task 只收 criterionMet" },
      { text: "條件凍結後，實作 agent 也不能自己標記達成", mark: { kind: "none", text: "規劃書未排入" }, basis: "F-07、F-21 都沒有這項限制" },
      { text: "條件綁一條檢查指令，通過時自動判定", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4，只限懸賞" }, basis: "F-36 AC-11" },
    ],
    byType: {
      A: [
        { text: "條件以確定性為主：建置、型別、測試；介面另寫尺寸、淺深色、離線等畫面條件", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 02）" },
      ],
      B: [
        { text: "修錯：先寫一條「修正前會失敗」的測試當條件", mark: { kind: "has", text: "已有（M2 程式），寫法是使用慣例" }, basis: "F-07（範例 22）" },
        { text: "重構與遷移：先補特徵測試，留下舊行為當基準", mark: { kind: "has", text: "已有（M2 程式），寫法是使用慣例" }, basis: "F-07（範例 14）" },
        { text: "特徵測試檔本身凍結，實作 agent 不能修改", mark: { kind: "none", text: "規劃書未排入" }, basis: "無對應 F 編號" },
      ],
      C: [
        { text: "條件寫成門檻與固定評測集，加資料規則", mark: { kind: "has", text: "已有（M2 程式），條件只能是文字" }, basis: "F-07（範例 08、24）" },
        { text: "評測集以資料集保存並凍結", mark: { kind: "planned", milestone: "M8", text: "規劃於 M8；凍結規劃書未排入" }, basis: "F-46" },
      ],
      D: [
        { text: "寫假設、判準與停止條件；否定的結論也算完成", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 09）" },
      ],
      E: [
        { text: "條件是「每個未決點都有人做的決定、每條需求能追到出處」", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 28、40）" },
        { text: "可選：前置價值驗證，先確認值不值得做", mark: { kind: "practice", text: "使用慣例" }, basis: "穩定開發流程的前置階段（範例 29）" },
      ],
      F: [
        { text: "條件是學會的證據：課程自動測試、自我測驗", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 17）" },
      ],
      G: [
        { text: "條件是「這一批處理完」的定義：每件都有分類，對外回覆都經核准", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 35）" },
      ],
    },
  },
  {
    n: 3,
    name: "拆分與指派",
    purpose: "把目標拆成可獨立完成的單位，交給人或 agent",
    lead: "人與 agent",
    gates: "G0 的任務卡",
    generic: [
      { text: "拆子任務，父任務看得到完成數", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07 AC-3" },
      { text: "指派給人或 agent", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07 AC-1；Assignee 型別為 user 或 worker" },
      { text: "子任務之間以 blockedBy 表示先後", mark: { kind: "partial", text: "部分已有（M2 程式）" }, basis: "欄位型別已有；建立任務時固定為空陣列（見 STATUS）" },
      { text: "每個 Run 各自一個 worktree，宣告允許改動的路徑", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-45" },
      { text: "由 pm 角色自動拆任務", mark: { kind: "planned", milestone: "M5", text: "規劃於 M5" }, basis: "F-16 AC-1" },
    ],
    byType: {
      A: [
        { text: "先定合約（例如 API 規格）一張子任務，前後端各一張接在後面", mark: { kind: "has", text: "已有（M2 程式），先後關係靠 blockedBy 部分已有" }, basis: "F-07（範例 06）" },
        { text: "多個 session 同時做小改動，用白板共享約定、用懸賞認領", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-36（範例 33）" },
      ],
      B: [
        { text: "修錯拆成兩段：重現一張、修正一張，可用不同 agent 來源", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-18 AC-3、F-11（範例 22）" },
        { text: "遷移拆成可各自回滾的小步", mark: { kind: "has", text: "已有（M2 程式），拆法是使用慣例" }, basis: "F-07（範例 14）" },
      ],
      C: [
        { text: "準備資料版本與評測集獨立一張子任務", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 08、24）" },
        { text: "「跑訓練」接在「改程式」後面", mark: { kind: "partial", text: "部分已有（M2 程式）" }, basis: "blockedBy（範例 38）" },
      ],
      D: [
        { text: "每個實驗一張子任務，記假設、參數、亂數種子、資料與程式版本", mark: { kind: "has", text: "已有（M2 程式），記法是使用慣例" }, basis: "F-07（範例 09）" },
      ],
      E: [
        { text: "每個未決點開一個 input 或 choice Decision", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 28、40）" },
      ],
      F: [
        { text: "學習卡與作業卡分開，作業卡接在學習卡後面", mark: { kind: "partial", text: "部分已有（M2 程式）" }, basis: "blockedBy（範例 17）" },
      ],
      G: [
        { text: "由觸發器建立 Run，先用確定性步驟分類再開 agent session", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-38、F-39（範例 35）" },
      ],
    },
  },
  {
    n: 4,
    name: "執行",
    purpose: "agent 照任務工作，卡住時把問題交給人",
    lead: "agent",
    gates: "G3",
    generic: [
      { text: "從 Task 開 Run，看 transcript、diff、用量", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-11 AC-2、AC-5" },
      { text: "終端機裡的 agent 經 MCP 讀寫任務、留言、發 Decision", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-21，8 個工具（apps/server/src/mcp/tools.ts）" },
      { text: "權限請求變成 Decision，可選允許一次或總是允許", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09 AC-1、AC-4" },
      { text: "同一 Project 多個 Run 並行，超過上限排隊", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-11 AC-6" },
      { text: "外部 session 以 session token 接入", mark: { kind: "partial", text: "部分已有（M2 程式）" }, basis: "F-21 AC-5、D-0020" },
      { text: "從編輯器經 ACP 接入同一個 Project", mark: { kind: "planned", milestone: "M3", text: "規劃於 M3" }, basis: "F-20" },
      { text: "用本地模型（Ollama）跑 Run", mark: { kind: "planned", milestone: "M5", text: "規劃於 M5" }, basis: "F-17" },
      { text: "停損：同一錯誤兩輪不收斂就清空重來，再失敗就明確停下", mark: { kind: "practice", text: "使用慣例（人看 transcript 判斷）；自動判斷規劃書未排入" }, basis: "穩定開發流程 G3（範例 29）" },
    ],
    byType: {
      A: [
        { text: "截圖、安裝包等以產出物掛在 Task", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "packages/protocol/src/mcp.ts 註明產出物工具隨 M4" },
      ],
      B: [
        { text: "舊行為要不要保留，用 choice Decision 問人", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 14）" },
        { text: "遷移、部署指令的權限請求進待決面板", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09、apps/server/src/harness/execution.ts" },
      ],
      C: [
        { text: "長時間訓練或批次送到遠端主機", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-26（範例 38）" },
        { text: "Project 用量上限，達標時暫停並建 Decision", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-42" },
      ],
      D: [
        { text: "實驗過程留在 transcript，結果檔與圖表當產出物", mark: { kind: "has", text: "transcript 已有（M2 程式）；產出物規劃於 M4" }, basis: "F-11 AC-2" },
      ],
      E: [
        { text: "agent 整理訪談、列出選項與取捨，不替人選；收斂點用 choice Decision 確認", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 28、40）" },
      ],
      F: [
        { text: "agent 解釋概念與出題，不代寫依規定要自己寫的部分", mark: { kind: "has", text: "已有（M2 程式），界線是使用慣例" }, basis: "F-09 的 input Decision（範例 17）" },
      ],
      G: [
        { text: "agent 分類、摘要、寫回覆草稿", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5（連接器）" }, basis: "F-41（範例 35）" },
      ],
    },
  },
  {
    n: 5,
    name: "驗證",
    purpose: "用程式與獨立審查確認每條條件",
    lead: "agent 與程式",
    gates: "G4、G5",
    generic: [
      { text: "agent 跑檢查，把輸出貼到 Task 討論串，逐條標記條件", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "pactui_post_message、pactui_update_task" },
      { text: "檢查在 agent 之外由 PactUI 執行（不開 agent session）", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-39" },
      { text: "條件依檢查結果自動判定，agent 不能自己勾", mark: { kind: "none", text: "規劃書未排入（懸賞例外，M4）" }, basis: "F-36 AC-11" },
      { text: "獨立審查：審查者用不同 agent 來源", mark: { kind: "has", text: "已有（M2 程式），手動開第二個 Run" }, basis: "F-18 AC-3" },
      { text: "審查 Run 自動接在實作 Run 後，退回三次交人", mark: { kind: "planned", milestone: "M5", text: "規劃於 M5" }, basis: "F-16 AC-2、AC-3" },
      { text: "審查 Worker 只讀、寫檔被拒", mark: { kind: "planned", milestone: "M7", text: "規劃於 M7" }, basis: "F-34 AC-4" },
    ],
    byType: {
      A: [
        { text: "建置、型別、測試、token lint；介面加截圖比對", mark: { kind: "has", text: "指令已有（M2 程式）；截圖比對由 PactUI 執行規劃於 M7.5" }, basis: "F-39（範例 03）" },
        { text: "在 UI 中並排比對截圖", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-28 AC-1" },
      ],
      B: [
        { text: "跑回歸測試，比對改動前後的行為只差在預期處", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07（範例 14）" },
        { text: "修錯類不派獨立審查", mark: { kind: "practice", text: "使用慣例" }, basis: "穩定開發流程 T6 不派 G5" },
      ],
      C: [
        { text: "跑固定評測集，比對基準，抽樣交人判讀", mark: { kind: "has", text: "已有（M2 程式），評測集由 PactUI 執行規劃於 M7.5" }, basis: "F-39（範例 08）" },
      ],
      D: [
        { text: "照紀錄重跑一次，確認可重現", mark: { kind: "has", text: "已有（M2 程式），自動比對容許誤差規劃書未排入" }, basis: "驗收條件只有 {id, text, met}" },
      ],
      E: [
        { text: "對照原始需求逐條確認，人勾選條款", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07 AC-4（範例 20）" },
      ],
      F: [
        { text: "自動測試結果與批改貼回單元討論串", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-21（範例 17）" },
      ],
      G: [
        { text: "確認這一批每件都有處理結果", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-38、F-40（範例 35）" },
      ],
    },
  },
  {
    n: 6,
    name: "人的決定",
    purpose: "人回答待決、依風險抽查、放行",
    lead: "人",
    gates: "G6、架構方向",
    generic: [
      { text: "在待決頁回答 Decision（permission、choice、approval、input）", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09；apps/web/src/features/decisions" },
      { text: "待決頁列出 Team 底下所有進行中 Project 的 Decision", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09 AC-6" },
      { text: "多個客戶端先答先生效", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09 AC-3" },
      { text: "依風險抽查：高風險類型多看，低風險類型少看", mark: { kind: "practice", text: "使用慣例" }, basis: "穩定開發流程 G6" },
      { text: "in_review 轉 done；條件未全達成要附理由", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07 AC-4" },
      { text: "對外動作（push、寄信、送審）預設必經人，harness 不能放行", mark: { kind: "has", text: "權限請求已有（M2 程式）；對外動作政策規劃於 M7.5" }, basis: "F-09、F-43、D-0019" },
      { text: "在手機上回答 Decision、收推播", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-29" },
      { text: "通知分等級、勿擾時段、彙整", mark: { kind: "planned", milestone: "M7.5", text: "規劃於 M7.5" }, basis: "F-40" },
    ],
    byType: {
      A: [
        { text: "看畫面；架構方向的變更由人決定", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 29）" },
      ],
      B: [
        { text: "遷移執行前以 approval Decision 核准", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 14）" },
      ],
      C: [
        { text: "基準更新、換模型、凍結評測集以 approval 或 choice Decision 決定", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 08）" },
      ],
      D: [
        { text: "加跑或結束以 choice Decision 決定", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 09）" },
      ],
      E: [
        { text: "由人（或客戶）逐項選；範圍外的項目明確列出並確認", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 28）" },
      ],
      F: [
        { text: "人自己作答，agent 不代答", mark: { kind: "has", text: "已有（M2 程式），界線是使用慣例" }, basis: "F-09 的 input Decision（範例 45）" },
      ],
      G: [
        { text: "在決定佇列成批放行；回覆草稿核准前不寄出", mark: { kind: "has", text: "佇列已有（M2 程式）；寄信規劃於 M7.5" }, basis: "F-09 AC-6、F-43（範例 46）" },
      ],
    },
  },
  {
    n: 7,
    name: "交付與結案",
    purpose: "把結果交出去，關閉任務",
    lead: "人與 agent",
    gates: "G6 的合併",
    generic: [
      { text: "任務轉 done，父任務完成數更新", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-07 AC-3" },
      { text: "報告、截圖、原始結果以產出物附在 Task", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "pactui_attach_artifact" },
      { text: "封存 Project，封存後只能讀；需要時重開", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-05 AC-3" },
    ],
    byType: {
      A: [
        { text: "部署、發佈；git push 的權限請求進待決面板", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09 AC-1" },
        { text: "由 PactUI 代為送審商店", mark: { kind: "none", text: "規劃書未排入" }, basis: "屬帳號與條款操作，D-0019" },
      ],
      B: [
        { text: "對方 repo 的 PR 說明、留言草稿以 approval Decision 交人", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-09（範例 15）" },
      ],
      C: [
        { text: "交報表或上線；原始資料不上傳第三方服務", mark: { kind: "has", text: "已有（M2 程式），資料限制規劃於 M7.5 至 M8" }, basis: "F-41 AC-4、F-46 AC-3（範例 24）" },
      ],
      D: [
        { text: "報告附原始結果與重算腳本", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "產出物（範例 09）" },
      ],
      E: [
        { text: "交付規格、報價或評估報告", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "產出物（範例 23、28）" },
      ],
      F: [
        { text: "筆記寫回筆記庫；作業依課程方式繳交", mark: { kind: "practice", text: "使用慣例" }, basis: "範例 44、17" },
      ],
      G: [
        { text: "每批結束出一份摘要", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "產出物（範例 30、35）" },
      ],
    },
  },
  {
    n: 8,
    name: "回顧與沉澱",
    purpose: "把這次學到的留給下一次",
    lead: "人與 agent",
    gates: "G7",
    generic: [
      { text: "讀事件與 transcript，回頭看卡在哪", mark: { kind: "has", text: "已有（M2 程式）" }, basis: "F-01、F-11 AC-2" },
      { text: "Run 結束寫 summary 記憶", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-15 AC-4" },
      { text: "慣例寫成記憶（proposed），人 accept 後帶進下一次", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12 AC-2" },
      { text: "把做法沉澱到 Team，產生去識別報告，由 owner 核准", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-13" },
      { text: "新 Project 繼承新版，舊 Project 鎖定版本", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-06" },
      { text: "從任務紀錄自動抽出工作模式", mark: { kind: "none", text: "規劃書未排入" }, basis: "問題二的解法還沒定" },
    ],
    byType: {
      A: [
        { text: "元件規則、裝置限制寫成記憶", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12（範例 03、11）" },
      ],
      B: [
        { text: "考古筆記寫成記憶；「修錯兩段式」抽成可重用的工作模式", mark: { kind: "planned", milestone: "M4", text: "記憶規劃於 M4；工作模式規劃書未排入" }, basis: "F-12（範例 14、22）" },
      ],
      C: [
        { text: "提示詞版本、評測摘要、指標定義寫成記憶，新條目取代舊條目", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12 AC-5（範例 08、24）" },
      ],
      D: [
        { text: "否定結果也寫成記憶", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12（範例 09）" },
      ],
      E: [
        { text: "問題清單的結構沉澱到 Team", mark: { kind: "planned", milestone: "M6", text: "規劃於 M6" }, basis: "F-13（範例 28）" },
      ],
      F: [
        { text: "誤解紀錄寫成記憶，過期後移除", mark: { kind: "planned", milestone: "M4", text: "規劃於 M4" }, basis: "F-12 AC-4（範例 17、45）" },
      ],
      G: [
        { text: "分診規則的調整寫成記憶；分診流程沉澱到 Team", mark: { kind: "planned", milestone: "M4", text: "記憶規劃於 M4；沉澱規劃於 M6" }, basis: "F-12、F-13（範例 35）" },
      ],
    },
  },
];
