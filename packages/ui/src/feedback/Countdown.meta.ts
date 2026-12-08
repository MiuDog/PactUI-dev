import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CountdownProps } from "./Countdown";

export const meta: ComponentMeta = {
  id: "pactui.countdown",
  name: "Countdown",
  category: "feedback",
  status: "draft",
  purpose: "顯示距離期限還剩多少時間（一次性配對碼、Decision 逾時），每秒更新，到期時呼叫 onExpire。",
  semantics: "剩餘時間低於 warnBelow 秒轉為 warn；到期後顯示「已逾時」（danger）並只呼叫一次 onExpire。時間以 mm:ss（超過一小時為 h:mm:ss）顯示。",
  whenToUse: ["Host Runner 配對碼的 10 分鐘有效期（F-22 AC-1）", "有逾時設定的 Decision（F-09 AC-5）"],
  whenNotToUse: ["相對時間（3 分鐘前）→ 一般文字", "進度 → Progress"],
  rules: [
    "到期後相關動作要停用或提供重新產生，不要讓使用者拿過期的代碼操作",
    "接近到期轉 warn、到期轉 danger；顏色之外一定有文字",
  ],
  variants: [
    { name: "normal", meaning: "時間充足" },
    { name: "warn", meaning: "低於 warnBelow 秒" },
    { name: "expired", meaning: "已到期" },
  ],
  props: defineProps<CountdownProps>(
    {
      until: { type: "string", "x-ts": "string | Date | number", description: "期限（ISO、Date 或 epoch ms）", default: "2099-01-01T00:00:00.000Z" },
      onExpire: { "x-ts": "() => void", description: "到期時呼叫一次" },
      label: { type: "string", description: "時間前的文字（預設「剩餘」）" },
      expiredLabel: { type: "string", description: "到期後的文字（預設「已逾時」）" },
      warnBelow: { type: "number", default: 60, description: "低於幾秒轉為 warn" },
    },
    ["until"],
  ),
  tokens: ["color.ink", "color.ink2", "color.warn", "color.danger", "font.ui"],
  a11y: ["role=timer（不主動朗讀每秒變化）", "到期狀態以文字表達，不只靠顏色"],
  responsive: ["不換行"],
  zones: ["stage", "inspector"],
  related: ["pactui.copy-field", "pactui.decision-card"],
  examples: [{ title: "配對碼有效期", code: `<Countdown until={pairing.expiresAt} onExpire={() => setExpired(true)} />` }],
};
