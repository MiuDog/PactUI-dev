/**
 * Semantic design tokens — the single source (docs/sdk/ui.md §2.2).
 *
 * `TOKEN_DEFS` lists every semantic token once. From it we derive:
 * - `TOKEN_SCHEMA` / `THEME_MANIFEST_SCHEMA` (JSON Schema, what theme authors validate against),
 * - CSS variable names (`--pactui-<group>-<name>`, see css.ts),
 * - the validator's "required / recommended" checks and the catalog's Foundations page.
 * The TypeScript interfaces below mirror it; tokens.test.ts asserts they stay in sync.
 */

export type TokenKind = "color" | "length" | "fontFamily" | "number" | "duration" | "borderStyle";

export interface TokenDef {
  /** Dot path inside `tokens`, e.g. "color.accentInk", "color.task.inProgress". */
  path: string;
  kind: TokenKind;
  /**
   * core: always present after `resolveTheme` (falls back to the same-base built-in).
   * derived: optional; when absent it is computed from core tokens (see resolve.ts).
   */
  tier: "core" | "derived";
  /** Theme authors should write these (docs/ui/wireframes.md); missing ones produce a warning. */
  recommended?: boolean;
  /** zh-Hant description (shown in the catalog and in catalog.json). */
  description: string;
  /** For derived tokens: what they are computed from when omitted. */
  derivedFrom?: string;
}

const c = (path: string, description: string, extra: Partial<TokenDef> = {}): TokenDef => ({
  path: `color.${path}`,
  kind: "color",
  tier: "core",
  description,
  ...extra,
});
const d = (derivedFrom: string): Partial<TokenDef> => ({ tier: "derived", derivedFrom });

export const TOKEN_DEFS: readonly TokenDef[] = [
  // color — surfaces & text
  c("bg", "stage 底色", { recommended: true }),
  c("surface", "卡片、輸入框、inspector 底色", { recommended: true }),
  c("surface2", "左 sidebar、看板欄、次要區塊底色", { recommended: true }),
  c("hover", "滑過與選中的清單項目底色"),
  c("ink", "主要文字", { recommended: true }),
  c("ink2", "次要文字（說明、麵包屑、計數）", { recommended: true }),
  c("line", "邊框與分隔線", { recommended: true }),
  c("accent", "主要動作底色（每個 stage 標頭最多一個）", { recommended: true }),
  c("accentInk", "主要動作上的文字與圖示", { recommended: true }),
  // rail
  c("rail", "rail 底色"),
  c("railInk", "rail 圖示與文字"),
  c("railActive", "rail 選中項目底色"),
  c("railActiveInk", "rail 選中項目圖示", d("color.ink")),
  c("railHover", "rail 項目滑過底色", d("color.hover")),
  c("railLine", "rail 與 sidebar 之間的分隔線", d("color.line")),
  // misc
  c("mention", "@提及底色"),
  c("focus", "鍵盤焦點外框", d("color.accent")),
  c("scrim", "浮層與抽屜後方的遮罩", d("base: light → 黑 32%，dark → 黑 55%")),
  c("shadow", "陰影顏色", d("base: light → 黑 8%，dark → 黑 40%")),
  // status — fixed semantics
  c("ok", "完成（語意固定，不可挪用）"),
  c("warn", "待決、等待核准（語意固定，不可挪用）"),
  c("danger", "失敗與離線（語意固定，不可挪用）"),
  c("info", "執行中與任務徽章（語意固定，不可挪用）"),
  // task (optional)
  c("task.todo", "看板：待辦", d("color.ink2")),
  c("task.inProgress", "看板：進行中", d("color.info")),
  c("task.blocked", "看板：受阻", d("color.danger")),
  c("task.inReview", "看板：審查中", d("color.warn")),
  c("task.done", "看板：完成", d("color.ok")),
  c("task.cancelled", "看板：已取消", d("color.ink2")),
  // actor (optional)
  c("actor.user", "transcript：人", d("color.ink")),
  c("actor.worker", "transcript：Worker", d("color.accent")),
  c("actor.agent", "transcript：agent", d("color.info")),
  c("actor.system", "transcript：系統訊息", d("color.ink2")),
  // syntax (optional)
  c("syntax.keyword", "程式碼：關鍵字", d("color.info")),
  c("syntax.string", "程式碼：字串", d("color.ok")),
  c("syntax.comment", "程式碼：註解", d("color.ink2")),
  c("syntax.number", "程式碼：數字", d("color.warn")),
  c("syntax.function", "程式碼：函式名", d("color.ink")),
  // shape
  { path: "radius.sm", kind: "length", tier: "core", description: "按鈕、清單項目、輸入框圓角" },
  { path: "radius.md", kind: "length", tier: "core", description: "卡片、看板欄、浮層圓角" },
  { path: "radius.lg", kind: "length", tier: "derived", derivedFrom: "radius.md + 4px", description: "Composer 等大型容器圓角" },
  { path: "radius.full", kind: "length", tier: "derived", derivedFrom: "999px（radius.md 為 0 時為 0）", description: "膠囊形（chip、徽章、圓形按鈕）" },
  { path: "border.style", kind: "borderStyle", tier: "core", description: "邊框樣式（solid／dashed）" },
  { path: "border.width", kind: "length", tier: "derived", derivedFrom: "1px", description: "邊框寬度" },
  // type
  { path: "font.ui", kind: "fontFamily", tier: "core", description: "介面字型" },
  { path: "font.mono", kind: "fontFamily", tier: "core", description: "程式碼、工具卡字型" },
  { path: "font.display", kind: "fontFamily", tier: "core", description: "左 sidebar 大標題字型" },
  // scale & motion
  { path: "density", kind: "number", tier: "core", description: "整體縮放（1 = 14px 基準）" },
  { path: "motion.fast", kind: "duration", tier: "core", description: "短動畫（滑過、按壓）；prefers-reduced-motion 時為 0" },
  { path: "motion.normal", kind: "duration", tier: "core", description: "一般動畫（抽屜、浮層）；prefers-reduced-motion 時為 0" },
];

/* ---------------- TypeScript mirror ---------------- */

export type TaskColorTokens = {
  todo: string; inProgress: string; blocked: string; inReview: string; done: string; cancelled: string;
};
export type ActorColorTokens = { user: string; worker: string; agent: string; system: string };
export type SyntaxColorTokens = { keyword: string; string: string; comment: string; number: string; function: string };

export interface ColorTokens {
  bg: string; surface: string; surface2: string; hover: string;
  ink: string; ink2: string; line: string;
  accent: string; accentInk: string;
  rail: string; railInk: string; railActive: string; railActiveInk: string; railHover: string; railLine: string;
  mention: string; focus: string; scrim: string; shadow: string;
  ok: string; warn: string; danger: string; info: string;
  task: TaskColorTokens;
  actor: ActorColorTokens;
  syntax: SyntaxColorTokens;
}

export interface ResolvedTokens {
  color: ColorTokens;
  radius: { sm: string; md: string; lg: string; full: string };
  border: { style: "solid" | "dashed" | "dotted" | "double" | "none"; width: string };
  font: { ui: string; mono: string; display: string };
  density: number;
  motion: { fast: string; normal: string };
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

/** Tokens as written in a theme manifest: every field optional (falls back to the same-base built-in). */
export type DesignTokens = DeepPartial<ResolvedTokens>;

export type ThemeBase = "light" | "dark";

/** docs/sdk/ui.md §2.1 */
export interface ThemeManifest {
  id: string;
  name: string;
  version: number;
  specVersion: 1;
  base: ThemeBase;
  author?: string;
  description?: string;
  tokens: DesignTokens;
  fonts?: { family: string; src: string; weight?: string; style?: string }[];
  advancedCss?: string;
}

export interface ResolvedTheme {
  id: string;
  name: string;
  base: ThemeBase;
  tokens: ResolvedTokens;
}

/* ---------------- JSON Schema ---------------- */

type JsonSchema = Record<string, unknown>;

const KIND_SCHEMA: Record<TokenKind, JsonSchema> = {
  color: {
    type: "string",
    description: "CSS colour: #rgb, #rrggbb, #rrggbbaa, rgb()/rgba(), hsl()/hsla()",
    pattern: "^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(rgb|rgba|hsl|hsla)\\(.+\\))$",
  },
  length: { type: "string", pattern: "^\\d+(\\.\\d+)?(px|rem|em)$" },
  fontFamily: { type: "string", minLength: 1 },
  number: { type: "number", minimum: 0.75, maximum: 1.5 },
  duration: { type: "string", pattern: "^\\d+(\\.\\d+)?(ms|s)$" },
  borderStyle: { type: "string", enum: ["solid", "dashed", "dotted", "double", "none"] },
};

function buildTokensSchema(): JsonSchema {
  const root: JsonSchema = { type: "object", additionalProperties: false, properties: {} };
  for (const def of TOKEN_DEFS) {
    const parts = def.path.split(".");
    let node = root;
    parts.forEach((part, i) => {
      const props = node.properties as Record<string, JsonSchema>;
      if (i === parts.length - 1) {
        props[part] = {
          ...KIND_SCHEMA[def.kind],
          description: def.description,
          "x-tier": def.tier,
          ...(def.derivedFrom ? { "x-derived-from": def.derivedFrom } : {}),
        };
      } else {
        props[part] ??= { type: "object", additionalProperties: false, properties: {} };
        node = props[part]!;
      }
    });
  }
  return root;
}

/** JSON Schema for `ThemeManifest.tokens` (all fields optional; missing ones fall back to the built-in of the same base). */
export const TOKEN_SCHEMA: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://pactui.dev/schema/design-tokens.json",
  title: "PactUI design tokens",
  ...buildTokensSchema(),
};

/** JSON Schema for a theme manifest (`pactui-theme.json`). */
export const THEME_MANIFEST_SCHEMA: JsonSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://pactui.dev/schema/theme-manifest.json",
  title: "PactUI theme manifest",
  type: "object",
  required: ["id", "name", "version", "specVersion", "base", "tokens"],
  additionalProperties: false,
  properties: {
    id: { type: "string", pattern: "^[a-z0-9][a-z0-9._-]{0,63}$" },
    name: { type: "string", minLength: 1, maxLength: 40 },
    version: { type: "integer", minimum: 1 },
    specVersion: { const: 1 },
    base: { enum: ["light", "dark"] },
    author: { type: "string" },
    description: { type: "string" },
    tokens: { $ref: "https://pactui.dev/schema/design-tokens.json" },
    fonts: {
      type: "array",
      items: {
        type: "object",
        required: ["family", "src"],
        properties: { family: { type: "string" }, src: { type: "string" }, weight: { type: "string" }, style: { type: "string" } },
      },
    },
    advancedCss: { type: "string" },
  },
};

/** Read a token by dot path from a (partial) token object. */
export function getTokenValue(tokens: DesignTokens | ResolvedTokens, path: string): unknown {
  let cur: unknown = tokens;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

/** Write a token by dot path (returns a new object; input untouched). */
export function setTokenValue<T extends DesignTokens>(tokens: T, path: string, value: unknown): T {
  const parts = path.split(".");
  const clone = structuredClone(tokens) as Record<string, unknown>;
  let node = clone;
  parts.forEach((part, i) => {
    if (i === parts.length - 1) {
      if (value === undefined) delete node[part];
      else node[part] = value;
    } else {
      const next = node[part];
      node[part] = next && typeof next === "object" ? next : {};
      node = node[part] as Record<string, unknown>;
    }
  });
  return clone as T;
}
