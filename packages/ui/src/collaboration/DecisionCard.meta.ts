import { defineProps, type ComponentMeta } from "../meta/schema";
import type { DecisionCardProps } from "./DecisionCard";

export const meta: ComponentMeta = {
  id: "pactui.decision-card",
  name: "DecisionCard",
  category: "collaboration",
  status: "stable",
  purpose: "一件需要人決定的事（權限請求、提問、審查、對外動作）：類型、來源、問題、選項按鈕。",
  semantics: "Decision 是 PactUI 唯一的核准機制。回答由殼層處理；同一個 Decision 同時出現在多處（inspector、待決清單、編輯器）時同步，任一處先回答即生效（F-09 AC-3）。",
  whenToUse: [
    "agent 的權限請求（F-09 AC-1）",
    "Worker 提出的問題",
    "審查退回需要人處理",
    "任何宣告 effect: external 的動作（寄信、發 PR 留言、呼叫外部服務）的核准（D-0019）",
  ],
  whenNotToUse: ["一般表單確認 → Button", "操作回饋 → Toast"],
  rules: [
    "對外動作一律送出 Decision，用 DecisionCard 核准；套件不得自建確認對話框、alert／confirm 或核准流程",
    "第一個選項為主要選項（primary），其餘 secondary；選項文字是動作（允許一次、總是允許、拒絕）",
    "類型徽章固定為 warn（待決）；已回答顯示 ok，逾時顯示 dim",
    "已回答或逾時後不能再回答（顯示結果，不顯示按鈕）",
    "回答時收到 409（別處先回答）：改顯示實際結果，並用 notice 說明「已在其他地方回答」",
    "手機上從通知到回答不超過 2 次點擊（F-29 AC-4）",
  ],
  variants: [
    { name: "open", meaning: "待回答：顯示選項按鈕" },
    { name: "answered", meaning: "已回答：顯示選擇與回答者" },
    { name: "expired", meaning: "已逾時" },
    { name: "compact", meaning: "inspector 與清單中的小尺寸" },
  ],
  props: defineProps<DecisionCardProps>(
    {
      kindLabel: { type: "string", description: "類型（權限、提問、審查、對外動作）", default: "權限" },
      source: { type: "string", "x-ts": "ReactNode", description: "來源", default: "新版結帳流程 · Run #41" },
      question: { type: "string", "x-ts": "ReactNode", description: "問題", default: "後端開發 Worker 要執行 npm install stripe" },
      context: { "x-ts": "ReactNode", description: "補充上下文（工具呼叫、政策）" },
      options: { type: "array", "x-ts": "DecisionOption[]", description: "{ id, label }[]；第一個為主要選項" },
      onAnswer: { "x-ts": "(optionId: string) => void", description: "回答（由殼層處理）" },
      status: { enum: ["open", "answered", "expired"], default: "open", description: "狀態" },
      answeredOptionId: { type: "string", description: "已選的選項" },
      answeredBy: { type: "string", "x-ts": "ReactNode", description: "回答者與時間" },
      resultLabel: { type: "string", "x-ts": "ReactNode", description: "覆寫結果文字（已取消、文字回答）" },
      notice: { type: "string", "x-ts": "ReactNode", description: "選項或結果上方的提示（例如 409：已在其他地方回答）" },
      pendingOptionId: { type: "string", description: "送出中的選項" },
      compact: { type: "boolean", default: false, description: "小尺寸" },
    },
    ["kindLabel", "question", "options"],
  ),
  tokens: ["color.warn", "color.ok", "color.info", "color.line", "color.ink", "color.ink2", "color.surface2", "color.accent", "color.accentInk", "radius.sm", "font.mono"],
  a11y: ["<article>；選項為 role=group 並以問題命名", "回答結果以 role=status 宣告", "送出中的選項 aria-busy，其餘停用"],
  responsive: ["手機上選項按鈕撐開，觸控 44px"],
  zones: ["stage", "inspector"],
  related: ["pactui.badge", "pactui.button", "pactui.transcript-item"],
  examples: [
    {
      title: "權限請求",
      code: `<DecisionCard kindLabel="權限" source="新版結帳流程 · Run #41"
  question="後端開發 Worker 要執行 npm install stripe"
  options={[{ id: "once", label: "允許一次" }, { id: "always", label: "總是允許" }, { id: "deny", label: "拒絕" }]}
  onAnswer={(id) => decisions.answer(dec.id, id)} />`,
    },
  ],
};
