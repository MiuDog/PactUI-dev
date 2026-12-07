import { z } from "zod";

/**
 * Machine-readable component reference. Every component has a sibling `*.meta.ts`
 * exporting one of these; `pnpm --filter @pactui/ui catalog:build` validates them and
 * writes design-system/catalog.json, which agents read before writing UI.
 * Prose fields are zh-Hant; ids, prop names and code are English.
 */

export const CATEGORY_IDS = [
  "foundations",
  "shell",
  "actions",
  "inputs",
  "navigation",
  "data-display",
  "feedback",
  "collaboration",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const ZONES = ["rail", "sidebar", "stage", "inspector"] as const;
export type Zone = (typeof ZONES)[number];

/** One prop, as a JSON Schema fragment. `x-ts` carries the exact TypeScript type when JSON Schema can't. */
export interface PropSchema {
  type?: "string" | "number" | "boolean" | "object" | "array";
  enum?: readonly (string | number | boolean)[];
  description: string;
  default?: unknown;
  items?: Record<string, unknown>;
  properties?: Record<string, unknown>;
  "x-ts"?: string;
}

export interface PropsSchema {
  type: "object";
  properties: Record<string, PropSchema>;
  required: string[];
}

/**
 * Build a props schema whose keys are checked against the component's TS props:
 * `defineProps<ButtonProps>({ variant: {...} }, ["children"])` fails to typecheck on a typo.
 */
export function defineProps<P>(
  properties: { [K in keyof P]?: PropSchema },
  required: (keyof P & string)[] = [],
): PropsSchema {
  return { type: "object", properties: properties as Record<string, PropSchema>, required };
}

const PropSchemaZ: z.ZodType<PropSchema> = z
  .object({
    type: z.enum(["string", "number", "boolean", "object", "array"]).optional(),
    enum: z.array(z.union([z.string(), z.number(), z.boolean()])).readonly().optional(),
    description: z.string().min(2),
    default: z.unknown().optional(),
    items: z.record(z.string(), z.unknown()).optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
    "x-ts": z.string().optional(),
  })
  .refine((p) => p.type !== undefined || p.enum !== undefined || p["x-ts"] !== undefined, {
    message: "prop needs type, enum or x-ts",
  });

export const ComponentMetaSchema = z.object({
  id: z.string().regex(/^pactui\.[a-z][a-z0-9-]*$/, "id must look like pactui.button"),
  name: z.string().regex(/^[A-Z][A-Za-z0-9]+$/, "name is the PascalCase export name"),
  category: z.enum(CATEGORY_IDS).exclude(["foundations"]),
  status: z.enum(["draft", "stable", "deprecated"]),
  purpose: z.string().min(4),
  semantics: z.string().min(4),
  whenToUse: z.array(z.string().min(2)).min(1),
  whenNotToUse: z.array(z.string().min(2)).min(1),
  rules: z.array(z.string().min(2)).min(1),
  variants: z.array(z.object({ name: z.string().min(1), meaning: z.string().min(2) })),
  props: z.object({
    type: z.literal("object"),
    properties: z.record(z.string(), PropSchemaZ),
    required: z.array(z.string()),
  }),
  /** Semantic token paths (TOKEN_DEFS), e.g. "color.accent". */
  tokens: z.array(z.string().min(1)).min(1),
  a11y: z.array(z.string().min(2)).min(1),
  responsive: z.array(z.string().min(2)),
  zones: z.array(z.enum(ZONES)),
  related: z.array(z.string()),
  examples: z.array(z.object({ title: z.string().min(1), code: z.string().min(1) })).min(1),
});

export type ComponentMeta = z.infer<typeof ComponentMetaSchema>;

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
}

export const CATEGORIES: readonly CategoryMeta[] = [
  { id: "foundations", name: "基礎", description: "顏色、字型、圓角、間距、密度、動態等語意 token；沒有元件，只有規則。" },
  { id: "shell", name: "殼層", description: "四區版型（rail｜左 sidebar｜stage｜inspector）與抽屜。殼層擁有版型與響應式行為，套件只填內容。" },
  { id: "actions", name: "動作", description: "按鈕、圖示按鈕與選單：使用者發起的動作。" },
  { id: "inputs", name: "輸入", description: "文字、搜尋、選擇、勾選與對話輸入框。" },
  { id: "navigation", name: "導覽", description: "清單項目、分組標題、分頁、麵包屑與指令面板（⌘K）。" },
  { id: "data-display", name: "資料展示", description: "卡片、徽章、頭像、看板欄、任務卡與表格。" },
  { id: "feedback", name: "回饋", description: "載入、空、錯誤、離線、通知與提示：每個區域都必須處理的狀態。" },
  { id: "collaboration", name: "協作與 agent", description: "待決卡、transcript、在線狀態與 Run 狀態：人與 agent 協作的專用元件。" },
];
