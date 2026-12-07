import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ListItemProps } from "./ListItem";

export const meta: ComponentMeta = {
  id: "pactui.list-item",
  name: "ListItem",
  category: "navigation",
  status: "stable",
  purpose: "左 sidebar 與 inspector 清單中的一個對象（Project、頻道、Run、Worker、篩選）。",
  semantics: "選中它會改變 stage 的內容（rail 換功能、左 sidebar 換對象）。active 表示目前 stage 顯示的對象。",
  whenToUse: ["左 sidebar 的對象清單與篩選", "inspector 卡片中的相關項目（相關 Run）", "設定頁的分類清單"],
  whenNotToUse: ["切換功能 → RailItem", "同一畫面內切換檢視 → Tabs", "執行動作 → Button 或 Menu"],
  rules: [
    "高度 ≥ 34px（手機 ≥ 44px）；左圖示、中文字、右側計數或狀態點",
    "選中狀態用 color.hover 底色＋粗體，不用 accent",
    "右側只放計數、狀態點或時間，不放按鈕",
    "選中後改變 stage，不跳頁",
  ],
  variants: [
    { name: "default", meaning: "一般項目" },
    { name: "active", meaning: "目前 stage 顯示的對象" },
    { name: "with description", meaning: "兩行：名稱＋說明" },
  ],
  props: defineProps<ListItemProps>(
    {
      label: { type: "string", "x-ts": "ReactNode", description: "名稱", default: "新版結帳流程" },
      icon: { "x-ts": "ReactNode", description: "前置圖示或 Avatar" },
      description: { type: "string", "x-ts": "ReactNode", description: "第二行說明" },
      meta: { type: "string", "x-ts": "ReactNode", description: "右側計數／狀態", default: "3 待決" },
      active: { type: "boolean", default: false, description: "目前選中（aria-current=page）" },
      href: { type: "string", description: "提供時輸出 <a>" },
      onClick: { "x-ts": "(e: MouseEvent) => void", description: "點擊" },
      disabled: { type: "boolean", default: false, description: "停用" },
    },
    ["label"],
  ),
  tokens: ["color.hover", "color.ink", "color.ink2", "color.focus", "radius.sm", "font.ui", "motion.fast", "density"],
  a11y: ["button 或 a；選中時 aria-current=\"page\"", "文字截斷時以 title 提供全名"],
  responsive: ["觸控裝置最小高度 44px", "在 320px 寬的抽屜中文字截斷"],
  zones: ["sidebar", "inspector"],
  related: ["pactui.section-header", "pactui.sidebar", "pactui.search-field", "pactui.rail-item"],
  examples: [
    { title: "sidebar 項目", code: `<ListItem label="新版結帳流程" meta="3 待決" active onClick={() => select(id)} />` },
    { title: "帶頭像", code: `<ListItem icon={<Avatar kind="worker" name="PM Worker" size="xs" />} label="PM Worker" meta={<RunStatus status="running" variant="dot" />} />` },
  ],
};
