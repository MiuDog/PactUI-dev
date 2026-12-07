import { defineProps, type ComponentMeta } from "../meta/schema";
import type { ComposerProps } from "./Composer";

export const meta: ComponentMeta = {
  id: "pactui.composer",
  name: "Composer",
  category: "inputs",
  status: "stable",
  purpose: "對話型 stage 底部的輸入框：發訊息、@ 提及成員或 Worker、/ 下指令、附加檔案。",
  semantics: "殼層統一的對話入口。@Worker 會以該 Worker 的綁定開始 Run（F-08）；/ 指令由殼層統一定義；chips 顯示這次送出的上下文（harness、agent 來源、環境）。",
  whenToUse: ["聊天頻道、Worker 私訊、討論串的底部", "Run transcript 底部（追加指示給 agent）"],
  whenNotToUse: ["一般表單欄位 → TextField", "搜尋 → SearchField", "全域指令 → CommandPalette"],
  rules: [
    "對話型 stage 一律使用殼層的 Composer，不自製輸入框（design-guidelines §3.2）",
    "圓角卡片：左側附件鍵、中段 chips、右側圓形送出鍵",
    "Enter 送出、Shift+Enter 換行；輸入法組字中按 Enter 不送出",
    "@ 與 / 的建議清單行為由殼層統一，套件只提供候選資料",
    "閱讀型內容最大寬 860px 置中",
  ],
  variants: [
    { name: "default", meaning: "空白，送出鍵停用" },
    { name: "with chips", meaning: "顯示上下文 chips（harness、來源、環境）" },
    { name: "with attachments", meaning: "上方列出附件；上傳中不能送出" },
    { name: "sending", meaning: "送出中，送出鍵顯示轉圈" },
  ],
  props: defineProps<ComposerProps>(
    {
      value: { type: "string", description: "受控文字" },
      defaultValue: { type: "string", description: "非受控初始文字" },
      onValueChange: { "x-ts": "(value: string) => void", description: "文字變更" },
      onSend: { "x-ts": "(text: string) => void | Promise<void>", description: "送出（Enter 或送出鍵）" },
      placeholder: { type: "string", description: "提示文字", default: "輸入訊息（@ 提及 Worker 會在它的執行環境開始工作）" },
      label: { type: "string", description: "可存取名稱" },
      mentions: { type: "array", "x-ts": "ComposerSuggestion[]", description: "@ 候選（人與 Worker）" },
      commands: { type: "array", "x-ts": "ComposerSuggestion[]", description: "/ 候選指令" },
      chips: { "x-ts": "ReactNode", description: "中段上下文 chips" },
      extra: { "x-ts": "ReactNode", description: "送出鍵左側的額外控制（例如「作為任務」）" },
      attachments: { type: "array", "x-ts": "ComposerAttachment[]", description: "附件清單" },
      onRemoveAttachment: { "x-ts": "(id: string) => void", description: "移除附件" },
      onAttach: { "x-ts": "() => void", description: "提供時顯示附件鍵" },
      disabled: { type: "boolean", default: false, description: "停用（例如離線）" },
      sending: { type: "boolean", default: false, description: "送出中" },
      maxRows: { type: "number", default: 8, description: "自動長高的最大行數" },
    },
    ["onSend"],
  ),
  tokens: ["color.surface", "color.surface2", "color.ink", "color.ink2", "color.line", "color.hover", "color.accent", "color.accentInk", "color.danger", "radius.lg", "radius.md", "radius.sm", "font.ui", "motion.fast", "color.shadow"],
  a11y: [
    "textarea 為 combobox，建議清單為 listbox，以 aria-activedescendant 標示目前項目",
    "↑↓ 移動、Enter／Tab 選擇、Esc 關閉建議清單",
    "附件鍵、送出鍵、移除附件鍵都有 aria-label",
  ],
  responsive: ["寬度撐滿 stage，最大 860px 置中", "觸控裝置按鈕 44px、字級 ≥ 16px"],
  zones: ["stage"],
  related: ["pactui.transcript-item", "pactui.text-field", "pactui.command-palette"],
  examples: [
    {
      title: "頻道輸入框",
      code: `<Composer
  placeholder="輸入訊息（@ 提及 Worker 會在它的執行環境開始工作）"
  mentions={[{ id: "wkr_pm", label: "PM Worker", kind: "worker" }]}
  commands={[{ id: "task", label: "task", description: "把訊息轉成任務" }]}
  chips={<><Chip>多角色協作 v2</Chip><Chip>lab-gpu-01</Chip></>}
  onAttach={pickFile}
  onSend={post}
/>`,
    },
  ],
};
