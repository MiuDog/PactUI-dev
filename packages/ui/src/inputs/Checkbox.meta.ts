import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CheckboxProps } from "./Checkbox";

export const meta: ComponentMeta = {
  id: "pactui.checkbox",
  name: "Checkbox",
  category: "inputs",
  status: "stable",
  purpose: "開／關一個選項，或在清單中標記多個項目。",
  semantics: "勾選＝這一項成立（例如驗收條件達成、訊息「作為任務」送出）；indeterminate＝部分成立。",
  whenToUse: ["驗收條件逐條標記達成", "設定中的獨立開關", "Composer 旁的「作為任務」"],
  whenNotToUse: ["互斥的多選一 → Select 或 Tabs", "立即執行的動作 → Button"],
  rules: ["label 必填且描述「勾選後成立的狀態」", "群組全選用 indeterminate 表示部分勾選"],
  variants: [
    { name: "unchecked／checked", meaning: "不成立／成立" },
    { name: "indeterminate", meaning: "部分成立" },
  ],
  props: defineProps<CheckboxProps>(
    {
      label: { type: "string", "x-ts": "ReactNode", description: "標籤", default: "表單錯誤即時提示" },
      description: { type: "string", "x-ts": "ReactNode", description: "補充說明" },
      checked: { type: "boolean", default: false, description: "是否勾選" },
      onCheckedChange: { "x-ts": "(checked: boolean) => void", description: "勾選變更" },
      indeterminate: { type: "boolean", default: false, description: "部分勾選" },
      disabled: { type: "boolean", default: false, description: "停用" },
    },
    ["label", "checked", "onCheckedChange"],
  ),
  tokens: ["color.accent", "color.accentInk", "color.surface", "color.ink", "color.ink2", "color.line", "color.focus", "radius.sm", "motion.fast"],
  a11y: ["原生 input type=checkbox（Space 切換）", "indeterminate 透過 DOM 屬性設定，讀屏會讀出「部分勾選」", "點擊範圍比方框大"],
  responsive: ["觸控裝置列高 44px"],
  zones: ["stage", "inspector"],
  related: ["pactui.select", "pactui.composer"],
  examples: [{ title: "驗收條件", code: `<Checkbox label="三個步驟合併為單頁" checked={c.met} onCheckedChange={(v) => mark(c.id, v)} />` }],
};
