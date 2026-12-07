import { defineProps, type ComponentMeta } from "../meta/schema";
import type { TooltipProps } from "./Tooltip";

export const meta: ComponentMeta = {
  id: "pactui.tooltip",
  name: "Tooltip",
  category: "feedback",
  status: "stable",
  purpose: "在滑過或聚焦時，為圖示按鈕或截斷文字補充一句說明。",
  semantics: "補充資訊，不是唯一資訊來源；內容消失後使用者仍能完成操作。",
  whenToUse: ["rail 圖示的名稱", "IconButton 的動作說明與快捷鍵", "被截斷的長名稱"],
  whenNotToUse: ["必要的說明或錯誤訊息 → 直接顯示在畫面上（TextField hint／error）", "可互動的內容（按鈕、連結） → 用 Menu 或 Popover", "觸控裝置上的主要說明（沒有 hover）"],
  rules: ["內容一句話以內，不放互動元素", "觸發元素必須可聚焦（button、a）", "不要重複 aria-label 已經說過且畫面上可見的文字"],
  variants: [],
  props: defineProps<TooltipProps>(
    {
      content: { type: "string", "x-ts": "ReactNode", description: "提示文字", default: "切換 inspector" },
      children: { "x-ts": "ReactElement", description: "可聚焦的觸發元素" },
      side: { enum: ["top", "right", "bottom", "left"], default: "top", description: "出現方向" },
      delay: { type: "number", default: 400, description: "顯示延遲（毫秒）" },
      shortcut: { type: "string", description: "快捷鍵，例如 ⌘K" },
    },
    ["content", "children"],
  ),
  tokens: ["color.ink", "color.bg", "radius.sm", "font.ui", "motion.fast", "color.shadow"],
  a11y: ["Radix Tooltip：聚焦時也會出現，Esc 關閉", "以 aria-describedby 連到觸發元素"],
  responsive: ["觸控裝置不依賴 tooltip 傳達資訊"],
  zones: ["rail", "sidebar", "stage", "inspector"],
  related: ["pactui.icon-button", "pactui.rail-item"],
  examples: [{ title: "圖示按鈕說明", code: `<Tooltip content="切換 inspector" shortcut="⌘I"><button aria-label="切換 inspector">…</button></Tooltip>` }],
};
