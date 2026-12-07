import { TOKEN_DEFS, getTokenValue, setTokenValue } from "./schema.js";
import type { DesignTokens, ResolvedTheme, ResolvedTokens, ThemeBase, ThemeManifest } from "./schema.js";
import { darkTheme, lightTheme } from "./themes.js";

const BASE_FALLBACK: Record<ThemeBase, ThemeManifest> = { light: lightTheme, dark: darkTheme };

const CORE_PATHS = TOKEN_DEFS.filter((d) => d.tier === "core").map((d) => d.path);

/** How each derived token is computed from already-resolved tokens. */
const DERIVE: Record<string, (t: ResolvedTokens, base: ThemeBase) => string> = {
  "color.railActiveInk": (t) => t.color.ink,
  "color.railHover": (t) => t.color.hover,
  "color.railLine": (t) => t.color.line,
  "color.focus": (t) => t.color.accent,
  "color.scrim": (_t, base) => (base === "light" ? "rgba(20, 20, 18, 0.32)" : "rgba(0, 0, 0, 0.55)"),
  "color.shadow": (_t, base) => (base === "light" ? "rgba(20, 20, 18, 0.08)" : "rgba(0, 0, 0, 0.4)"),
  "color.task.todo": (t) => t.color.ink2,
  "color.task.inProgress": (t) => t.color.info,
  "color.task.blocked": (t) => t.color.danger,
  "color.task.inReview": (t) => t.color.warn,
  "color.task.done": (t) => t.color.ok,
  "color.task.cancelled": (t) => t.color.ink2,
  "color.actor.user": (t) => t.color.ink,
  "color.actor.worker": (t) => t.color.accent,
  "color.actor.agent": (t) => t.color.info,
  "color.actor.system": (t) => t.color.ink2,
  "color.syntax.keyword": (t) => t.color.info,
  "color.syntax.string": (t) => t.color.ok,
  "color.syntax.comment": (t) => t.color.ink2,
  "color.syntax.number": (t) => t.color.warn,
  "color.syntax.function": (t) => t.color.ink,
  "radius.lg": (t) => addPx(t.radius.md, 4),
  "radius.full": (t) => (parseFloat(t.radius.md) === 0 ? "0px" : "999px"),
  "border.width": () => "1px",
};

function addPx(len: string, px: number): string {
  const m = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(len);
  if (!m) return len;
  if (parseFloat(m[1]!) === 0) return "0px";
  return m[2] === "px" ? `${parseFloat(m[1]!) + px}px` : `calc(${len} + ${px}px)`;
}

/**
 * Fill a manifest into a complete token set:
 * 1. core tokens missing from the manifest come from the built-in theme with the same `base`;
 * 2. derived tokens missing from the manifest are computed from the resolved core tokens.
 * Never throws on bad values; run `validateTheme` to report them.
 */
export function resolveTheme(manifest: Pick<ThemeManifest, "id" | "name" | "base" | "tokens">): ResolvedTheme {
  const base: ThemeBase = manifest.base === "dark" ? "dark" : "light";
  const fallback = BASE_FALLBACK[base];
  const src: DesignTokens = manifest.tokens ?? {};
  let out: DesignTokens = {};
  for (const path of CORE_PATHS) {
    const v = getTokenValue(src, path);
    out = setTokenValue(out, path, v ?? getTokenValue(fallback.tokens, path));
  }
  // Derived tokens: explicit value in manifest wins, otherwise compute (order of DERIVE keys is safe:
  // derivations only read core tokens).
  const core = out as ResolvedTokens;
  for (const def of TOKEN_DEFS) {
    if (def.tier !== "derived") continue;
    const v = getTokenValue(src, def.path);
    out = setTokenValue(out, def.path, v ?? DERIVE[def.path]!(core, base));
  }
  return { id: manifest.id, name: manifest.name, base, tokens: out as ResolvedTokens };
}
