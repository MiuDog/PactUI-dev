import { defineProps, type ComponentMeta } from "../meta/schema";
import type { MenuProps } from "./Menu";

export const meta: ComponentMeta = {
  id: "pactui.menu",
  name: "Menu",
  category: "actions",
  status: "stable",
  purpose: "把一組次要動作收進一個按鈕後面（更多、排序、移到…）。",
  semantics: "下拉動作清單；每個項目是一個立即生效的動作。破壞性項目以 danger 標示。",
  whenToUse: ["卡片或列上的「更多」動作", "標頭空間不足時收納次要動作", "鍵盤可用的替代操作（例如任務卡「移到…」取代拖拉）"],
  whenNotToUse: ["在多個值之間選一個並保留狀態 → 用 Select 或 Tabs", "全域搜尋與跳轉 → 用 CommandPalette", "只有一個動作 → 直接用 Button"],
  rules: ["項目標籤用動詞開頭", "破壞性項目設 danger，且放在最後並以分隔線隔開", "不要在選單裡放主要動作", "對外動作（寄信、發 PR 留言）選了之後走 Decision，不在選單中直接執行"],
  variants: [
    { name: "item", meaning: "一般動作" },
    { name: "item（danger）", meaning: "破壞性動作" },
    { name: "label／separator", meaning: "分組標題與分隔線" },
  ],
  props: defineProps<MenuProps>(
    {
      trigger: { "x-ts": "ReactElement", description: "觸發元素（Button 或 IconButton）" },
      items: { type: "array", "x-ts": "MenuEntry[]", description: "項目：item｜separator｜label" },
      align: { enum: ["start", "center", "end"], default: "end", description: "對齊觸發元素的位置" },
      side: { enum: ["top", "right", "bottom", "left"], default: "bottom", description: "出現方向" },
      label: { type: "string", description: "選單的可存取名稱" },
      open: { type: "boolean", description: "受控開關" },
      onOpenChange: { "x-ts": "(open: boolean) => void", description: "開關變更" },
    },
    ["trigger", "items"],
  ),
  tokens: ["color.surface", "color.hover", "color.ink", "color.ink2", "color.line", "color.danger", "radius.md", "radius.sm", "motion.fast", "color.shadow"],
  a11y: ["Radix DropdownMenu：方向鍵移動、Enter 選擇、Esc 關閉並把焦點還給觸發元素", "支援輸入字首跳到項目", "role=menu／menuitem"],
  responsive: ["觸控裝置項目高度 44px", "自動避開視窗邊緣"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.icon-button", "pactui.button", "pactui.command-palette"],
  examples: [
    {
      title: "卡片的更多動作",
      code: `<Menu trigger={<IconButton label="更多" icon={<MoreHorizontal />} variant="ghost" />}
  items={[
    { id: "edit", label: "編輯", icon: <Pencil />, onSelect: edit },
    { type: "separator", id: "s" },
    { id: "archive", label: "封存", danger: true, onSelect: archive },
  ]} />`,
    },
  ],
};
