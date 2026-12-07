import { defineProps, type ComponentMeta } from "../meta/schema";
import type { PresenceDotsProps } from "./PresenceDots";

export const meta: ComponentMeta = {
  id: "pactui.presence-dots",
  name: "PresenceDots",
  category: "collaboration",
  status: "stable",
  purpose: "顯示此刻還有誰（人或 Worker）在看同一個 Project、任務或文件。",
  semantics: "即時在線狀態（WS presence）。綠點＝活躍，灰點＝閒置。只表示「在看」，不表示權限。",
  whenToUse: ["stage 標頭右側（同一畫面還有誰）", "任務詳情（還有誰在編輯）"],
  whenNotToUse: ["指派人 → TaskCard 的 assignee", "成員清單 → ListItem＋Avatar"],
  rules: ["最多顯示 3 個頭像，其餘用 +N", "人圓形、Worker 方形（沿用 Avatar）", "不要放在 stage 標頭最右側（那是 inspector 鍵）"],
  variants: [
    { name: "xs", meaning: "20px，標頭與卡片" },
    { name: "sm", meaning: "24px" },
  ],
  props: defineProps<PresenceDotsProps>(
    {
      users: { type: "array", "x-ts": "PresenceUser[]", description: "{ id, name, kind?, src?, idle? }[]" },
      max: { type: "number", default: 3, description: "顯示的頭像數" },
      size: { enum: ["xs", "sm"], default: "xs", description: "尺寸" },
    },
    ["users"],
  ),
  tokens: ["color.ok", "color.ink2", "color.bg", "color.surface2", "color.accent", "radius.full", "radius.sm"],
  a11y: ["整體 role=img，aria-label 列出人數與名字"],
  responsive: ["手機上可只顯示 +N"],
  zones: ["stage", "inspector"],
  related: ["pactui.avatar", "pactui.stage-header"],
  examples: [{ title: "標頭", code: `<PresenceDots users={[{ id: "u1", name: "chiayu" }, { id: "w1", name: "PM Worker", kind: "worker" }]} />` }],
};
