/*
 * 統一使用 SOP 的任務類型與現況標記。任務類型取自 docs/sop/01-task-types.md；這是文件內容不是資料，
 * 任務、步驟、驗收條件與待決都從伺服器讀（spec/09 §9.4）。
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
