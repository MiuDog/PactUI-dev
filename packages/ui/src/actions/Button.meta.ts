import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ButtonProps } from "./Button";

export const meta: ComponentMeta = {
  id: "pactui.button",
  name: "Button",
  category: "actions",
  status: "stable",
  purpose: "觸發一個動作（送出、建立、核准、取消）。",
  semantics: "variant 表示動作的重要性，不表示顏色喜好：primary＝這個區域唯一的主要動作；secondary＝一般動作；ghost＝低強調的次要動作；danger＝破壞性動作（刪除、封存）。",
  whenToUse: [
    "stage 標頭右側的主要動作（例如「＋ 任務」「＋ 新 Project」）",
    "表單送出、對話框確認",
    "卡片內的明確動作（例如「全部待決」）",
  ],
  whenNotToUse: [
    "只有圖示沒有文字 → 用 IconButton（必須有 aria-label）",
    "換頁或導覽到其他區域 → 用 ListItem、RailItem 或連結",
    "回答待決事項（核准、拒絕） → 用 DecisionCard，不要自己排按鈕",
    "對外動作（寄信、發 PR 留言）的確認 → 一律送 Decision，不得自建確認對話框",
  ],
  rules: [
    "每個 stage 標頭最多一個 primary；同一張卡片最多一個 primary",
    "primary 用 color.accent 底、color.accentInk 字，不可改成狀態色",
    "danger 只用於破壞性動作，且不可作為品牌色或強調色",
    "標籤用動詞開頭的短句（「建立任務」），不用全大寫英文",
    "高 32px（density 縮放）；觸控裝置最小 44px",
    "非同步動作用 loading，避免重複送出",
  ],
  variants: [
    { name: "primary", meaning: "區域內唯一的主要動作" },
    { name: "secondary", meaning: "預設；一般動作" },
    { name: "ghost", meaning: "低強調動作，常用在工具列與卡片內" },
    { name: "danger", meaning: "破壞性動作（刪除、封存、停用）" },
  ],
  props: defineProps<ButtonProps>(
    {
      variant: { enum: ["primary", "secondary", "ghost", "danger"], default: "secondary", description: "動作的重要性" },
      size: { enum: ["md", "sm"], default: "md", description: "md＝32px；sm＝28px（表格列、密集工具列）" },
      children: { type: "string", "x-ts": "ReactNode", description: "按鈕文字", default: "建立任務" },
      icon: { "x-ts": "ReactNode", description: "前置圖示（lucide-react）" },
      iconEnd: { "x-ts": "ReactNode", description: "後置圖示" },
      loading: { type: "boolean", default: false, description: "顯示轉圈、停用並設定 aria-busy" },
      disabled: { type: "boolean", default: false, description: "停用" },
      fullWidth: { type: "boolean", default: false, description: "撐滿容器寬度（手機表單）" },
      onClick: { "x-ts": "(e: MouseEvent) => void", description: "點擊處理" },
    },
    [],
  ),
  tokens: ["color.accent", "color.accentInk", "color.surface", "color.hover", "color.ink", "color.ink2", "color.line", "color.danger", "color.focus", "radius.sm", "border.style", "font.ui", "motion.fast", "density"],
  a11y: [
    "原生 <button>，預設 type=\"button\" 避免誤送表單",
    "Enter／Space 觸發；焦點外框來自 color.focus",
    "loading 時設定 aria-busy 並停用",
    "只有圖示時改用 IconButton",
  ],
  responsive: ["觸控裝置（pointer: coarse）最小高度 44px", "手機表單可用 fullWidth"],
  zones: ["sidebar", "stage", "inspector"],
  related: ["pactui.icon-button", "pactui.menu", "pactui.decision-card", "pactui.stage-header"],
  examples: [
    { title: "stage 標頭的主要動作", code: `<Button variant="primary" icon={<Plus />}>任務</Button>` },
    { title: "非同步送出", code: `<Button variant="primary" loading={saving} onClick={save}>儲存</Button>` },
    { title: "破壞性動作", code: `<Button variant="danger" icon={<Archive />}>封存 Project</Button>` },
  ],
};
