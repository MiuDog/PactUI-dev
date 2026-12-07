import { contrastRatio, mix, parseColor } from "./color.js";
import { resolveTheme } from "./resolve.js";
import { TOKEN_DEFS, getTokenValue } from "./schema.js";
import type { ResolvedTokens, ThemeManifest, TokenKind } from "./schema.js";

export interface ThemeIssue {
  code:
    | "missing_field"
    | "invalid_field"
    | "unknown_token"
    | "invalid_token"
    | "missing_recommended"
    | "low_contrast"
    | "advanced_css";
  path: string;
  message: string;
}

export interface ContrastCheck {
  id: string;
  /** Token paths, e.g. "color.ink" on "color.surface". */
  fg: string;
  bg: string;
  fgValue: string;
  bgValue: string;
  ratio: number;
  /** 4.5 for normal text, 3 for large text / icons / UI parts. */
  min: 4.5 | 3;
  level: "text" | "large";
  pass: boolean;
  /** zh-Hant: where this pair shows up. */
  usage: string;
}

export interface ThemeValidation {
  valid: boolean;
  errors: ThemeIssue[];
  warnings: ThemeIssue[];
  contrast: ContrastCheck[];
}

const LENGTH_RE = /^\d+(\.\d+)?(px|rem|em)$/;
const DURATION_RE = /^\d+(\.\d+)?(ms|s)$/;
const BORDER_STYLES = ["solid", "dashed", "dotted", "double", "none"];

function checkValue(kind: TokenKind, v: unknown): string | null {
  switch (kind) {
    case "color":
      return typeof v === "string" && parseColor(v) ? null : "不是可解析的顏色（#hex、rgb()、hsl()）";
    case "length":
      return typeof v === "string" && LENGTH_RE.test(v) ? null : "需為長度，例如 8px";
    case "duration":
      return typeof v === "string" && DURATION_RE.test(v) ? null : "需為時長，例如 120ms";
    case "fontFamily":
      return typeof v === "string" && v.trim().length > 0 ? null : "需為字型清單字串";
    case "number":
      return typeof v === "number" && v >= 0.75 && v <= 1.5 ? null : "需為 0.75–1.5 之間的數字";
    case "borderStyle":
      return typeof v === "string" && BORDER_STYLES.includes(v) ? null : `需為 ${BORDER_STYLES.join("／")}`;
  }
}

const KNOWN_PATHS = new Set(TOKEN_DEFS.map((d) => d.path));
const KNOWN_GROUPS = new Set(TOKEN_DEFS.flatMap((d) => d.path.split(".").slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join("."))));

function walkUnknown(node: unknown, prefix: string, out: ThemeIssue[]) {
  if (!node || typeof node !== "object") return;
  for (const [k, v] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (KNOWN_PATHS.has(path)) continue;
    if (KNOWN_GROUPS.has(path) && v && typeof v === "object") walkUnknown(v, path, out);
    else out.push({ code: "unknown_token", path: `tokens.${path}`, message: `未知的 token「${path}」` });
  }
}

/** Contrast pairs every theme must pass (docs/sdk/ui.md §4, docs/ui/design-guidelines.md §7). */
export function contrastPairs(t: ResolvedTokens): Omit<ContrastCheck, "ratio" | "pass">[] {
  const pairs: Omit<ContrastCheck, "ratio" | "pass">[] = [];
  const add = (fg: string, bg: string, min: 4.5 | 3, usage: string, bgValue?: string) => {
    const fgValue = String(getTokenValue(t, fg));
    pairs.push({
      id: `${fg}/${bg}`,
      fg,
      bg,
      fgValue,
      bgValue: bgValue ?? String(getTokenValue(t, bg)),
      min,
      level: min === 4.5 ? "text" : "large",
      usage,
    });
  };
  for (const bg of ["bg", "surface", "surface2", "hover"]) add("color.ink", `color.${bg}`, 4.5, "主要文字");
  for (const bg of ["bg", "surface", "surface2"]) add("color.ink2", `color.${bg}`, 4.5, "次要文字");
  add("color.accentInk", "color.accent", 4.5, "主要按鈕文字");
  add("color.railInk", "color.rail", 4.5, "rail 圖示與文字");
  add("color.railActiveInk", "color.railActive", 4.5, "rail 選中項目");
  add("color.ink", "color.mention", 4.5, "@提及文字");
  for (const s of ["ok", "warn", "danger", "info"]) {
    add(`color.${s}`, "color.surface", 4.5, "狀態文字");
    if (t.color.bg !== t.color.surface) add(`color.${s}`, "color.bg", 4.5, "狀態文字（stage 上）");
    const sv = parseColor(t.color[s as "ok"]);
    const surf = parseColor(t.color.surface);
    if (sv && surf) {
      const tint = mix(sv, surf, 0.14);
      const hex = `rgb(${Math.round(tint.r)}, ${Math.round(tint.g)}, ${Math.round(tint.b)})`;
      add(`color.${s}`, `badge(${s})`, 4.5, "Badge 文字對自身淡色底", hex);
    }
  }
  add("color.focus", "color.bg", 3, "焦點外框");
  add("color.focus", "color.surface", 3, "焦點外框（卡片上）");
  for (const k of Object.keys(t.color.task)) add(`color.task.${k}`, "color.surface2", 3, "看板狀態點與欄標");
  for (const k of Object.keys(t.color.actor)) add(`color.actor.${k}`, "color.surface", 3, "transcript 發言者標記");
  for (const k of Object.keys(t.color.syntax)) add(`color.syntax.${k}`, "color.surface2", 4.5, "程式碼高亮");
  return pairs;
}

export function contrastReport(t: ResolvedTokens): ContrastCheck[] {
  return contrastPairs(t).map((p) => {
    const ratio = contrastRatio(p.fgValue, p.bgValue);
    return { ...p, ratio, pass: ratio >= p.min };
  });
}

/**
 * Validate a theme manifest (`pactui-theme.json`).
 * Errors: structural problems and unparseable token values (the theme cannot be used as-is).
 * Warnings: missing recommended tokens, WCAG AA contrast failures (upload still allowed, F-27 AC-5).
 */
export function validateTheme(input: unknown): ThemeValidation {
  const errors: ThemeIssue[] = [];
  const warnings: ThemeIssue[] = [];
  if (!input || typeof input !== "object") {
    errors.push({ code: "invalid_field", path: "", message: "theme 必須是 JSON 物件" });
    return { valid: false, errors, warnings, contrast: [] };
  }
  const m = input as Partial<ThemeManifest> & Record<string, unknown>;
  const req = (field: string, ok: boolean, msg: string) => {
    if (m[field] === undefined) errors.push({ code: "missing_field", path: field, message: `缺少必填欄位「${field}」` });
    else if (!ok) errors.push({ code: "invalid_field", path: field, message: msg });
  };
  req("id", typeof m.id === "string" && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(m.id), "id 只能用小寫英數、點、底線、連字號");
  req("name", typeof m.name === "string" && m.name.length > 0 && m.name.length <= 40, "name 需為 1–40 字");
  req("version", Number.isInteger(m.version) && (m.version as number) >= 1, "version 需為 ≥ 1 的整數");
  req("specVersion", m.specVersion === 1, "specVersion 目前只能是 1");
  req("base", m.base === "light" || m.base === "dark", "base 需為 light 或 dark");
  req("tokens", !!m.tokens && typeof m.tokens === "object", "tokens 需為物件");

  const tokens = (m.tokens && typeof m.tokens === "object" ? m.tokens : {}) as Record<string, unknown>;
  walkUnknown(tokens, "", errors);
  for (const def of TOKEN_DEFS) {
    const v = getTokenValue(tokens, def.path);
    if (v === undefined) {
      if (def.recommended)
        warnings.push({
          code: "missing_recommended",
          path: `tokens.${def.path}`,
          message: `建議提供「${def.path}」（目前回退到內建 ${m.base === "dark" ? "簡潔深色" : "簡潔淺色"}）`,
        });
      continue;
    }
    const problem = checkValue(def.kind, v);
    if (problem) errors.push({ code: "invalid_token", path: `tokens.${def.path}`, message: `${def.path}：${problem}` });
  }
  if (typeof m.advancedCss === "string" && m.advancedCss.trim())
    warnings.push({
      code: "advanced_css",
      path: "advancedCss",
      message: "advancedCss 只有在 Org 設定允許時生效，且會被包在 @layer pactui-theme 內",
    });

  // Contrast is computed on the resolved theme (fallbacks included), skipping invalid colours.
  const resolved = resolveTheme({
    id: typeof m.id === "string" ? m.id : "invalid",
    name: typeof m.name === "string" ? m.name : "",
    base: m.base === "dark" ? "dark" : "light",
    tokens: stripInvalid(tokens),
  });
  const contrast = contrastReport(resolved.tokens);
  for (const c of contrast.filter((x) => !x.pass)) {
    warnings.push({
      code: "low_contrast",
      path: c.id,
      message: `${c.fg} 對 ${c.bg} 對比 ${c.ratio}:1，未達 ${c.min}:1（${c.usage}）`,
    });
  }
  return { valid: errors.length === 0, errors, warnings, contrast };
}

function stripInvalid(tokens: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = structuredClone(tokens);
  for (const def of TOKEN_DEFS) {
    const v = getTokenValue(out, def.path);
    if (v !== undefined && checkValue(def.kind, v)) {
      const parts = def.path.split(".");
      let node = out;
      for (const p of parts.slice(0, -1)) node = (node[p] as Record<string, unknown>) ?? {};
      delete node[parts.at(-1)!];
    }
  }
  return out;
}
