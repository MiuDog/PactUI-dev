import { defineProps, type ComponentMeta } from "../meta/schema";
import type { SidebarProps } from "./Sidebar";

export const meta: ComponentMeta = {
  id: "pactui.sidebar",
  name: "Sidebar",
  category: "shell",
  status: "stable",
  purpose: "左 sidebar 的內容框架：大標題、搜尋、分組的對象清單。",
  semantics: "回答「我要處理哪個對象？」。選中這裡的項目會改變 stage。",
  whenToUse: ["每個套件的左 sidebar（Project 清單、頻道、Run、Worker、設定分類）"],
  whenNotToUse: ["主要工作畫面 → stage", "對象細節 → Inspector"],
  rules: [
    "標題用 font.display、1.75em（功能名稱或目前對象）",
    "可選搜尋框，接著是分組清單（SectionHeader＋ListItem）",
    "不放大型表單與主要動作按鈕（「新增」放 stage 標頭）",
    "在 320px 寬的抽屜中也要可用",
  ],
  variants: [
    { name: "docked", meaning: "寬版常駐" },
    { name: "overlay", meaning: "≤ 900px 為浮層／抽屜，標題旁出現關閉鍵" },
  ],
  props: defineProps<SidebarProps>(
    {
      title: { type: "string", "x-ts": "ReactNode", description: "大標題", default: "新版結帳流程" },
      actions: { "x-ts": "ReactNode", description: "標題旁的小動作" },
      search: { "x-ts": "ReactNode", description: "<SearchField>" },
      children: { "x-ts": "ReactNode", description: "分組清單" },
      footer: { "x-ts": "ReactNode", description: "底部固定區" },
    },
    ["title", "children"],
  ),
  tokens: ["color.surface2", "color.ink", "color.line", "font.display", "density"],
  a11y: ["標題為 h2", "浮層時由 Shell 提供 dialog 語意、焦點管理與 Esc 關閉"],
  responsive: ["≤ 900px 由 Shell 改為浮層；≤ 640px 為左抽屜（最寬 320px）"],
  zones: ["sidebar"],
  related: ["pactui.shell", "pactui.list-item", "pactui.section-header", "pactui.search-field"],
  examples: [
    {
      title: "看板 sidebar",
      code: `<Sidebar title="新版結帳流程">
  <SectionHeader label="檢視" />
  <ListItem label="看板" active />
  <SectionHeader label="標籤" />
  <ListItem label="frontend" meta={4} />
</Sidebar>`,
    },
  ],
};
