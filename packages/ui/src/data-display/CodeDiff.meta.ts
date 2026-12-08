import { defineProps, type ComponentMeta } from "../meta/schema";
import type { CodeDiffProps } from "./CodeDiff";

export const meta: ComponentMeta = {
  id: "pactui.code-diff",
  name: "CodeDiff",
  category: "data-display",
  status: "draft",
  purpose: "顯示一個檔案的變更：路徑、新增／刪除行數、逐行 diff；長段未變更的行自動折疊。",
  semantics: "輸入是變更前後的全文（ACP tool call 的 diff 內容：path、oldText、newText），元件自己算逐行差異。oldText 為 null 代表新檔案。新增行用 ok、刪除行用 danger，與工具卡的語意一致。",
  whenToUse: ["Run transcript 裡 agent 修改檔案的工具呼叫（F-11 AC-2）", "審查任務時檢視產出的變更"],
  whenNotToUse: ["已經是 unified diff 字串 → TranscriptItem kind=diff", "一般程式碼片段 → Markdown 的 code block"],
  rules: [
    "新增 ok、刪除 danger；不要用其他顏色表示變更",
    "每行前有 +／− 符號，不只靠顏色區分",
    "未變更超過 context×2 行時折疊並顯示「N 行未變更」",
    "放在工具卡內時可用 hideHeader 避免重複顯示路徑",
  ],
  variants: [
    { name: "modified", meaning: "修改既有檔案" },
    { name: "new file", meaning: "oldText 為 null：全部是新增行，標頭顯示「新檔案」" },
    { name: "hideHeader", meaning: "不顯示標頭（外層已有路徑）" },
  ],
  props: defineProps<CodeDiffProps>(
    {
      path: { type: "string", description: "檔案路徑", default: "src/coupon/coupon.service.ts" },
      oldText: { type: "string", "x-ts": "string | null", description: "變更前全文；null＝新檔案", default: "if (coupon.expired) {\n  throw new CouponError('expired')\n}" },
      newText: {
        type: "string",
        description: "變更後全文",
        default: "if (coupon.expired) {\n  throw new CouponError('expired')\n}\nif (coupon.currency !== cart.currency) {\n  throw new CouponError('currency_mismatch')\n}",
      },
      context: { type: "number", default: 3, description: "每個變更前後保留的未變更行數" },
      hideHeader: { type: "boolean", default: false, description: "不顯示標頭" },
    },
    ["path", "oldText", "newText"],
  ),
  tokens: ["color.ok", "color.danger", "color.ink2", "color.line", "color.surface", "color.surface2", "radius.sm", "font.mono", "font.ui"],
  a11y: ["<figure> 以路徑為 figcaption；diff 區以路徑命名", "每行有 +／− 符號文字，不只靠顏色", "可水平捲動，不截斷程式碼"],
  responsive: ["窄螢幕水平捲動；高度上限 360px，超過時垂直捲動"],
  zones: ["stage", "inspector"],
  related: ["pactui.transcript-item", "pactui.decision-card"],
  examples: [
    {
      title: "工具呼叫的 diff",
      code: `{toolCall.diffs.map((d) => <CodeDiff key={d.path} path={d.path} oldText={d.oldText} newText={d.newText} />)}`,
    },
  ],
};
