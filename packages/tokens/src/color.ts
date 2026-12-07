/** Minimal colour maths for contrast checks (no dependencies). */

export interface Rgba { r: number; g: number; b: number; a: number }

const HEX_RE = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FN_RE = /^(rgba?|hsla?)\(\s*([^)]+)\)$/i;

function parseHex(hex: string): Rgba {
  let h = hex.slice(1);
  if (h.length <= 4) h = [...h].map((ch) => ch + ch).join("");
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

function num(part: string, scale: number): number {
  const p = part.trim();
  if (p.endsWith("%")) return (parseFloat(p) / 100) * scale;
  return parseFloat(p);
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** Parse #hex, rgb()/rgba(), hsl()/hsla() (comma or space syntax). Returns null when unparseable. */
export function parseColor(input: string): Rgba | null {
  const s = input.trim();
  if (HEX_RE.test(s)) return parseHex(s);
  const m = FN_RE.exec(s);
  if (!m) return null;
  const fn = m[1]!.toLowerCase();
  const parts = m[2]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const alpha = parts[3] !== undefined ? num(parts[3], 1) : 1;
  if (fn.startsWith("rgb")) {
    const [r, g, b] = parts.slice(0, 3).map((p) => num(p, 255)) as [number, number, number];
    if ([r, g, b, alpha].some((v) => Number.isNaN(v))) return null;
    return { r, g, b, a: alpha };
  }
  const h = parseFloat(parts[0]!);
  const sat = num(parts[1]!, 1);
  const light = num(parts[2]!, 1);
  if ([h, sat, light, alpha].some((v) => Number.isNaN(v))) return null;
  const [r, g, b] = hslToRgb(((h % 360) + 360) % 360, sat, light);
  return { r, g, b, a: alpha };
}

export function isColor(input: unknown): input is string {
  return typeof input === "string" && parseColor(input) !== null;
}

/** Composite `fg` over an opaque `bg`. */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

/** Equivalent of CSS `color-mix(in srgb, a p%, b)`. */
export function mix(a: Rgba, b: Rgba, p: number): Rgba {
  return { r: a.r * p + b.r * (1 - p), g: a.g * p + b.g * (1 - p), b: a.b * p + b.b * (1 - p), a: 1 };
}

export function toHex({ r, g, b }: Rgba): string {
  const h = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function relativeLuminance({ r, g, b }: Rgba): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.x contrast ratio. Translucent foregrounds are composited over the background first. */
export function contrastRatio(fg: string | Rgba, bg: string | Rgba): number {
  const b = typeof bg === "string" ? parseColor(bg) : bg;
  const f0 = typeof fg === "string" ? parseColor(fg) : fg;
  if (!b || !f0) return 0;
  const f = f0.a < 1 ? composite(f0, { ...b, a: 1 }) : f0;
  const l1 = relativeLuminance(f);
  const l2 = relativeLuminance(b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}
