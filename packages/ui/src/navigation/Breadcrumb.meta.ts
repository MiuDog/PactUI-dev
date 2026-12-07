import { defineProps, type ComponentMeta } from "../meta/schema";
import type { BreadcrumbProps } from "./Breadcrumb";

export const meta: ComponentMeta = {
  id: "pactui.breadcrumb",
  name: "Breadcrumb",
  category: "navigation",
  status: "stable",
  purpose: "stage 標題上方的所在位置（Team ／ Project ／ 設定）。",
  semantics: "由大到小的路徑；最後一項是目前位置，不可點。",
  whenToUse: ["StageHeader 的 breadcrumb", "inspector 對象名稱上方的類型標示（任務、討論串）"],
  whenNotToUse: ["切換同層檢視 → Tabs", "主要導覽 → Rail 與左 sidebar"],
  rules: ["color.ink2、0.82em（design-guidelines §3.2）", "最多 3 層；過長時截斷中間項", "最後一項是目前位置"],
  variants: [{ name: "default", meaning: "斜線分隔" }],
  props: defineProps<BreadcrumbProps>(
    {
      items: { type: "array", "x-ts": "BreadcrumbItem[]", description: "{ label, href?, onClick? }[]" },
    },
    ["items"],
  ),
  tokens: ["color.ink", "color.ink2", "font.ui", "radius.sm"],
  a11y: ["nav aria-label=\"麵包屑\" 包 ol", "最後一項 aria-current=\"page\"", "分隔符 aria-hidden"],
  responsive: ["窄寬度換行；手機可只顯示上一層"],
  zones: ["stage", "inspector"],
  related: ["pactui.stage-header"],
  examples: [{ title: "Project 設定", code: `<Breadcrumb items={[{ label: "新版結帳流程", onClick: openProject }, { label: "設定" }]} />` }],
};
