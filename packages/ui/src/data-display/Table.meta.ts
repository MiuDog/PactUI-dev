import { defineProps, type ComponentMeta } from "../meta/schema";
import type { TableProps } from "./Table";

export const meta: ComponentMeta = {
  id: "pactui.table",
  name: "Table",
  category: "data-display",
  status: "stable",
  purpose: "多欄位的同類資料（觸發器、執行環境、成員、token）。",
  semantics: "每列一個對象、每欄一個屬性。點列＝在 inspector 顯示該對象（不跳頁）。",
  whenToUse: ["設定頁的資源清單", "需要比較多個屬性的資料"],
  whenNotToUse: ["依狀態分組的任務 → KanbanColumn", "左 sidebar 的對象清單 → ListItem", "只有一兩個屬性 → 清單"],
  rules: ["必須有 caption（可視覺隱藏）", "窄容器隱藏次要欄（hideOnNarrow）或水平捲動，不要擠壓", "列可點時要能用鍵盤（Enter）", "沒有資料時用 EmptyState 並給下一步"],
  variants: [
    { name: "comfortable", meaning: "預設列高" },
    { name: "compact", meaning: "密集列高" },
    { name: "clickable", meaning: "提供 onRowClick 時列可選取" },
  ],
  props: defineProps<TableProps<unknown>>(
    {
      columns: { type: "array", "x-ts": "TableColumn<T>[]", description: "{ key, header, render?, align?, width?, hideOnNarrow? }[]" },
      rows: { type: "array", "x-ts": "T[]", description: "資料列" },
      rowKey: { "x-ts": "(row: T) => string", description: "每列唯一鍵" },
      caption: { type: "string", description: "表格標題（讀屏）", default: "觸發器" },
      showCaption: { type: "boolean", default: false, description: "顯示標題" },
      onRowClick: { "x-ts": "(row: T) => void", description: "點列（在 inspector 顯示）" },
      selectedKey: { type: "string", description: "選中的列" },
      empty: { "x-ts": "ReactNode", description: "沒有資料時顯示（EmptyState）" },
      density: { enum: ["comfortable", "compact"], default: "comfortable", description: "列高" },
    },
    ["columns", "rows", "rowKey", "caption"],
  ),
  tokens: ["color.ink", "color.ink2", "color.line", "color.hover", "color.focus", "font.ui"],
  a11y: ["<caption> 與 th scope=col", "可點列 tabIndex=0、Enter／Space 觸發、aria-selected"],
  responsive: ["容器 ≤ 640px 隱藏 hideOnNarrow 欄，其餘水平捲動"],
  zones: ["stage"],
  related: ["pactui.empty-state", "pactui.list-item"],
  examples: [
    {
      title: "觸發器",
      code: `<Table caption="觸發器" rows={triggers} rowKey={(t) => t.id}
  columns={[{ key: "name", header: "名稱" }, { key: "next", header: "下次", hideOnNarrow: true }]}
  onRowClick={(t) => select(t.id)} />`,
    },
  ],
};
