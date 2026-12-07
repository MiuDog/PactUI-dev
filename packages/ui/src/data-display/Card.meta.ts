import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CardProps } from "./Card";

export const meta: ComponentMeta = {
  id: "pactui.card",
  name: "Card",
  category: "data-display",
  status: "stable",
  purpose: "把一個主題的內容框成一塊（KPI、Project、驗收條件、相關 Run）。",
  semantics: "一張卡片＝一個主題。inspector 由上到下是對象名稱 → 狀態列 → 卡片群組。",
  whenToUse: ["inspector 的區塊", "stage 的 KPI 與 Project 卡片", "設定頁的分組"],
  whenNotToUse: ["看板任務 → TaskCard", "待決事項 → DecisionCard", "單純的分隔 → 用間距或 SectionHeader，不要卡片套卡片"],
  rules: ["每張卡片一個主題，標題用名詞", "不要卡片套卡片", "卡片內最多一個 primary 按鈕", "可點的卡片要有可聚焦的標題按鈕或連結"],
  variants: [
    { name: "default", meaning: "白底、細邊框、radius.md" },
    { name: "interactive", meaning: "可點；滑過加深邊框" },
    { name: "selected", meaning: "目前在 inspector 顯示的對象" },
  ],
  props: defineProps<CardProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "驗收條件" },
      subtitle: { type: "string", "x-ts": "ReactNode", description: "標題旁的次要文字" },
      actions: { "x-ts": "ReactNode", description: "標頭右側動作" },
      padding: { enum: ["none", "sm", "md", "lg"], default: "md", description: "內距" },
      interactive: { type: "boolean", default: false, description: "可點的卡片" },
      selected: { type: "boolean", default: false, description: "選中" },
      as: { enum: ["section", "div", "article", "li"], default: "section", description: "輸出的元素" },
      children: { type: "string", "x-ts": "ReactNode", description: "內容", default: "三個步驟合併為單頁" },
    },
    [],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.accent", "radius.md", "border.style", "motion.fast", "color.shadow"],
  a11y: ["預設 <section>，標題為 h3", "interactive 卡片內需有可聚焦的按鈕或連結"],
  responsive: ["寬度隨容器；KPI 列在窄寬度改為 2 欄"],
  zones: ["stage", "inspector"],
  related: ["pactui.task-card", "pactui.decision-card", "pactui.section-header"],
  examples: [{ title: "inspector 卡片", code: `<Card title="相關 Run"><ListItem label="Run #42 · 執行中" meta="12 分" /></Card>` }],
};
