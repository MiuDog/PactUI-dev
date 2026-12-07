import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ToastProps } from "./Toast";

export const meta: ComponentMeta = {
  id: "pactui.toast",
  name: "Toast",
  category: "feedback",
  status: "stable",
  purpose: "一次性操作的短暫回饋（已儲存、建立失敗、可復原）。",
  semantics: "通知剛剛發生的事，會自動消失；重要且需要處理的事不能只靠 Toast（改用 Decision 或 ErrorState）。",
  whenToUse: ["操作成功或失敗的回饋", "提供「復原」的機會"],
  whenNotToUse: ["需要人決定的事 → DecisionCard（Decision）", "區域載入失敗 → ErrorState", "持續性的狀態（離線） → OfflineBanner", "確認對話框 → 不要自建，對外動作走 Decision"],
  rules: ["透過 <ToastProvider> 與 useToast().show() 使用", "標題一句話；最多一個 action", "tone 沿用固定語意：ok 完成、warn 待決、danger 失敗、info 執行中", "不得用 Toast 取代 alert/confirm 做決策"],
  variants: [
    { name: "neutral", meaning: "一般訊息" },
    { name: "ok", meaning: "完成" },
    { name: "warn", meaning: "需要注意" },
    { name: "danger", meaning: "失敗（停留較久）" },
    { name: "info", meaning: "進行中" },
  ],
  props: defineProps<ToastProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "已建立任務 #53" },
      description: { type: "string", "x-ts": "ReactNode", description: "說明" },
      tone: { enum: ["neutral", "ok", "warn", "danger", "info"], default: "neutral", description: "語意" },
      action: { type: "object", "x-ts": "{ label: string; onClick: () => void }", description: "一個動作（例如復原）" },
      onDismiss: { "x-ts": "() => void", description: "關閉" },
    },
    ["title"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.hover", "color.ok", "color.warn", "color.danger", "color.info", "radius.md", "radius.sm", "motion.normal", "color.shadow"],
  a11y: ["堆疊為 role=status＋aria-live=polite", "關閉鍵有 aria-label", "danger 預設停留 8 秒，其餘 5 秒"],
  responsive: ["桌面右下；手機撐滿寬度並避開底部分頁"],
  zones: ["stage"],
  related: ["pactui.error-state", "pactui.offline-banner", "pactui.decision-card"],
  examples: [{ title: "成功回饋", code: `const toast = useToast();\ntoast.show({ title: "已建立任務 #53", tone: "ok" });` }],
};
