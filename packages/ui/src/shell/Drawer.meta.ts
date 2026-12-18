import { defineProps, type ComponentMeta } from "../meta/schema";
import type { DrawerProps } from "./Drawer";

export const meta: ComponentMeta = {
  id: "pactui.drawer",
  name: "Drawer",
  category: "shell",
  status: "stable",
  purpose: "從邊緣滑出的面板，處理暫時性的次要工作（建立表單、篩選、theme 編輯）。",
  semantics: "暫時離開主要流程的面板；關閉後回到原處。不是核准機制。",
  whenToUse: ["需要邊看主畫面邊調整的面板（catalog 的 theme 編輯器，modal={false}）", "手機的「更多」選單（side=bottom）"],
  whenNotToUse: [
    "核准或確認對外動作 → DecisionCard（套件不得自建確認對話框）",
    "建立／編輯表單、設定類次要面板 → Modal（置中彈出）",
    "對象詳情 → Inspector",
    "Shell 的 sidebar／inspector 浮層 → 由 Shell 自動處理",
  ],
  rules: ["title 必填（可存取名稱）", "footer 放動作，最多一個 primary", "Esc 與點遮罩可關閉", "不要在 Drawer 裡再開 Drawer"],
  variants: [
    { name: "right", meaning: "右側（預設）" },
    { name: "left", meaning: "左側" },
    { name: "bottom", meaning: "底部抽屜（手機）" },
  ],
  props: defineProps<DrawerProps>(
    {
      open: { type: "boolean", description: "受控開關" },
      onOpenChange: { "x-ts": "(open: boolean) => void", description: "開關變更" },
      trigger: { "x-ts": "ReactElement", description: "觸發元素" },
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "編輯 theme" },
      description: { type: "string", "x-ts": "ReactNode", description: "說明" },
      side: { enum: ["right", "left", "bottom"], default: "right", description: "滑出方向" },
      width: { type: "string", description: "左右抽屜寬度" },
      footer: { "x-ts": "ReactNode", description: "底部動作" },
      children: { "x-ts": "ReactNode", description: "內容" },
      container: { "x-ts": "HTMLElement | null", description: "Portal 容器" },
      modal: { type: "boolean", default: true, description: "強制回應（有遮罩、鎖定背景）" },
    },
    ["title", "children"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.hover", "color.scrim", "radius.lg", "radius.sm", "motion.normal", "color.shadow"],
  a11y: ["Radix Dialog：role=dialog、焦點鎖定、Esc 關閉並還原焦點", "Dialog.Title 提供名稱，description 提供說明"],
  responsive: ["左右抽屜最寬 92vw；手機建議 side=bottom"],
  zones: ["stage"],
  related: ["pactui.shell", "pactui.decision-card"],
  examples: [{ title: "建立任務（手機）", code: `<Drawer side="bottom" title="新任務" open={open} onOpenChange={setOpen} footer={<Button variant="primary">建立</Button>}>…</Drawer>` }],
};
