import { defineProps, type ComponentMeta } from "../meta/schema";
import type { SelectProps } from "./Select";

export const meta: ComponentMeta = {
  id: "pactui.select",
  name: "Select",
  category: "inputs",
  status: "stable",
  purpose: "從一組固定選項中挑一個值（指派人、狀態、theme）。",
  semantics: "原生 <select>：保留目前選中的值，變更即生效或隨表單送出。",
  whenToUse: ["4 個以上的互斥選項", "inspector 中的屬性欄位（狀態、指派人）", "設定頁的偏好選擇"],
  whenNotToUse: ["2–4 個選項且需要一眼看到全部 → Tabs（segmented）", "執行一個動作 → Menu", "需要搜尋大量選項 → CommandPalette 式的挑選器"],
  rules: ["label 必填", "選項文字簡短、互斥", "不可用的選項設 disabled 並在 hint 說明原因（例如不允許的狀態轉移）"],
  variants: [
    { name: "md", meaning: "預設 32px" },
    { name: "sm", meaning: "28px，用於密集的 inspector 屬性列" },
  ],
  props: defineProps<SelectProps>(
    {
      label: { type: "string", description: "欄位標籤", default: "狀態" },
      hideLabel: { type: "boolean", default: false, description: "視覺隱藏標籤" },
      options: { type: "array", "x-ts": "SelectOption[]", description: "{ value, label, disabled? }[]" },
      value: { type: "string", description: "目前值" },
      onValueChange: { "x-ts": "(value: string) => void", description: "值變更" },
      hint: { type: "string", "x-ts": "ReactNode", description: "說明" },
      error: { type: "string", "x-ts": "ReactNode", description: "錯誤訊息" },
      size: { enum: ["md", "sm"], default: "md", description: "高度" },
      disabled: { type: "boolean", default: false, description: "停用" },
    },
    ["label", "options", "value", "onValueChange"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.focus", "color.danger", "radius.sm", "border.style", "font.ui"],
  a11y: ["原生 select：鍵盤、讀屏、行動裝置選單皆為系統行為", "<label for> 連結；error 時 aria-invalid"],
  responsive: ["行動裝置使用系統選單；觸控高度 44px"],
  zones: ["stage", "inspector"],
  related: ["pactui.tabs", "pactui.menu", "pactui.text-field"],
  examples: [
    {
      title: "inspector 狀態欄位",
      code: `<Select label="狀態" size="sm" value={task.status} onValueChange={transition}
  options={[{ value: "todo", label: "待辦" }, { value: "in_progress", label: "進行中" }]} />`,
    },
  ],
};
