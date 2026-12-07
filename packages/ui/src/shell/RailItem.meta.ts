import { defineProps, type ComponentMeta } from "../meta/schema";
import type { RailItemProps } from "./Rail";

export const meta: ComponentMeta = {
  id: "pactui.rail-item",
  name: "RailItem",
  category: "shell",
  status: "stable",
  purpose: "rail 上的一個功能（一個介面套件）。",
  semantics: "對應 manifest 的 contributes.rail：icon（單色、currentColor）、label、badge（none／count／dot）。active＝目前 stage 屬於這個套件。",
  whenToUse: ["Rail 內的每個功能", "手機底部分頁的每一格"],
  whenNotToUse: ["其他區域的導覽 → ListItem", "一般圖示按鈕 → IconButton"],
  rules: ["icon 為單色 SVG，使用 currentColor", "label 為套件名稱（≤ 6 字），桌面以 tooltip 顯示、手機顯示在圖示下方", "count 超過 99 顯示 99+"],
  variants: [
    { name: "default", meaning: "一般" },
    { name: "active", meaning: "目前功能：白底（railActive）與陰影" },
    { name: "badge count／dot", meaning: "待處理數量或提醒點" },
  ],
  props: defineProps<RailItemProps>(
    {
      icon: { "x-ts": "ReactNode", description: "單色圖示（lucide-react）" },
      label: { type: "string", description: "功能名稱", default: "看板" },
      active: { type: "boolean", default: false, description: "目前功能（aria-current=page）" },
      badge: { "x-ts": "number | \"dot\"", description: "數量或提醒點" },
      href: { type: "string", description: "提供時輸出 <a>" },
      onClick: { "x-ts": "(e: MouseEvent) => void", description: "點擊" },
    },
    ["icon", "label"],
  ),
  tokens: ["color.railInk", "color.railActive", "color.railActiveInk", "color.railHover", "color.railLine", "color.danger", "color.bg", "radius.md", "radius.full", "motion.fast"],
  a11y: ["aria-label＝名稱（含數量，例如「待決（4）」）", "active 時 aria-current=\"page\""],
  responsive: ["vertical：40×40px 圖示鍵；horizontal：圖示＋文字，最小高 52px"],
  zones: ["rail"],
  related: ["pactui.rail", "pactui.badge"],
  examples: [{ title: "帶數量", code: `<RailItem icon={<Inbox />} label="待決" badge={4} onClick={() => go("decisions")} />` }],
};
