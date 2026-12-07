import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CommandPaletteProps } from "./CommandPalette";

export const meta: ComponentMeta = {
  id: "pactui.command-palette",
  name: "CommandPalette",
  category: "navigation",
  status: "stable",
  purpose: "全域搜尋與指令（⌘K／Ctrl+K）：跳到任何 Project、任務、畫面，或執行指令。",
  semantics: "殼層擁有的全域入口；套件透過 manifest 的 contributes.commands 提供項目，不自建第二個 ⌘K。",
  whenToUse: ["殼層全域搜尋", "鍵盤使用者快速跳轉與執行指令"],
  whenNotToUse: ["篩選目前清單 → SearchField", "一個按鈕後面的少量動作 → Menu"],
  rules: ["⌘K／Ctrl+K 由殼層統一綁定；套件不得覆蓋", "項目依 group 分組（Project、任務、指令）", "選擇後關閉並執行；不在面板內做多步驟流程", "對外動作的指令仍須走 Decision"],
  variants: [
    { name: "results", meaning: "依相關度排序、分組顯示" },
    { name: "empty", meaning: "沒有符合的結果" },
  ],
  props: defineProps<CommandPaletteProps>(
    {
      open: { type: "boolean", default: false, description: "是否開啟" },
      onOpenChange: { "x-ts": "(open: boolean) => void", description: "開關變更" },
      commands: { type: "array", "x-ts": "CommandItem[]", description: "{ id, label, group?, icon?, hint?, keywords?, onSelect }[]" },
      placeholder: { type: "string", description: "輸入框提示" },
      enableShortcut: { type: "boolean", default: true, description: "監聽 ⌘K／Ctrl+K" },
      container: { "x-ts": "HTMLElement | null", description: "Portal 容器" },
    },
    ["open", "onOpenChange", "commands"],
  ),
  tokens: ["color.surface", "color.hover", "color.ink", "color.ink2", "color.line", "color.scrim", "radius.md", "radius.sm", "font.ui", "motion.normal", "color.shadow"],
  a11y: ["Radix Dialog：開啟時焦點進入輸入框、Esc 關閉並還原焦點", "輸入框為 combobox，結果為 listbox，aria-activedescendant 指向目前項目", "↑↓ 移動、Enter 執行"],
  responsive: ["手機貼近頂端並撐滿高度"],
  zones: ["stage"],
  related: ["pactui.search-field", "pactui.menu", "pactui.shell"],
  examples: [
    {
      title: "殼層全域搜尋",
      code: `<CommandPalette open={open} onOpenChange={setOpen}
  commands={[{ id: "go-board", label: "看板", group: "畫面", onSelect: () => go("board") }]} />`,
    },
  ],
};
