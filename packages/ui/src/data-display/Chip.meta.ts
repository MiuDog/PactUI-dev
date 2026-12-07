import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ChipProps } from "./Chip";

export const meta: ComponentMeta = {
  id: "pactui.chip",
  name: "Chip",
  category: "data-display",
  status: "stable",
  purpose: "中性的小標籤：上下文（harness、環境）、任務標籤、篩選條件。",
  semantics: "描述屬性，不表示狀態；狀態一律用 Badge。可點時是篩選或挑選器，可移除時是可編輯的標籤。",
  whenToUse: ["Project 卡片上的環境與 harness", "Composer 的上下文 chips", "任務標籤（可移除）", "篩選條件（可切換）"],
  whenNotToUse: ["狀態（執行中、失敗、待決） → Badge", "主要動作 → Button"],
  rules: ["中性色，不使用狀態色", "文字簡短（≤ 16 字）", "可移除的 chip 必須有含名稱的 aria-label"],
  variants: [
    { name: "static", meaning: "純展示" },
    { name: "clickable", meaning: "可切換（aria-pressed）" },
    { name: "removable", meaning: "右側移除鍵" },
  ],
  props: defineProps<ChipProps>(
    {
      children: { type: "string", "x-ts": "ReactNode", description: "文字", default: "lab-gpu-01" },
      icon: { "x-ts": "ReactNode", description: "前置圖示" },
      onClick: { "x-ts": "(e: MouseEvent) => void", description: "提供時成為切換按鈕" },
      selected: { type: "boolean", default: false, description: "切換狀態" },
      onRemove: { "x-ts": "() => void", description: "提供時顯示移除鍵" },
      removeLabel: { type: "string", default: "移除", description: "移除鍵的標籤前綴" },
    },
    ["children"],
  ),
  tokens: ["color.surface", "color.surface2", "color.hover", "color.ink", "color.ink2", "color.line", "radius.full", "font.ui"],
  a11y: ["可點時為 button＋aria-pressed", "移除鍵 aria-label 含標籤名稱"],
  responsive: ["容器中自動換行（由父層 flex-wrap 控制）"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.badge", "pactui.composer"],
  examples: [
    { title: "上下文", code: `<Chip icon={<Server />}>ssh · lab-gpu-01</Chip>` },
    { title: "任務標籤", code: `<Chip onRemove={() => removeLabel("payment")}>payment</Chip>` },
  ],
};
