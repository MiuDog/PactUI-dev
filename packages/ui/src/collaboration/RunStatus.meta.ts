import { defineProps, type ComponentMeta } from "../meta/schema";
import type { RunStatusProps } from "./RunStatus";

export const meta: ComponentMeta = {
  id: "pactui.run-status",
  name: "RunStatus",
  category: "collaboration",
  status: "stable",
  purpose: "顯示一個 Run（agent 執行）的狀態。",
  semantics: "狀態對應固定語意：running＝info（紫色，脈動）、waiting_decision＝warn、completed＝ok、failed＝danger、pending／cancelled＝dim。",
  whenToUse: ["Run 清單、Worker 清單的狀態", "任務卡上的「Run 執行中」", "stage 標頭的目前 Run 狀態"],
  whenNotToUse: ["任務狀態 → KanbanColumn 的欄位與 Badge", "一般狀態詞 → Badge"],
  rules: ["不要自己挑顏色，一律用 RunStatus 對應", "dot 變體必須有可存取名稱（元件已提供）", "running 的脈動遵守 prefers-reduced-motion"],
  variants: [
    { name: "badge", meaning: "膠囊＋文字" },
    { name: "inline", meaning: "點＋文字（清單列）" },
    { name: "dot", meaning: "只有點（sidebar 項目右側）" },
  ],
  props: defineProps<RunStatusProps>(
    {
      status: { enum: ["pending", "running", "waiting_decision", "completed", "failed", "cancelled"], default: "running", description: "Run 狀態" },
      variant: { enum: ["badge", "dot", "inline"], default: "badge", description: "外觀" },
      label: { type: "string", description: "覆寫文字（例如「Run 執行中」）" },
    },
    ["status"],
  ),
  tokens: ["color.ok", "color.warn", "color.danger", "color.info", "color.ink2", "color.surface", "radius.full", "motion.normal"],
  a11y: ["文字表達狀態；dot 變體以 role=img＋aria-label 提供名稱", "脈動在 reduced-motion 下停止"],
  responsive: ["固定尺寸"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.badge", "pactui.task-card", "pactui.transcript-item"],
  examples: [
    { title: "任務卡徽章", code: `<RunStatus status="running" label="Run 執行中" />` },
    { title: "清單右側", code: `<ListItem label="PM Worker" meta={<RunStatus status="waiting_decision" variant="dot" />} />` },
  ],
};
