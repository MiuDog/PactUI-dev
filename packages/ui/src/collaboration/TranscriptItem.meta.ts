import { defineProps, type ComponentMeta } from "../meta/schema";

/** TranscriptItemProps is a discriminated union; the schema lists the union of keys. */
type Keys = {
  kind: string; actor: unknown; time: string; text: string; defaultOpen: boolean; tool: string; target: string;
  status: string; input: string; output: string; children: unknown; file: string; diff: string; additions: number; deletions: number; steps: unknown;
};

export const meta: ComponentMeta = {
  id: "pactui.transcript-item",
  name: "TranscriptItem",
  category: "collaboration",
  status: "stable",
  purpose: "Run transcript 與聊天中的一則內容：訊息、思考（預設折疊）、工具卡、diff、計畫、系統訊息。",
  semantics: "kind 決定呈現：message＝markdown 訊息；thought＝agent 的思考，預設折疊；tool＝一次工具呼叫及狀態（等待核准時內嵌 DecisionCard）；diff＝檔案變更；plan＝步驟清單；system＝置中的系統事件。",
  whenToUse: ["Run 檢視的即時 transcript（F-11、F-23）", "聊天頻道的訊息與系統事件"],
  whenNotToUse: ["一般內容區塊 → Card", "待決清單 → DecisionCard"],
  rules: [
    "思考預設折疊（design-guidelines §5）",
    "markdown 一律經 rehype-sanitize，不允許原始 HTML",
    "@提及以 color.mention 底色標示",
    "工具狀態沿用固定語意：執行中 info、完成 ok、失敗 danger、等待核准 warn",
    "權限請求的核准按鈕放在工具卡內的 DecisionCard，不自製按鈕",
    "工具參數與結果用 input／output，預設折疊；檔案變更放在工具卡內的 CodeDiff",
    "閱讀型內容最大寬 860px 置中（由 stage 容器控制）",
  ],
  variants: [
    { name: "message", meaning: "訊息（markdown）" },
    { name: "thought", meaning: "思考，預設折疊" },
    { name: "tool", meaning: "工具呼叫卡" },
    { name: "diff", meaning: "檔案 diff" },
    { name: "plan", meaning: "計畫步驟" },
    { name: "system", meaning: "系統事件" },
  ],
  props: defineProps<Keys>(
    {
      kind: { enum: ["message", "thought", "tool", "diff", "plan", "system"], default: "message", description: "內容類型" },
      actor: { type: "object", "x-ts": "{ kind: 'user' | 'worker' | 'agent' | 'system'; name: string; meta?: string }", description: "發言者" },
      time: { type: "string", description: "時間", default: "20:58" },
      text: { type: "string", description: "message／thought／system 的文字（markdown）", default: "@PM Worker 手機結帳轉換率昨天上線後掉了，先看 **diff** 與埋點。" },
      defaultOpen: { type: "boolean", default: false, description: "thought 預設展開" },
      tool: { type: "string", description: "工具名稱（tool）" },
      target: { type: "string", description: "工具對象（檔案、指令）" },
      status: { enum: ["running", "done", "failed", "waiting"], description: "工具狀態" },
      input: { type: "string", description: "工具參數（raw input，預設折疊）" },
      output: { type: "string", description: "工具結果（有參數時預設折疊）" },
      children: { "x-ts": "ReactNode", description: "工具卡內嵌內容（DecisionCard）" },
      file: { type: "string", description: "diff 的檔名" },
      diff: { type: "string", description: "unified diff 內容" },
      additions: { type: "number", description: "新增行數" },
      deletions: { type: "number", description: "刪除行數" },
      steps: { type: "array", "x-ts": "{ text: string; done: boolean }[]", description: "計畫步驟" },
    },
    ["kind"],
  ),
  tokens: ["color.ink", "color.ink2", "color.surface", "color.surface2", "color.line", "color.mention", "color.ok", "color.warn", "color.danger", "color.info", "color.actor.user", "color.actor.worker", "color.actor.agent", "color.actor.system", "color.syntax.comment", "color.syntax.function", "font.mono", "radius.sm", "radius.md", "motion.fast"],
  a11y: ["思考、工具參數與結果用原生 <details>／<summary>，鍵盤可展開", "計畫步驟以文字標示完成與否（不只靠圖示）", "頭像在名字旁為 decorative"],
  responsive: ["程式碼與 diff 水平捲動，不擠壓", "手機上頭像欄縮窄"],
  zones: ["stage", "inspector"],
  related: ["pactui.composer", "pactui.decision-card", "pactui.code-diff", "pactui.run-status", "pactui.avatar"],
  examples: [
    { title: "訊息", code: `<TranscriptItem kind="message" actor={{ kind: "user", name: "chiayu" }} time="20:58" text="@PM Worker 先看 diff。" />` },
    { title: "思考", code: `<TranscriptItem kind="thought" actor={{ kind: "worker", name: "後端開發 Worker" }} text="先讀現有驗證邏輯…" />` },
    {
      title: "等待核准的工具",
      code: `<TranscriptItem kind="tool" tool="terminal" target="npm install stripe" status="waiting">
  <DecisionCard kindLabel="權限" question="允許執行 npm install stripe？" options={opts} onAnswer={answer} compact />
</TranscriptItem>`,
    },
  ],
};
