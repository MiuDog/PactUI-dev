import { defineProps, type ComponentMeta } from "../meta/schema";
import type { AvatarProps } from "./Avatar";

export const meta: ComponentMeta = {
  id: "pactui.avatar",
  name: "Avatar",
  category: "data-display",
  status: "stable",
  purpose: "代表一位成員或一個 Worker。",
  semantics: "形狀即身分：人＝圓形、中性底；Worker＝方形、color.accent 底。使用者一眼分辨誰是人、誰是 agent。",
  whenToUse: ["任務卡的指派人", "訊息與 transcript 的發言者", "清單項目的前置圖示", "在線狀態（PresenceDots）"],
  whenNotToUse: ["一般圖示 → lucide-react 圖示", "Team／Project 標誌 → 用文字縮寫按鈕"],
  rules: ["人一律 kind=person（圓形），Worker 一律 kind=worker（方形 accent 底）", "名字已在旁邊顯示時設 decorative，避免讀屏重複", "沒有圖片時顯示縮寫（中文取第一字，英文取兩個字首）"],
  variants: [
    { name: "person", meaning: "成員：圓形" },
    { name: "worker", meaning: "Worker：方形、accent 底" },
  ],
  props: defineProps<AvatarProps>(
    {
      kind: { enum: ["person", "worker"], default: "person", description: "人或 Worker" },
      name: { type: "string", description: "名稱（縮寫與可存取名稱）", default: "chiayu" },
      src: { type: "string", description: "圖片網址" },
      size: { enum: ["xs", "sm", "md", "lg"], default: "sm", description: "20／24／32／40px" },
      decorative: { type: "boolean", default: false, description: "旁邊已有名字時隱藏於讀屏" },
    },
    ["name"],
  ),
  tokens: ["color.surface2", "color.ink", "color.line", "color.accent", "color.accentInk", "radius.sm", "font.ui"],
  a11y: ["預設 role=img＋aria-label＝名稱", "decorative 時 aria-hidden", "圖片載入失敗時退回縮寫"],
  responsive: ["尺寸固定，不隨容器縮放"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.presence-dots", "pactui.task-card", "pactui.transcript-item"],
  examples: [
    { title: "成員", code: `<Avatar name="chiayu" />` },
    { title: "Worker", code: `<Avatar kind="worker" name="前端開發 Worker" size="xs" decorative />` },
  ],
};
