import { defineProps, type ComponentMeta } from "../meta/schema";

/** Props schema keys mirror TextFieldProps (a union type, so keys are listed by hand). */
type TextFieldPropKeys = {
  label: string; hideLabel: boolean; hint: string; error: string; multiline: boolean;
  placeholder: string; required: boolean; disabled: boolean; value: string; onChange: unknown; type: string;
};

export const meta: ComponentMeta = {
  id: "pactui.text-field",
  name: "TextField",
  category: "inputs",
  status: "stable",
  purpose: "輸入一行或多行文字，含標籤、說明與錯誤訊息。",
  semantics: "表單欄位：label 說明要填什麼，hint 補充格式，error 說明哪裡錯、怎麼改。",
  whenToUse: ["建立／編輯表單（任務標題、Project 名稱、登入）", "inspector 中的可編輯欄位（任務描述用 multiline）"],
  whenNotToUse: ["搜尋清單 → 用 SearchField", "對話與下指令給 Worker → 用 Composer", "從固定選項中挑一個 → 用 Select"],
  rules: ["label 必填，不以 placeholder 取代 label", "錯誤訊息說明原因與修正方式，放在欄位下方", "同一份資料只在一個區域編輯（design-guidelines §1.1）"],
  variants: [
    { name: "single-line", meaning: "一行文字" },
    { name: "multiline", meaning: "多行文字（描述、驗收條件）" },
    { name: "invalid", meaning: "有 error 時邊框為 color.danger" },
  ],
  props: defineProps<TextFieldPropKeys>(
    {
      label: { type: "string", description: "欄位標籤", default: "任務標題" },
      hideLabel: { type: "boolean", default: false, description: "視覺隱藏標籤（仍可被讀屏讀到）" },
      placeholder: { type: "string", description: "範例輸入", default: "例如：串接金流 sandbox" },
      hint: { type: "string", "x-ts": "ReactNode", description: "欄位說明" },
      error: { type: "string", "x-ts": "ReactNode", description: "錯誤訊息" },
      multiline: { type: "boolean", default: false, description: "多行（textarea）" },
      required: { type: "boolean", default: false, description: "必填（標籤加 *）" },
      disabled: { type: "boolean", default: false, description: "停用" },
      type: { type: "string", default: "text", description: "input type（text、email、password…）" },
      value: { type: "string", description: "受控值" },
      onChange: { "x-ts": "(e: ChangeEvent) => void", description: "變更處理" },
    },
    ["label"],
  ),
  tokens: ["color.surface", "color.ink", "color.ink2", "color.line", "color.focus", "color.danger", "radius.sm", "border.style", "font.ui", "motion.fast"],
  a11y: ["<label for> 連結欄位", "hint 與 error 以 aria-describedby 連結；error 時 aria-invalid", "觸控裝置字級 ≥ 16px 以免 iOS 自動縮放"],
  responsive: ["寬度撐滿容器", "觸控裝置高度 44px"],
  zones: ["stage", "inspector"],
  related: ["pactui.search-field", "pactui.select", "pactui.composer"],
  examples: [
    { title: "必填欄位", code: `<TextField label="任務標題" required value={title} onChange={(e) => setTitle(e.target.value)} />` },
    { title: "多行與錯誤", code: `<TextField label="描述" multiline error="描述不可超過 2000 字" />` },
  ],
};
