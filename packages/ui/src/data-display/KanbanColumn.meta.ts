import { defineProps, type ComponentMeta } from "../meta/schema";
import type { KanbanColumnProps } from "./KanbanColumn";

export const meta: ComponentMeta = {
  id: "pactui.kanban-column",
  name: "KanbanColumn",
  category: "data-display",
  status: "stable",
  purpose: "看板的一欄：同一狀態的任務卡集合，也是拖拉的放置區。",
  semantics: "欄＝任務狀態（TASK_BOARD_COLUMNS：待辦、進行中、受阻、審查中、完成）。放入另一欄＝要求轉移狀態，可能被拒（canTransition）。",
  whenToUse: ["PM 看板（pactui.board）", "任何依狀態分欄的集合"],
  whenNotToUse: ["一般分組清單 → SectionHeader＋ListItem", "表格資料 → Table"],
  rules: [
    "欄順序依 TASK_BOARD_COLUMNS，不自行增減狀態",
    "拖到不允許的欄時顯示 dropRejected；放開後卡片回原位並在原處說明原因（F-23 AC-2）",
    "欄顏色點來自 color.task.*，不要自訂顏色",
    "手機上一次顯示一欄，以分段控制或左右滑動切換",
  ],
  variants: [
    { name: "default", meaning: "surface2 底" },
    { name: "dropActive", meaning: "可放置：邊框與底色帶狀態色" },
    { name: "dropRejected", meaning: "不允許的轉移：虛線 danger 邊框" },
    { name: "empty", meaning: "沒有任務時的虛線佔位" },
  ],
  props: defineProps<KanbanColumnProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "欄名", default: "進行中" },
      status: { enum: ["todo", "in_progress", "blocked", "in_review", "done", "cancelled"], default: "in_progress", description: "狀態（決定顏色點）" },
      count: { type: "number", default: 2, description: "任務數" },
      action: { "x-ts": "ReactNode", description: "欄標頭動作" },
      footer: { "x-ts": "ReactNode", description: "欄底部（新增任務）" },
      dropActive: { type: "boolean", default: false, description: "拖拉中且可放置" },
      dropRejected: { type: "boolean", default: false, description: "拖拉中但不允許" },
      emptyLabel: { type: "string", "x-ts": "ReactNode", description: "空欄文字" },
      listRef: { "x-ts": "Ref<HTMLDivElement>", description: "卡片清單（放置區）的 ref" },
    },
    ["title"],
  ),
  tokens: ["color.surface2", "color.line", "color.ink", "color.ink2", "color.danger", "color.task.todo", "color.task.inProgress", "color.task.blocked", "color.task.inReview", "color.task.done", "color.task.cancelled", "radius.md", "radius.sm", "motion.fast"],
  a11y: ["<section> 以欄名為標題（h3）", "拖拉需提供鍵盤替代（dnd-kit KeyboardSensor 或卡片的「移到…」）", "拖拉結果以 aria-live 宣告"],
  responsive: ["桌面並排；≤ 640px 一次一欄（85–100% 寬）並可左右滑動"],
  zones: ["stage"],
  related: ["pactui.task-card", "pactui.badge"],
  examples: [
    {
      title: "看板欄",
      code: `<KanbanColumn title="進行中" status="in_progress" count={tasks.length}>
  {tasks.map((t) => <TaskCard key={t.id} number={t.number} title={t.title} />)}
</KanbanColumn>`,
    },
  ],
};
