import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ErrorStateProps } from "./ErrorState";

export const meta: ComponentMeta = {
  id: "pactui.error-state",
  name: "ErrorState",
  category: "feedback",
  status: "stable",
  purpose: "區域內容載入失敗時，說明發生什麼事並提供重試。",
  semantics: "可恢復的錯誤：保留區域框架，只把內容換成錯誤說明與重試鍵；其他區域照常運作。",
  whenToUse: ["API 請求失敗（5xx、逾時）", "外掛區域當掉（顯示錯誤卡與停用鍵）"],
  whenNotToUse: ["沒有資料 → EmptyState", "整個連線中斷 → OfflineBanner", "表單欄位錯誤 → TextField error", "一次性操作失敗 → Toast"],
  rules: ["只影響出錯的區域，不要整頁錯誤", "標題說發生什麼，描述說使用者能做什麼", "可重試時一定提供 onRetry；技術細節放 details"],
  variants: [
    { name: "md", meaning: "stage" },
    { name: "sm", meaning: "sidebar、inspector" },
  ],
  props: defineProps<ErrorStateProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "無法載入任務" },
      description: { type: "string", "x-ts": "ReactNode", description: "說明", default: "伺服器暫時沒有回應，請稍後再試。" },
      onRetry: { "x-ts": "() => void", description: "提供時顯示重試鍵" },
      retryLabel: { type: "string", description: "重試鍵文字" },
      retrying: { type: "boolean", default: false, description: "重試中" },
      details: { type: "string", description: "技術細節（錯誤碼、requestId）" },
      size: { enum: ["sm", "md"], default: "md", description: "尺寸" },
    },
    ["title"],
  ),
  tokens: ["color.danger", "color.surface", "color.surface2", "color.ink", "color.ink2", "radius.md", "radius.sm"],
  a11y: ["role=alert，出現時讀屏會宣告", "重試鍵為一般按鈕；重試中設 aria-busy"],
  responsive: ["置中、最大寬 420px"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.empty-state", "pactui.offline-banner", "pactui.toast"],
  examples: [{ title: "重試", code: `<ErrorState title="無法載入任務" description="伺服器暫時沒有回應。" onRetry={refetch} />` }],
};
