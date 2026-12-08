import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CopyFieldProps } from "./CopyField";

export const meta: ComponentMeta = {
  id: "pactui.copy-field",
  name: "CopyField",
  category: "inputs",
  status: "draft",
  purpose: "唯讀文字＋複製鍵：要貼到終端機的指令、一次性配對碼、只顯示一次的 token。",
  semantics: "值以等寬字顯示、不可編輯；按複製後按鈕短暫顯示「已複製」並以 role=status 宣告。size=lg 給短代碼（配對碼）放大顯示。",
  whenToUse: ["Host Runner 配對指令與配對碼（F-22 AC-1）", "外部 session token、API token 的一次性顯示", "ACP 設定片段（pactui acp --project …）"],
  whenNotToUse: ["可編輯的欄位 → TextField", "長段程式碼或檔案內容 → Markdown code block 或 CodeDiff"],
  rules: [
    "值必須是可直接貼上執行的完整文字，不要省略參數",
    "祕密值（token）只在建立當下顯示一次；之後的清單一律遮蔽",
    "複製失敗時不顯示「已複製」（使用者可手動選取，值設為 user-select: all）",
  ],
  variants: [
    { name: "md", meaning: "指令、URL" },
    { name: "lg", meaning: "短代碼放大顯示（配對碼）" },
    { name: "showLabel", meaning: "上方顯示標籤" },
  ],
  props: defineProps<CopyFieldProps>(
    {
      value: { type: "string", description: "要複製的完整文字", default: "pactui runner pair --url http://localhost:7300 --code 7KQ-29X" },
      label: { type: "string", description: "無障礙名稱（showLabel 時也顯示在上方）", default: "配對指令" },
      showLabel: { type: "boolean", default: false, description: "顯示標籤" },
      size: { enum: ["md", "lg"], default: "md", description: "尺寸" },
      onCopied: { "x-ts": "() => void", description: "複製成功後呼叫" },
    },
    ["value", "label"],
  ),
  tokens: ["color.surface", "color.surface2", "color.ink", "color.ink2", "color.line", "color.hover", "color.focus", "color.ok", "radius.sm", "font.mono"],
  a11y: ["值以 label 命名；複製鍵的名稱含 label（「複製：配對指令」）", "複製成功以 role=status（aria-live polite）宣告", "觸控裝置上複製鍵 44px 高"],
  responsive: ["值過長時水平捲動，不換行，避免指令被斷開"],
  zones: ["stage", "inspector"],
  related: ["pactui.text-field", "pactui.countdown"],
  examples: [
    { title: "配對指令", code: `<CopyField label={t("pair.command")} value={\`pactui runner pair --url \${origin} --code \${code}\`} />` },
    { title: "配對碼", code: `<CopyField size="lg" label="配對碼" value="7KQ-29X" />` },
  ],
};
