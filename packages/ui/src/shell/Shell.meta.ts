import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ShellProps } from "./Shell";

export const meta: ComponentMeta = {
  id: "pactui.shell",
  name: "Shell",
  category: "shell",
  status: "stable",
  purpose: "PactUI 的四區殼層：rail｜左 sidebar｜stage｜inspector，含響應式收合、抽屜、可調寬度。",
  semantics: "rail 換功能、左 sidebar 換對象、stage 做事、inspector 看細節；不跳頁。殼層擁有版型、斷點、抽屜與浮層行為、Esc 關閉、inspector 切換鍵；套件只提供各區內容。",
  whenToUse: ["每個第一方與第三方介面套件的外框（一個 app 一個 Shell）", "catalog 與預覽中示範完整版型"],
  whenNotToUse: ["套件內部的分欄 → 用 stage 內的版面，不要巢狀 Shell", "單純的對話框 → Drawer"],
  rules: [
    "stage 是唯一必填區域；sidebar、inspector 可省略，省略時 stage 延伸",
    "斷點以容器寬度判斷：> 1180 四區常駐；901–1180 inspector 浮層；641–900 sidebar 也浮層（標頭出現選單鍵）；≤ 640 rail 改底部 5 分頁、sidebar 左抽屜、inspector 底部抽屜（約 72% 高）",
    "rail 固定 56px；sidebar 232–280px（預設 248）；inspector 280–360px（預設 300）；stage 最小 480px",
    "stage 標頭最右側固定是殼層的切換 inspector 鍵，套件不得佔用",
    "inspector 必須能被關閉而不影響主要操作；主要動作不可只在 inspector",
    "同一份資料只在一個區域編輯",
    "三個區域的內容都要能在 320px 寬下使用",
  ],
  variants: [
    { name: "wide（> 1180px）", meaning: "四區常駐，sidebar 與 inspector 可拖拉調寬" },
    { name: "laptop（901–1180px）", meaning: "inspector 從右側滑出" },
    { name: "tablet（641–900px）", meaning: "sidebar 也從左側滑出" },
    { name: "mobile（≤ 640px）", meaning: "底部分頁＋左抽屜＋底部抽屜" },
  ],
  props: defineProps<ShellProps>(
    {
      rail: { "x-ts": "ReactNode", description: "<Rail>" },
      sidebar: { "x-ts": "ReactNode", description: "<Sidebar>；省略時 stage 延伸" },
      stage: { "x-ts": "ReactNode", description: "<StageHeader> ＋ 主內容（必填）" },
      inspector: { "x-ts": "ReactNode", description: "<Inspector>；省略時隱藏" },
      mobileTabs: { "x-ts": "ReactNode", description: "手機底部分頁：<Rail orientation=\"horizontal\">（≤ 5 項）" },
      banner: { "x-ts": "ReactNode", description: "最上方橫幅（OfflineBanner）" },
      defaultInspectorOpen: { type: "boolean", default: true, description: "寬版時 inspector 預設展開" },
      persistKey: { type: "string", description: "以此鍵把寬度與 inspector 開關存在 localStorage" },
      label: { type: "string", description: "可存取名稱" },
    },
    ["rail", "stage"],
  ),
  tokens: ["color.bg", "color.surface", "color.surface2", "color.line", "color.railLine", "color.scrim", "color.focus", "radius.lg", "radius.full", "border.style", "font.ui", "motion.normal", "motion.fast", "color.shadow"],
  a11y: [
    "rail 為 nav；stage 為 main；inspector 為 complementary（浮層時為 dialog＋aria-modal）",
    "浮層開啟時焦點移入；Esc 或點遮罩關閉並把焦點還給觸發元素",
    "隱藏的浮層設 inert，Tab 不會進入",
    "調寬分隔線為 role=separator，可聚焦，← → 調整（Shift 加大步幅），Home／End 到最小／最大，雙擊還原",
  ],
  responsive: ["以 container query 判斷（容器寬度，不是視窗寬度），因此在預覽框中也正確收合", "手機底部分頁由 mobileTabs 提供，依各套件 mobile.priority 選 4 個＋「更多」"],
  zones: ["rail", "sidebar", "stage", "inspector"],
  related: ["pactui.rail", "pactui.sidebar", "pactui.stage-header", "pactui.inspector", "pactui.drawer"],
  examples: [
    {
      title: "四區殼層",
      code: `<Shell
  persistKey="pactui.layout"
  rail={<Rail label="功能">…</Rail>}
  mobileTabs={<Rail label="功能" orientation="horizontal">…</Rail>}
  sidebar={<Sidebar title="新版結帳流程">…</Sidebar>}
  stage={<><StageHeader title="看板" actions={<Button variant="primary">＋ 任務</Button>} />…</>}
  inspector={<Inspector>…</Inspector>}
/>`,
    },
    { title: "選中後打開 inspector", code: `const shell = useShell();\nonSelect(task) { setSelected(task.id); shell.showInspector(); }` },
  ],
};
