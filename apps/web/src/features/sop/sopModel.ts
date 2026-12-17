/*
 * 統一使用 SOP prototype 的模型與示範資料。
 * 任務類型取自 docs/sop/01-task-types.md；示範任務改寫自 docs/examples/ 的範例，只存在瀏覽器記憶體，不連伺服器。
 */

export type TypeId = "A" | "B" | "C" | "D" | "E" | "F" | "G";

/** 現況標記，與 docs/examples 相同的四種，加上「使用慣例」。 */
export type MarkKind = "has" | "partial" | "planned" | "none" | "practice";

export interface Mark {
  kind: MarkKind;
  milestone?: string;
  text: string;
}

export interface SubStep {
  text: string;
  mark: Mark;
  basis: string;
}

export interface SopStep {
  n: number;
  name: string;
  purpose: string;
  lead: string;
  gates: string;
  generic: SubStep[];
  byType: Partial<Record<TypeId, SubStep[]>>;
}

export interface TaskType {
  id: TypeId;
  name: string;
  delivers: string;
  doneWhen: string;
  devTypes: string;
  examples: number[];
}

export const TASK_TYPES: TaskType[] = [
  { id: "A", name: "新功能交付", delivers: "能執行的程式：畫面、API、工具、韌體", doneWhen: "以確定性檢查為主（測試、型別、建置），介面另加畫面比對或人看", devTypes: "T1、T2、T5", examples: [1, 2, 3, 5, 6, 10, 11, 12, 13, 16, 18, 19, 20, 21, 42] },
  { id: "B", name: "既有程式的變更", delivers: "對已存在系統的修正、重構、遷移、對他人 repo 的貢獻", doneWhen: "先留下舊行為的基準，再證明改動後只有預期的差異", devTypes: "T3、T6、T7", examples: [4, 14, 15, 22] },
  { id: "C", name: "結果帶統計性的功能", delivers: "AI／LLM 功能、資料管線、分析報表、模型訓練", doneWhen: "固定評測集、門檻、資料規則，加抽樣人工判讀", devTypes: "T4", examples: [7, 8, 24, 25, 38] },
  { id: "D", name: "研究與實驗", delivers: "一個結論，否定的結論也算", doneWhen: "假設與判準事先寫好，每次實驗可重現", devTypes: "T8", examples: [9, 34, 36, 43] },
  { id: "E", name: "需求、範圍與報告", delivers: "規格、報價、評估報告、內容文件", doneWhen: "每個未決點都有人做的決定，內容能追到出處", devTypes: "前置價值驗證、G1", examples: [23, 28, 40] },
  { id: "F", name: "學習與知識整理", delivers: "人自己掌握的觀念與整理好的筆記", doneWhen: "作業測試、自我測驗、能用自己的話寫出", devTypes: "不屬於開發流程", examples: [17, 44, 45] },
  { id: "G", name: "例行營運與分診", delivers: "定期處理大量小事：分類、摘要、回覆草稿、進度追蹤", doneWhen: "每一批都處理完，對外的動作都經人核准", devTypes: "不屬於開發流程", examples: [30, 35, 46] },
];

export const typeById = (id: TypeId) => TASK_TYPES.find((t) => t.id === id)!;

/** Badge 的語意固定：ok 完成、info 進行中、dim 中性（見 packages/ui 的 Badge）。 */
export function markTone(kind: MarkKind): "ok" | "info" | "dim" {
  return kind === "has" ? "ok" : kind === "partial" ? "info" : "dim";
}

export type CriterionLevel = "deterministic" | "statistical" | "judgement" | "manual";

export interface DemoCriterion {
  id: string;
  text: string;
  level: CriterionLevel;
  met: boolean;
}

export interface DemoDecision {
  id: string;
  step: number;
  kind: "permission" | "choice" | "approval" | "input";
  question: string;
  context?: string;
  options: { id: string; label: string }[];
}

export interface DemoTask {
  id: string;
  number: number;
  title: string;
  type: TypeId;
  example: number;
  step: number;
  criteria: DemoCriterion[];
  decisions: DemoDecision[];
}

const yesNo = (yes: string, no: string) => [
  { id: "yes", label: yes },
  { id: "no", label: no },
];

export const DEMO_TASKS: DemoTask[] = [
  {
    id: "t1",
    number: 12,
    title: "讀書時段統計頁",
    type: "A",
    example: 1,
    step: 5,
    criteria: [
      { id: "c1", text: "pnpm typecheck、pnpm test 全部通過", level: "deterministic", met: true },
      { id: "c2", text: "本週與上週的總時數和資料庫加總一致", level: "deterministic", met: true },
      { id: "c3", text: "360 px 寬與深色模式下圖表不被截斷", level: "manual", met: false },
    ],
    decisions: [
      { id: "d1", step: 5, kind: "permission", question: "agent 要執行 pnpm build，允許嗎？", context: "Run #41 · Claude Agent", options: [{ id: "once", label: "允許一次" }, { id: "always", label: "總是允許" }, { id: "deny", label: "拒絕" }] },
    ],
  },
  {
    id: "t2",
    number: 7,
    title: "修正出貨單匯出 CSV 亂碼",
    type: "B",
    example: 22,
    step: 4,
    criteria: [
      { id: "c1", text: "新增的測試在修正前失敗、修正後通過", level: "deterministic", met: false },
      { id: "c2", text: "既有匯出測試全部維持通過", level: "deterministic", met: false },
    ],
    decisions: [
      { id: "d1", step: 4, kind: "choice", question: "舊版匯出用 Big5，修正後要不要保留 Big5 選項？", context: "重現 Run 用 Codex CLI，修正 Run 用 Claude Agent", options: [{ id: "keep", label: "保留，預設改 UTF-8" }, { id: "drop", label: "只留 UTF-8" }] },
    ],
  },
  {
    id: "t3",
    number: 3,
    title: "講義問答附引用段落",
    type: "C",
    example: 8,
    step: 6,
    criteria: [
      { id: "c1", text: "固定的 40 題評測集，引用段落正確率不低於上一版", level: "statistical", met: true },
      { id: "c2", text: "答不出時明說不知道，不編造出處", level: "judgement", met: true },
      { id: "c3", text: "抽 5 題由人判讀，回答可接受", level: "manual", met: false },
    ],
    decisions: [
      { id: "d1", step: 6, kind: "approval", question: "評測結果高於基準，要把這次結果設為新基準嗎？", context: "基準更新後，之後的版本都和它比", options: yesNo("設為新基準", "維持舊基準") },
    ],
  },
  {
    id: "t4",
    number: 1,
    title: "志工排班系統範圍界定",
    type: "E",
    example: 28,
    step: 3,
    criteria: [
      { id: "c1", text: "每個未決點都有人做的決定", level: "manual", met: false },
      { id: "c2", text: "每條需求都能追到原始說明或語音訊息", level: "judgement", met: false },
    ],
    decisions: [
      { id: "d1", step: 3, kind: "input", question: "志工能不能自己換班，還是一律由管理者調整？", context: "原始說明沒有提到換班", options: [{ id: "self", label: "志工可自己換班" }, { id: "admin", label: "由管理者調整" }] },
      { id: "d2", step: 3, kind: "choice", question: "簡訊提醒放第一期還是第二期？", options: [{ id: "p1", label: "第一期" }, { id: "p2", label: "第二期" }, { id: "out", label: "不做" }] },
    ],
  },
  {
    id: "t5",
    number: 9,
    title: "每週信件分診與摘要",
    type: "G",
    example: 35,
    step: 6,
    criteria: [
      { id: "c1", text: "本週每封信都有分類", level: "deterministic", met: true },
      { id: "c2", text: "對外的回覆草稿都經人核准後才寄出", level: "manual", met: false },
    ],
    decisions: [
      { id: "d1", step: 6, kind: "approval", question: "3 封回覆草稿要寄出嗎？", context: "對外動作預設必經人（D-0019）", options: yesNo("寄出", "先不要") },
    ],
  },
];
