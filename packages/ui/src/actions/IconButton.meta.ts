import { defineProps, type ComponentMeta } from "../meta/schema";
import type { IconButtonProps } from "./IconButton";

export const meta: ComponentMeta = {
  id: "pactui.icon-button",
  name: "IconButton",
  category: "actions",
  status: "stable",
  purpose: "只有圖示的按鈕：關閉、切換面板、附加檔案、更多動作。",
  semantics: "圖示代表動作；label 是它的名稱（aria-label 與 tooltip），型別上必填。",
  whenToUse: ["工具列、標頭中意義明確的圖示動作（關閉、切換 inspector、選單）", "空間有限的列內動作", "Composer 的附加與送出（round）"],
  whenNotToUse: ["動作意義不明確時 → 用有文字的 Button", "區域的主要動作 → 用 Button variant=primary 帶文字"],
  rules: [
    "label 必填，寫成動作（「關閉」「切換 inspector」），不寫圖示名稱",
    "stage 標頭最右側固定是殼層的切換 inspector 鍵，套件不要在那裡放 IconButton",
    "toggle 類按鈕用 pressed 表示狀態",
    "觸控裝置最小 44×44px",
  ],
  variants: [
    { name: "secondary", meaning: "有邊框；標頭與卡片中的一般動作" },
    { name: "ghost", meaning: "無邊框；清單列與密集工具列" },
    { name: "primary", meaning: "強調；只用於 Composer 送出這類區域主要動作" },
  ],
  props: defineProps<IconButtonProps>(
    {
      label: { type: "string", description: "可存取名稱（aria-label、tooltip）", default: "關閉" },
      icon: { "x-ts": "ReactNode", description: "lucide-react 圖示" },
      variant: { enum: ["secondary", "ghost", "primary"], default: "secondary", description: "強調程度" },
      size: { enum: ["md", "sm"], default: "md", description: "md≈34px；sm＝28px" },
      shape: { enum: ["square", "round"], default: "square", description: "round 用於送出鍵" },
      tooltip: { type: "boolean", default: true, description: "滑過／聚焦時顯示 label" },
      shortcut: { type: "string", description: "tooltip 顯示的快捷鍵" },
      pressed: { type: "boolean", description: "toggle 狀態（aria-pressed）" },
      disabled: { type: "boolean", default: false, description: "停用" },
    },
    ["label", "icon"],
  ),
  tokens: ["color.surface", "color.hover", "color.ink", "color.ink2", "color.line", "color.accent", "color.accentInk", "color.focus", "radius.sm", "border.style", "motion.fast"],
  a11y: ["label 型別上必填，輸出為 aria-label", "toggle 用 aria-pressed", "tooltip 同時在鍵盤聚焦時出現"],
  responsive: ["觸控裝置最小 44×44px"],
  zones: ["rail", "sidebar", "stage", "inspector"],
  related: ["pactui.button", "pactui.tooltip", "pactui.menu"],
  examples: [
    { title: "關閉 inspector", code: `<IconButton label="關閉" icon={<X />} variant="ghost" onClick={close} />` },
    { title: "送出鍵", code: `<IconButton label="送出" icon={<ArrowUp />} variant="primary" shape="round" />` },
  ],
};
