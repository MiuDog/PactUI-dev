import { defineProps, type ComponentMeta } from "../meta/schema";
import type { SearchFieldProps } from "./SearchField";

export const meta: ComponentMeta = {
  id: "pactui.search-field",
  name: "SearchField",
  category: "inputs",
  status: "stable",
  purpose: "即時篩選目前區域的清單（Project、Run、頻道、元件）。",
  semantics: "篩選目前可見的對象；不是全域搜尋（全域搜尋是殼層的 ⌘K CommandPalette）。",
  whenToUse: ["左 sidebar 標題下方，篩選對象清單", "表格或長清單上方的篩選"],
  whenNotToUse: ["全域跳轉、執行指令 → CommandPalette（⌘K）", "需要送出的表單欄位 → TextField"],
  rules: ["放在左 sidebar 標題下方、分組清單之前（design-guidelines §3.1）", "輸入即篩選，不需要送出鍵", "Esc 先清空內容，再交給殼層關閉抽屜"],
  variants: [
    { name: "empty", meaning: "顯示放大鏡與可選的快捷鍵提示" },
    { name: "filled", meaning: "右側出現清除鍵" },
  ],
  props: defineProps<SearchFieldProps>(
    {
      value: { type: "string", description: "目前內容", default: "" },
      onValueChange: { "x-ts": "(value: string) => void", description: "內容變更" },
      placeholder: { type: "string", description: "提示文字", default: "搜尋 Project" },
      label: { type: "string", description: "可存取名稱（預設用 placeholder）" },
      shortcut: { type: "string", description: "右側快捷鍵提示，例如 ⌘K" },
    },
    ["value", "onValueChange"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.hover", "color.focus", "radius.sm", "border.style", "font.ui"],
  a11y: ["input type=search 並有 aria-label", "清除鍵有 aria-label「清除搜尋」", "Esc 清空內容"],
  responsive: ["觸控裝置高度 44px、字級 ≥ 16px"],
  zones: ["sidebar", "stage"],
  related: ["pactui.sidebar", "pactui.command-palette", "pactui.list-item"],
  examples: [{ title: "sidebar 篩選", code: `<SearchField value={q} onValueChange={setQ} placeholder="搜尋 Project" />` }],
};
