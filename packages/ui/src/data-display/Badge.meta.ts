import { defineProps, type ComponentMeta } from "../meta/schema";
import type { BadgeProps } from "./Badge";

export const meta: ComponentMeta = {
  id: "pactui.badge",
  name: "Badge",
  category: "data-display",
  status: "stable",
  purpose: "用一個短詞標示狀態或類型（進行中、待決、失敗、已封存）。",
  semantics: "tone 的語意固定，套件不可挪用：ok＝完成；warn＝待決與等待核准；danger＝失敗與離線；info＝執行中與任務；dim＝中性（已封存、未指派、類型）。",
  whenToUse: ["任務卡、Project 卡、清單列上的狀態", "rail 與分頁上的數量（count）", "Decision 的類型（warn）"],
  whenNotToUse: ["可點擊的篩選或標籤 → Chip", "長句說明 → 一般文字", "品牌或裝飾色 → 不要用 Badge"],
  rules: [
    "顏色只能是 ok／warn／danger／info／dim（design-guidelines §5）",
    "不可把 danger 當品牌色、不可把 info 用在非執行中／非任務的東西",
    "文字 1–6 個字；不要只靠顏色傳達，文字本身要說清楚",
    "count 超過 99 顯示 99+",
  ],
  variants: [
    { name: "ok", meaning: "完成、已通過" },
    { name: "warn", meaning: "待決、等待核准" },
    { name: "danger", meaning: "失敗、離線、高優先" },
    { name: "info", meaning: "執行中、任務" },
    { name: "dim", meaning: "中性：已封存、未指派、類型" },
    { name: "count", meaning: "實心數字徽章（rail、分頁）" },
  ],
  props: defineProps<BadgeProps>(
    {
      tone: { enum: ["ok", "warn", "danger", "info", "dim"], default: "dim", description: "固定語意的狀態色" },
      dot: { type: "boolean", default: false, description: "前置狀態點" },
      count: { type: "number", description: "數字徽章（提供時忽略 children）" },
      children: { type: "string", "x-ts": "ReactNode", description: "文字", default: "進行中" },
    },
    [],
  ),
  tokens: ["color.ok", "color.warn", "color.danger", "color.info", "color.ink2", "color.surface", "color.bg", "radius.full", "font.ui"],
  a11y: ["文字本身表達狀態，不只靠顏色", "count 徽章旁的元素需有含數量的 aria-label（例如「待決 4」）", "所有內建 theme 下文字對自身淡色底 ≥ 4.5:1（validateTheme 檢查）"],
  responsive: ["不換行；過長時截斷"],
  zones: ["rail", "sidebar", "stage", "inspector"],
  related: ["pactui.run-status", "pactui.task-card", "pactui.decision-card"],
  examples: [
    { title: "狀態", code: `<Badge tone="info">Run 執行中</Badge>` },
    { title: "待決", code: `<Badge tone="warn" dot>3 待決</Badge>` },
    { title: "數量", code: `<Badge tone="danger" count={4} />` },
  ],
};
