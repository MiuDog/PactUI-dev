import { defineProps, type ComponentMeta } from "../meta/schema";
import type { SectionHeaderProps } from "./SectionHeader";

export const meta: ComponentMeta = {
  id: "pactui.section-header",
  name: "SectionHeader",
  category: "navigation",
  status: "stable",
  purpose: "清單分組的標題（進行中、已封存、Team 資產）。",
  semantics: "把左 sidebar 或 inspector 的清單分組；count 計算的是標題所指的東西。",
  whenToUse: ["左 sidebar 清單分組", "inspector 內的清單分組"],
  whenNotToUse: ["stage 的頁面標題 → StageHeader", "卡片標題 → Card 的 title"],
  rules: ["用 color.ink2、0.84em，不用全大寫英文（design-guidelines §3.1）", "action 只放一個小型 IconButton（例如新增頻道）", "標題用名詞短語"],
  variants: [
    { name: "plain", meaning: "只有標題" },
    { name: "with count", meaning: "標題＋計數" },
    { name: "with action", meaning: "右側小型動作" },
  ],
  props: defineProps<SectionHeaderProps>(
    {
      label: { type: "string", "x-ts": "ReactNode", description: "分組名稱", default: "進行中" },
      count: { type: "number", description: "計數" },
      action: { "x-ts": "ReactNode", description: "右側動作（IconButton size=sm）" },
      level: { enum: [2, 3, 4], default: 3, description: "標題層級（文件大綱）" },
    },
    ["label"],
  ),
  tokens: ["color.ink2", "font.ui", "density"],
  a11y: ["輸出 h2–h4，讓讀屏可依標題跳轉", "action 需有 aria-label"],
  responsive: ["抽屜中寬度可窄至 320px"],
  zones: ["sidebar", "inspector"],
  related: ["pactui.list-item", "pactui.sidebar"],
  examples: [{ title: "分組", code: `<SectionHeader label="頻道" action={<IconButton size="sm" variant="ghost" label="新增頻道" icon={<Plus />} />} />` }],
};
