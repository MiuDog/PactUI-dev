import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ProgressProps } from "./Progress";

export const meta: ComponentMeta = {
  id: "pactui.progress",
  name: "Progress",
  category: "data-display",
  status: "stable",
  purpose: "顯示已知比例的完成度（Project 任務完成比例、驗收條件達成數）。",
  semantics: "確定的進度（0–100%）。不確定時間的等待用 Skeleton 或 spinner，不用 Progress。",
  whenToUse: ["Project 卡片的任務完成度", "驗收條件 n／m 達成"],
  whenNotToUse: ["載入中 → Skeleton", "Run 執行中 → RunStatus"],
  rules: ["必須有 label（讀屏）", "預設用 accent；ok 只在 100% 或全部達成時使用"],
  variants: [
    { name: "accent", meaning: "預設" },
    { name: "ok", meaning: "已完成" },
    { name: "info", meaning: "執行中的工作量" },
  ],
  props: defineProps<ProgressProps>(
    {
      value: { type: "number", default: 58, description: "0–100" },
      label: { type: "string", description: "可存取名稱", default: "任務完成度" },
      showValue: { type: "boolean", default: false, description: "顯示百分比" },
      tone: { enum: ["accent", "ok", "info"], default: "accent", description: "顏色" },
    },
    ["value", "label"],
  ),
  tokens: ["color.accent", "color.ok", "color.info", "color.hover", "color.ink2", "radius.full", "motion.normal"],
  a11y: ["role=progressbar 搭配 aria-valuenow／min／max 與 aria-label"],
  responsive: ["撐滿容器寬度"],
  zones: ["stage", "inspector"],
  related: ["pactui.card", "pactui.run-status"],
  examples: [{ title: "Project 完成度", code: `<Progress value={58} label="任務完成度" showValue />` }],
};
