import { defineProps, type ComponentMeta } from "../meta/schema";
import type { InspectorProps } from "./Inspector";

export const meta: ComponentMeta = {
  id: "pactui.inspector",
  name: "Inspector",
  category: "shell",
  status: "stable",
  purpose: "右側 inspector 的內容框架：分頁或標題、關閉鍵、卡片群組。",
  semantics: "回答「選中的東西細節是什麼？」。選中 stage 內的對象時顯示它的詳情（不跳頁）。Project 裝了白板模組時，第一個分頁固定是白板。",
  whenToUse: ["任務詳情、Run 上下文、討論串、事件流"],
  whenNotToUse: ["唯一的主要動作 → 放 stage", "主要工作畫面 → stage"],
  rules: [
    "內容由上到下：對象名稱 → 狀態列 → 卡片群組，每張卡片一個主題",
    "分頁順序：白板（裝了白板模組時固定第一）→ 套件的詳情 → 面板套件的分頁",
    "分頁標題 ≤ 6 個中文字",
    "必須能被關閉而不影響主要操作",
    "沒有選中對象時顯示 EmptyState（例如「點一張卡片看詳情」）",
  ],
  variants: [
    { name: "title", meaning: "單一內容（預設標題「詳情」）" },
    { name: "tabs", meaning: "多個分頁（segmented）" },
  ],
  props: defineProps<InspectorProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "無分頁時的標題（預設「詳情」）" },
      tabs: { type: "array", "x-ts": "InspectorTab[]", description: "{ id, label, content }[]" },
      value: { type: "string", description: "目前分頁" },
      onValueChange: { "x-ts": "(id: string) => void", description: "切換分頁" },
      children: { "x-ts": "ReactNode", description: "無分頁時的內容" },
      hideClose: { type: "boolean", default: false, description: "隱藏關閉鍵" },
    },
    [],
  ),
  tokens: ["color.surface", "color.surface2", "color.ink", "color.ink2", "color.line", "radius.sm", "font.ui"],
  a11y: ["分頁為 Radix Tabs（← → 切換）", "關閉鍵有 aria-label；浮層時 Esc 關閉（Shell）"],
  responsive: ["901–1180px 為右側浮層；≤ 640px 為底部抽屜（約 72% 高）"],
  zones: ["inspector"],
  related: ["pactui.shell", "pactui.card", "pactui.tabs"],
  examples: [
    {
      title: "任務詳情",
      code: `<Inspector>
  <Breadcrumb items={[{ label: "任務" }]} />
  <h2>單頁結帳表單</h2>
  <Card title="驗收條件">…</Card>
</Inspector>`,
    },
  ],
};
