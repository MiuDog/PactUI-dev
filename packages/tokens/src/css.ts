import { TOKEN_DEFS, getTokenValue } from "./schema.js";
import type { ResolvedTheme } from "./schema.js";

export type CssVarName = `--pactui-${string}`;
export type CssVars = Record<CssVarName, string>;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** "color.task.inProgress" → "--pactui-color-task-in-progress" */
export function cssVarName(path: string): CssVarName {
  return `--pactui-${path.split(".").map(kebab).join("-")}`;
}

/** `var(--pactui-…)` reference for a token path. */
export function cssVar(path: string): string {
  return `var(${cssVarName(path)})`;
}

/**
 * Layout variables computed from tokens (not themable directly).
 * Documented in catalog.json under `tokens.derivedVars`.
 */
export const DERIVED_VARS: readonly { name: CssVarName; description: string }[] = [
  { name: "--pactui-text-xs", description: "11.5px × density：徽章、計數" },
  { name: "--pactui-text-sm", description: "12.5px × density：說明、麵包屑" },
  { name: "--pactui-text-md", description: "14px × density：內文基準" },
  { name: "--pactui-text-lg", description: "16px × density：stage 標題" },
  { name: "--pactui-text-xl", description: "20px × density：KPI 數字" },
  { name: "--pactui-text-display", description: "24.5px × density：sidebar 大標題（1.75em）" },
  ...[1, 2, 3, 4, 5, 6, 8, 10].map((n) => ({ name: `--pactui-space-${n}` as CssVarName, description: `${n * 4}px × density` })),
  { name: "--pactui-control-height", description: "32px × density：按鈕與輸入框高度（觸控裝置 44px）" },
  { name: "--pactui-control-height-sm", description: "28px × density：小型控制項" },
  { name: "--pactui-border", description: "border.width + border.style + color.line 的組合" },
  { name: "--pactui-shadow-sm", description: "卡片微陰影" },
  { name: "--pactui-shadow-md", description: "浮動選單、Composer" },
  { name: "--pactui-shadow-lg", description: "抽屜、對話框" },
];

const px = (n: number) => `${Math.round(n * 100) / 100}px`;

/** Every semantic token as a CSS variable, plus the derived layout variables. */
export function themeToCssVars(theme: ResolvedTheme): CssVars {
  const vars: CssVars = {};
  for (const def of TOKEN_DEFS) {
    const v = getTokenValue(theme.tokens, def.path);
    if (v !== undefined && v !== null) vars[cssVarName(def.path)] = String(v);
  }
  const t = theme.tokens;
  const dens = Number.isFinite(t.density) && t.density > 0 ? t.density : 1;
  const text: Record<string, number> = { xs: 11.5, sm: 12.5, md: 14, lg: 16, xl: 20, display: 24.5 };
  for (const [k, size] of Object.entries(text)) vars[`--pactui-text-${k}`] = px(size * dens);
  for (const n of [1, 2, 3, 4, 5, 6, 8, 10]) vars[`--pactui-space-${n}`] = px(n * 4 * dens);
  vars["--pactui-control-height"] = px(32 * dens);
  vars["--pactui-control-height-sm"] = px(28 * dens);
  vars["--pactui-border"] = `${t.border.width} ${t.border.style} ${t.color.line}`;
  vars["--pactui-shadow-sm"] = `0 1px 2px ${t.color.shadow}`;
  vars["--pactui-shadow-md"] = `0 4px 16px ${t.color.shadow}`;
  vars["--pactui-shadow-lg"] = `0 12px 40px ${t.color.shadow}`;
  return vars;
}

/** Serialize as a CSS rule, e.g. for SSR or a static stylesheet. */
export function cssVarsToString(vars: CssVars, selector = ":root"): string {
  const body = Object.entries(vars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");
  return `${selector} {\n${body}\n}\n`;
}

export interface ApplyThemeOptions {
  /** Force motion tokens to 0ms (defaults to the `prefers-reduced-motion` media query when available). */
  reducedMotion?: boolean;
}

/**
 * Write the theme's CSS variables onto an element (usually `document.documentElement`), set
 * `color-scheme` and `data-pactui-theme`. Switching themes is instant: no reload, no re-render needed.
 */
export function applyTheme(el: HTMLElement, theme: ResolvedTheme, opts: ApplyThemeOptions = {}): void {
  const vars = themeToCssVars(theme);
  const reduce =
    opts.reducedMotion ??
    (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (reduce) {
    vars["--pactui-motion-fast"] = "0ms";
    vars["--pactui-motion-normal"] = "0ms";
  }
  // Drop variables a previous theme set that this one does not.
  for (const name of Array.from(el.style)) {
    if (name.startsWith("--pactui-") && !(name in vars)) el.style.removeProperty(name);
  }
  for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
  el.style.colorScheme = theme.base;
  el.dataset.pactuiTheme = theme.id;
  el.dataset.pactuiBase = theme.base;
}
