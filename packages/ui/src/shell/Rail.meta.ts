import { defineProps, type ComponentMeta } from "../meta/schema";
import type { RailProps } from "./Rail";

export const meta: ComponentMeta = {
  id: "pactui.rail",
  name: "Rail",
  category: "shell",
  status: "stable",
  purpose: "最左側 56px 的全域導覽：在功能（介面套件）之間切換。",
  semantics: "每個 rail 項目是一個 kind=ui 的介面套件。rail 由殼層擁有並繪製；套件只在 manifest 宣告 icon、label、badge、order。手機上同一組項目改為底部分頁（orientation=horizontal）。",
  whenToUse: ["Shell 的 rail 區域", "手機底部分頁（≤ 5 項：4 個高頻＋更多）"],
  whenNotToUse: ["切換對象（哪個 Project、哪個頻道） → 左 sidebar 的 ListItem", "同一畫面的檢視切換 → Tabs"],
  rules: [
    "套件不得自行繪製 rail；只透過 manifest contributes.rail 宣告",
    "上方放 logo 與 Team／Project 切換，下方放套件、設定、外觀、帳號",
    "徽章只用 none／count／dot；count 用 danger 底（待決、失敗）",
    "kind=panel 的套件不出現在 rail",
  ],
  variants: [
    { name: "vertical", meaning: "桌面 rail（56px）" },
    { name: "horizontal", meaning: "手機底部分頁" },
  ],
  props: defineProps<RailProps>(
    {
      label: { type: "string", description: "可存取名稱", default: "功能" },
      brand: { "x-ts": "ReactNode", description: "上方：logo 與 Team 切換" },
      footer: { "x-ts": "ReactNode", description: "下方：設定、外觀、帳號" },
      orientation: { enum: ["vertical", "horizontal"], default: "vertical", description: "桌面 rail 或手機底部分頁" },
      children: { "x-ts": "ReactNode", description: "<RailItem>…" },
    },
    ["label", "children"],
  ),
  tokens: ["color.rail", "color.railInk", "color.railActive", "color.railActiveInk", "color.railHover", "color.railLine", "color.danger", "color.surface", "radius.md", "motion.fast"],
  a11y: ["<nav aria-label>；目前項目 aria-current=\"page\"", "圖示項目以 aria-label 命名（含徽章數量），tooltip 在聚焦時也出現"],
  responsive: ["≤ 640px 隱藏，改由 Shell.mobileTabs 顯示 horizontal 版本"],
  zones: ["rail"],
  related: ["pactui.rail-item", "pactui.shell"],
  examples: [
    {
      title: "rail",
      code: `<Rail label="功能" brand={<Logo />} footer={<RailItem icon={<Settings />} label="設定" />}>
  <RailItem icon={<Home />} label="總覽" active />
  <RailItem icon={<Inbox />} label="待決" badge={4} />
</Rail>`,
    },
  ],
};
