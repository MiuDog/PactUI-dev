import { defineProps, type ComponentMeta } from "../meta/schema";
import type { OfflineBannerProps } from "./OfflineBanner";

export const meta: ComponentMeta = {
  id: "pactui.offline-banner",
  name: "OfflineBanner",
  category: "feedback",
  status: "stable",
  purpose: "連線中斷或依賴（Host Runner、執行環境）不可用時，在區域頂端持續標示並說明原因。",
  semantics: "danger＝離線（語意固定）；reconnecting 用 warn。畫面繼續顯示最後同步的資料，相關動作停用。",
  whenToUse: ["瀏覽器離線或即時連線中斷（F-29 AC-2）", "Host Runner 或環境離線時的 stage 頂端"],
  whenNotToUse: ["單次請求失敗 → ErrorState 或 Toast", "沒有資料 → EmptyState"],
  rules: ["每個區域都要處理離線（design-guidelines §7）：顯示原因並停用相關動作", "保留最後同步的資料，不要清空畫面", "恢復後自動消失"],
  variants: [
    { name: "offline", meaning: "離線（danger）" },
    { name: "reconnecting", meaning: "重新連線中（warn）" },
    { name: "unavailable", meaning: "依賴不可用（danger），訊息需說明是哪個資源" },
  ],
  props: defineProps<OfflineBannerProps>(
    {
      kind: { enum: ["offline", "reconnecting", "unavailable"], default: "offline", description: "類型" },
      message: { type: "string", "x-ts": "ReactNode", description: "原因與影響" },
      onRetry: { "x-ts": "() => void", description: "提供時顯示重試鍵" },
      retryLabel: { type: "string", description: "重試鍵文字" },
    },
    [],
  ),
  tokens: ["color.danger", "color.warn", "color.surface", "color.line", "radius.sm"],
  a11y: ["role=status＋aria-live=polite，狀態變化會被宣告", "不只靠顏色：有圖示與文字"],
  responsive: ["撐滿區域寬度，文字可換行"],
  zones: ["stage", "sidebar", "inspector"],
  related: ["pactui.error-state", "pactui.toast"],
  examples: [
    { title: "離線", code: `<OfflineBanner />` },
    { title: "Runner 離線", code: `<OfflineBanner kind="unavailable" message="lab-gpu-01 離線，開始 Run 已停用" onRetry={recheck} />` },
  ],
};
