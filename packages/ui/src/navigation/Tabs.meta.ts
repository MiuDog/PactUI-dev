import { defineProps, type ComponentMeta } from "../meta/schema";
import type { TabsProps } from "./Tabs";

export const meta: ComponentMeta = {
  id: "pactui.tabs",
  name: "Tabs",
  category: "navigation",
  status: "stable",
  purpose: "在同一區域內切換幾個平行的檢視（inspector 的白板／詳情、對話／任務／檔案）。",
  semantics: "切換同一對象的不同面向，不換對象、不換功能、不跳頁。",
  whenToUse: ["inspector 的分頁（白板固定第一個，其次是詳情）", "stage 標頭下的檢視切換", "手機看板的欄切換（segmented）"],
  whenNotToUse: ["換對象 → 左 sidebar 的 ListItem", "換功能 → RailItem", "4 個以上且需要保留值的選項 → Select"],
  rules: ["分頁標題 ≤ 6 個中文字（inspector 分頁）", "segmented 用於 2–5 個短選項；underline 用於頁面段落", "選中 stage 內的對象時，殼層自動切到「詳情」分頁"],
  variants: [
    { name: "segmented", meaning: "膠囊式切換器，選中項目為白底" },
    { name: "underline", meaning: "底線式分頁" },
  ],
  props: defineProps<TabsProps>(
    {
      items: { type: "array", "x-ts": "TabItem[]", description: "{ value, label, count?, disabled?, content? }[]" },
      value: { type: "string", description: "受控值" },
      defaultValue: { type: "string", description: "非受控初始值" },
      onValueChange: { "x-ts": "(value: string) => void", description: "切換" },
      variant: { enum: ["segmented", "underline"], default: "segmented", description: "外觀" },
      label: { type: "string", description: "分頁清單的可存取名稱", default: "檢視" },
      fullWidth: { type: "boolean", default: false, description: "平均撐滿寬度" },
    },
    ["items", "label"],
  ),
  tokens: ["color.surface", "color.surface2", "color.hover", "color.ink", "color.ink2", "color.line", "radius.sm", "radius.full", "font.ui", "motion.fast", "color.shadow"],
  a11y: ["Radix Tabs：role=tablist／tab／tabpanel", "← → 切換、Home／End 到頭尾", "tablist 需有 label"],
  responsive: ["超出寬度時水平捲動", "觸控裝置高度 44px"],
  zones: ["stage", "inspector"],
  related: ["pactui.inspector", "pactui.select"],
  examples: [
    {
      title: "inspector 分頁",
      code: `<Tabs label="inspector" items={[{ value: "board", label: "白板" }, { value: "detail", label: "詳情" }]} value={tab} onValueChange={setTab} />`,
    },
  ],
};
