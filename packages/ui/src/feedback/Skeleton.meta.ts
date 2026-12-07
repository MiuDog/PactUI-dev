import { defineProps, type ComponentMeta } from "../meta/schema";
import type { SkeletonProps } from "./Skeleton";

export const meta: ComponentMeta = {
  id: "pactui.skeleton",
  name: "Skeleton",
  category: "feedback",
  status: "stable",
  purpose: "內容載入中時，以內容的形狀佔位，避免畫面跳動。",
  semantics: "「資料在路上」：形狀接近即將出現的內容（文字行、卡片、頭像）。",
  whenToUse: ["首次載入清單、看板、inspector 詳情", "切換 Project 時的 stage 內容"],
  whenNotToUse: ["按鈕送出中 → Button loading", "已知進度 → Progress", "載入失敗 → ErrorState"],
  rules: ["每個區域都要有載入畫面（design-guidelines §7）", "形狀模仿真實內容，不用全頁轉圈", "每個區域只設一次 label（role=status），其餘 Skeleton 純裝飾", "prefers-reduced-motion 時停止閃爍"],
  variants: [
    { name: "text", meaning: "文字行（lines 指定行數）" },
    { name: "block", meaning: "卡片或區塊" },
    { name: "circle", meaning: "頭像" },
  ],
  props: defineProps<SkeletonProps>(
    {
      variant: { enum: ["text", "block", "circle"], default: "text", description: "形狀" },
      width: { type: "string", description: "CSS 寬度" },
      height: { type: "string", description: "CSS 高度" },
      lines: { type: "number", default: 3, description: "文字行數" },
      label: { type: "string", description: "設定時包成 role=status 並提供讀屏文字" },
    },
    [],
  ),
  tokens: ["color.hover", "color.surface", "radius.sm", "radius.md", "motion.normal"],
  a11y: ["形狀本身 aria-hidden", "區域層級用 label 宣告「載入中」（role=status）"],
  responsive: ["寬度隨容器"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.empty-state", "pactui.error-state"],
  examples: [
    { title: "清單載入", code: `<Skeleton label="載入 Project" lines={4} />` },
    { title: "卡片", code: `<Skeleton variant="block" height="96px" />` },
  ],
};
