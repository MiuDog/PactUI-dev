import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ModalProps } from "./Modal";

export const meta: ComponentMeta = {
  id: "pactui.modal",
  name: "Modal",
  category: "shell",
  status: "stable",
  purpose: "畫面中央彈出的視窗，處理暫時性的次要工作（建立表單、配對、新增模組、匯入）。",
  semantics: "暫時離開主要流程的視窗；關閉後回到原處。手機上自動改為底部抽屜。不是核准機制。",
  whenToUse: ["建立／編輯表單（新任務、新專案、新執行）", "設定類的次要面板（配對 runner、新增模組、匯入）", "原本從右側滑出的面板"],
  whenNotToUse: [
    "核准或確認對外動作 → DecisionCard（套件不得自建確認對話框）",
    "對象詳情 → Inspector",
    "需要邊看主畫面邊調整（例如 theme 即時編輯）→ Drawer modal={false}",
    "快速跳轉與指令 → CommandPalette",
  ],
  rules: ["title 必填（可存取名稱）", "footer 放動作，最多一個 primary", "Esc 與點遮罩可關閉", "不要在 Modal 裡再開 Modal 或 Drawer"],
  variants: [
    { name: "sm", meaning: "420px，簡短表單" },
    { name: "md", meaning: "560px（預設）" },
    { name: "lg", meaning: "760px，內容較多的面板" },
  ],
  props: defineProps<ModalProps>(
    {
      open: { type: "boolean", description: "受控開關" },
      onOpenChange: { "x-ts": "(open: boolean) => void", description: "開關變更" },
      trigger: { "x-ts": "ReactElement", description: "觸發元素" },
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "新任務" },
      description: { type: "string", "x-ts": "ReactNode", description: "說明" },
      size: { enum: ["sm", "md", "lg"], default: "md", description: "寬度" },
      footer: { "x-ts": "ReactNode", description: "底部動作" },
      children: { "x-ts": "ReactNode", description: "內容" },
      container: { "x-ts": "HTMLElement | null", description: "Portal 容器" },
    },
    ["title", "children"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.hover", "color.scrim", "radius.lg", "radius.sm", "motion.normal", "color.shadow"],
  a11y: ["Radix Dialog：role=dialog、aria-modal、焦點鎖定、Esc 關閉並還原焦點", "Dialog.Title 提供名稱，description 提供說明"],
  responsive: ["寬度不超過視窗減 32px", "≤ 640px 視窗改為底部抽屜，高度上限 85dvh"],
  zones: ["stage"],
  related: ["pactui.drawer", "pactui.decision-card", "pactui.command-palette"],
  examples: [
    {
      title: "建立任務",
      code: `<Modal title="新任務" open={open} onOpenChange={setOpen} footer={<Button variant="primary">建立</Button>}>…</Modal>`,
    },
  ],
};
