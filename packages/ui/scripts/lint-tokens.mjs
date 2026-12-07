#!/usr/bin/env node
/**
 * lint:tokens — components must be styled only through var(--pactui-*) tokens.
 *
 * Fails on, in CSS files and inline `style={{ }}` objects in TS/TSX:
 *   - hex colours (#fff, #1f1f1e80)
 *   - rgb()/rgba()/hsl()/hsla()/oklch()/lab() colour functions
 *   - named colours (red, white, black, …) used as colour values
 *   - border-radius with a px literal (use var(--pactui-radius-*))
 *   - font-family literals (use var(--pactui-font-*))
 * Allowed: transparent, currentColor, inherit, initial, unset, none, 0, color-mix() over tokens.
 * Escape hatch for a single line: a trailing comment containing "lint-tokens-ignore".
 *
 * Usage: node scripts/lint-tokens.mjs <dir|file>...   (exit 1 on findings)
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const NAMED = [
  "black", "white", "red", "green", "blue", "yellow", "orange", "purple", "pink", "gray", "grey",
  "silver", "maroon", "navy", "teal", "olive", "lime", "aqua", "fuchsia", "cyan", "magenta",
  "brown", "gold", "indigo", "violet", "beige", "coral", "crimson", "salmon", "tomato", "khaki",
  "lavender", "plum", "orchid", "tan", "wheat", "ivory", "azure", "snow", "linen",
];
const COLOR_PROPS =
  /^(color|background|background-color|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|fill|stroke|box-shadow|text-shadow|text-decoration-color|caret-color|accent-color|column-rule-color|scrollbar-color)$/i;

const RULES = [
  { id: "hex", re: /(^|[^\w&-])#[0-9a-f]{3,8}\b/i, msg: "hex colour — use var(--pactui-color-*)" },
  { id: "color-fn", re: /\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\s*\(/i, msg: "colour function — use var(--pactui-color-*)" },
];

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

function checkDecl(prop, value, report) {
  const p = prop.trim().toLowerCase();
  const v = value.trim();
  if (p.startsWith("--")) {
    // custom properties defined inside components must still be token-based
  }
  for (const r of RULES) if (r.re.test(v)) report(r.msg);
  if (/^border(-[a-z-]+)?-radius$/.test(p) && /\b\d*\.?\d+px\b/.test(v)) report("px border-radius — use var(--pactui-radius-*)");
  if (p === "font-family" && !/^var\(--pactui-font-/.test(v) && !/^(inherit|initial|unset)$/.test(v))
    report("font-family literal — use var(--pactui-font-*)");
  if (p === "font" && /["']|serif|sans-serif|monospace/.test(v)) report("font shorthand with family — use var(--pactui-font-*)");
  if (COLOR_PROPS.test(p) || p.startsWith("--")) {
    const words = v.replace(/var\([^)]*\)/g, " ").toLowerCase().match(/[a-z-]+/g) ?? [];
    const hit = words.find((w) => NAMED.includes(w));
    if (hit) report(`named colour "${hit}" — use var(--pactui-color-*)`);
  }
}

function lintCss(file, src, findings) {
  const lines = src.split("\n");
  const clean = stripComments(src).split("\n");
  clean.forEach((line, i) => {
    if (lines[i].includes("lint-tokens-ignore")) return;
    // naive declaration split: prop: value; (multiple per line ok)
    for (const m of line.matchAll(/([-a-zA-Z]+)\s*:\s*([^;{}]+)/g)) {
      const [, prop, value] = m;
      if (/^(hover|focus|focus-visible|active|disabled|not|is|where|has|root|before|after|checked|first-child|last-child|nth-child|placeholder|empty|focus-within)$/i.test(prop) && !/;/.test(line))
        continue; // selector pseudo-class, not a declaration
      checkDecl(prop, value, (msg) => findings.push({ file, line: i + 1, msg, text: lines[i].trim() }));
    }
  });
}

function lintTs(file, src, findings) {
  const lines = src.split("\n");
  lines.forEach((line, i) => {
    if (line.includes("lint-tokens-ignore")) return;
    if (/^\s*(\/\/|\*)/.test(line)) return;
    // only inspect inline style objects and style strings
    const m = line.match(/style=\{\{(.*)\}\}/) ?? line.match(/style:\s*\{(.*)\}/);
    if (!m) return;
    for (const d of m[1].matchAll(/([a-zA-Z]+)\s*:\s*(["'`])(.*?)\2/g)) {
      const prop = d[1].replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
      checkDecl(prop, d[3], (msg) => findings.push({ file, line: i + 1, msg, text: line.trim() }));
    }
  });
}

function walk(target, out) {
  const st = statSync(target);
  if (st.isDirectory()) {
    for (const name of readdirSync(target)) {
      if (name === "node_modules" || name === "dist" || name.startsWith(".")) continue;
      walk(join(target, name), out);
    }
  } else out.push(target);
}

const targets = process.argv.slice(2);
if (targets.length === 0) {
  console.error("usage: lint-tokens <dir|file>...");
  process.exit(2);
}
const files = [];
for (const t of targets) walk(t, files);

const findings = [];
let scanned = 0;
for (const file of files) {
  const ext = extname(file);
  if (file.endsWith(".test.tsx") || file.endsWith(".test.ts") || file.endsWith(".meta.ts")) continue;
  if (ext === ".css") {
    scanned++;
    lintCss(file, readFileSync(file, "utf8"), findings);
  } else if (ext === ".tsx" || ext === ".ts") {
    scanned++;
    lintTs(file, readFileSync(file, "utf8"), findings);
  }
}

if (findings.length) {
  for (const f of findings) console.error(`${relative(process.cwd(), f.file)}:${f.line}  ${f.msg}\n    ${f.text}`);
  console.error(`\nlint:tokens — ${findings.length} problem(s) in ${scanned} files`);
  process.exit(1);
}
console.log(`lint:tokens — ${scanned} files clean`);
