import { defineProps, type ComponentMeta } from "../meta/schema";
import type { MarkdownProps } from "./Markdown";

export const meta: ComponentMeta = {
  id: "pactui.markdown",
  name: "Markdown",
  category: "collaboration",
  status: "stable",
  purpose: "安全地顯示使用者或 agent 撰寫的 Markdown（訊息、想法、任務描述）。",
  semantics: "GitHub 風格 Markdown（表格、核取清單、刪除線）；原始 HTML 一律移除；@名稱 以 mention 黃底標示；連結開新分頁。",
  whenToUse: ["TranscriptItem 的訊息與想法內文（已內建）", "任務描述、驗收條件、Decision 說明"],
  whenNotToUse: ["一行純文字 → 直接輸出文字", "程式碼差異 → TranscriptItem kind=diff", "可編輯內容 → TextField multiline"],
  rules: ["永遠不要用 dangerouslySetInnerHTML 顯示使用者內容，改用 Markdown", "標題層級在卡片內最多 h3 的視覺大小", "長程式碼區塊水平捲動，不撐開版面"],
  variants: [{ name: "default", meaning: "內文樣式繼承容器字級" }],
  props: defineProps<MarkdownProps>(
    { children: { type: "string", description: "Markdown 原文", default: "請 @小林 確認 **驗收條件**：\n\n- [x] 單頁表單\n- [ ] 錯誤提示" } },
    ["children"],
  ),
  tokens: ["color.ink", "color.ink2", "color.line", "color.surface2", "color.mention", "color.accent", "font.mono", "radius.sm"],
  a11y: ["輸出語意化 HTML（清單、表格、標題）", "外部連結加 rel=noreferrer noopener"],
  responsive: ["表格與程式碼區塊在窄寬度下水平捲動"],
  zones: ["stage", "inspector"],
  related: ["pactui.transcript-item"],
  examples: [{ title: "任務描述", code: `<Markdown>{task.description}</Markdown>` }],
};
