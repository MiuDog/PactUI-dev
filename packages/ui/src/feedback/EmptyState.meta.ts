import { defineProps, type ComponentMeta } from "../meta/schema";
import type { EmptyStateProps } from "./EmptyState";

export const meta: ComponentMeta = {
  id: "pactui.empty-state",
  name: "EmptyState",
  category: "feedback",
  status: "stable",
  purpose: "區域沒有資料時，說明為什麼空、下一步做什麼。",
  semantics: "「空」是正常狀態，不是錯誤；一定附上下一步（建立第一個、調整篩選）。",
  whenToUse: ["沒有 Project、沒有任務、篩選後無結果", "功能尚未提供（「M2 起提供」）", "inspector 沒有選中對象"],
  whenNotToUse: ["載入中 → Skeleton", "請求失敗 → ErrorState", "離線 → OfflineBanner"],
  rules: ["每個區域都要有空狀態畫面（design-guidelines §7）", "標題說事實，描述說原因，action 給一個下一步", "action 最多一個 primary"],
  variants: [
    { name: "md", meaning: "stage 主內容" },
    { name: "sm", meaning: "sidebar、inspector、看板欄等小區域" },
  ],
  props: defineProps<EmptyStateProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "還沒有任務" },
      description: { type: "string", "x-ts": "ReactNode", description: "原因與說明", default: "建立第一個任務，或在聊天中把訊息轉成任務。" },
      icon: { "x-ts": "ReactNode", description: "圖示" },
      action: { "x-ts": "ReactNode", description: "下一步（通常一個 Button）" },
      size: { enum: ["sm", "md"], default: "md", description: "尺寸" },
    },
    ["title"],
  ),
  tokens: ["color.ink", "color.ink2", "color.surface2", "radius.md", "font.ui"],
  a11y: ["純文字結構，標題可被讀屏讀到", "action 為一般按鈕，可用鍵盤操作"],
  responsive: ["置中、最大寬 420px；小區域用 sm"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.skeleton", "pactui.error-state", "pactui.offline-banner"],
  examples: [{ title: "沒有任務", code: `<EmptyState icon={<ListTodo />} title="還沒有任務" description="建立第一個任務。" action={<Button variant="primary">＋ 任務</Button>} />` }],
};
