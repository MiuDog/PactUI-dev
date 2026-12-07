import { defineProps, type ComponentMeta } from "../meta/schema";
import type { TaskCardProps } from "./TaskCard";

export const meta: ComponentMeta = {
  id: "pactui.task-card",
  name: "TaskCard",
  category: "data-display",
  status: "stable",
  purpose: "看板上的一個任務：編號、標題、標籤、指派人與狀態徽章。",
  semantics: "點卡片＝在 inspector 打開 Task 詳情（stage 保持看板，不跳頁）。拖到別欄＝要求轉移狀態；被拒時卡片回原位並以 error 在原處說明原因。",
  whenToUse: ["KanbanColumn 中的任務", "任何以卡片呈現任務的清單"],
  whenNotToUse: ["通用內容區塊 → Card", "待決事項 → DecisionCard"],
  rules: [
    "點擊或 Enter 打開 inspector 的詳情，不換頁（design-guidelines §1.1）",
    "指派人用 Avatar：人圓形、Worker 方形",
    "徽章只放狀態（Run 執行中＝info、待決＝warn），用 Badge",
    "被拒的轉移以 error 顯示原因，數秒後自動消失或下次操作時清除",
    "realtime 更新以 flash 短暫高亮，遵守 prefers-reduced-motion",
  ],
  variants: [
    { name: "default", meaning: "一般" },
    { name: "selected", meaning: "目前在 inspector 顯示" },
    { name: "dragging／overlay", meaning: "拖拉中的原位佔位與跟隨游標的複本" },
    { name: "error", meaning: "被拒的轉移，在原處說明原因" },
  ],
  props: defineProps<TaskCardProps>(
    {
      number: { type: "number", default: 12, description: "Project 內的任務編號" },
      title: { type: "string", description: "標題", default: "單頁結帳表單" },
      assignee: { type: "object", "x-ts": "{ kind: 'person' | 'worker'; name: string } | null", description: "指派人" },
      labels: { type: "array", items: { type: "string" }, description: "標籤" },
      badges: { "x-ts": "ReactNode", description: "狀態徽章" },
      selected: { type: "boolean", default: false, description: "選中" },
      dragging: { type: "boolean", default: false, description: "拖拉中（原位）" },
      overlay: { type: "boolean", default: false, description: "拖拉複本" },
      error: { type: "string", "x-ts": "ReactNode", description: "被拒原因（F-23 AC-2）" },
      flash: { type: "boolean", default: false, description: "realtime 更新高亮" },
    },
    ["number", "title"],
  ),
  tokens: ["color.surface", "color.surface2", "color.ink", "color.ink2", "color.line", "color.accent", "color.focus", "color.danger", "color.info", "radius.sm", "radius.full", "motion.fast", "motion.normal", "color.shadow"],
  a11y: ["role=button、tabIndex=0、aria-pressed＝selected；Enter 打開詳情", "拖拉的鍵盤操作：Space 開始、方向鍵移動、Space 放下、Esc 取消（dnd-kit）", "error 以 role=alert 宣告"],
  responsive: ["寬度隨欄；手機欄寬 85–100%", "觸控時長按開始拖拉，避免與捲動衝突"],
  zones: ["stage"],
  related: ["pactui.kanban-column", "pactui.avatar", "pactui.badge", "pactui.inspector"],
  examples: [
    {
      title: "執行中的任務",
      code: `<TaskCard number={12} title="單頁結帳表單" assignee={{ kind: "worker", name: "前端開發 Worker" }}
  labels={["frontend"]} badges={<Badge tone="info">Run 執行中</Badge>} onClick={() => open(t.id)} />`,
    },
    { title: "被拒的轉移", code: `<TaskCard number={7} title="運費規則" error="無法從「待辦」直接移到「完成」" />` },
  ],
};
