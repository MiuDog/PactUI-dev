import { defineProps, type ComponentMeta } from "../meta/schema";
import type { StageHeaderProps } from "./StageHeader";

export const meta: ComponentMeta = {
  id: "pactui.stage-header",
  name: "StageHeader",
  category: "shell",
  status: "stable",
  purpose: "stage 頂端 60px 標頭：麵包屑、標題、動作，以及殼層固定的 inspector 切換鍵。",
  semantics: "說明「我正在做什麼」並放這個畫面的動作。最右側的 inspector 鍵屬於殼層；窄版時左側出現開啟 sidebar 的選單鍵。",
  whenToUse: ["每個 stage 的頂端"],
  whenNotToUse: ["卡片標題 → Card", "sidebar 標題 → Sidebar title"],
  rules: [
    "主要動作最多一個 Button variant=primary",
    "最右側固定是殼層的切換 inspector 鍵（由元件自動加入），套件不要在那裡放東西",
    "麵包屑 color.ink2、0.82em；標題 1.12em",
    "手機上動作改為圖示或收進 Menu，避免換行過多",
  ],
  variants: [
    { name: "default", meaning: "麵包屑＋標題＋動作" },
    { name: "narrow", meaning: "≤ 900px 左側出現選單鍵" },
  ],
  props: defineProps<StageHeaderProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "標題", default: "看板" },
      breadcrumb: { "x-ts": "ReactNode", description: "<Breadcrumb>" },
      actions: { "x-ts": "ReactNode", description: "動作（最多一個 primary）" },
      meta: { "x-ts": "ReactNode", description: "標題後的附加資訊（PresenceDots、RunStatus）" },
      inspectorToggle: { type: "boolean", default: true, description: "顯示殼層的 inspector 切換鍵" },
    },
    ["title"],
  ),
  tokens: ["color.bg", "color.line", "color.ink", "color.ink2", "font.ui", "density"],
  a11y: ["標題為 h1（每個 stage 一個）", "選單鍵 aria-expanded；inspector 鍵 aria-pressed 表示是否顯示"],
  responsive: ["≤ 640px 不換行、隱藏 meta；動作應精簡"],
  zones: ["stage"],
  related: ["pactui.breadcrumb", "pactui.button", "pactui.shell", "pactui.presence-dots"],
  examples: [
    {
      title: "看板標頭",
      code: `<StageHeader breadcrumb={<Breadcrumb items={[{ label: "新版結帳流程" }]} />} title="看板"
  actions={<Button variant="primary" icon={<Plus />}>任務</Button>} />`,
    },
  ],
};
