/**
 * catalog:build — validate every component meta and write the machine-readable design system:
 *   design-system/catalog.json   (agents read this before writing UI)
 *   design-system/README.md      (human-readable index)
 * Output is deterministic (no timestamps) so the committed files only change when metas do.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BUILTIN_THEMES, DERIVED_VARS, TOKEN_DEFS, cssVarName, resolveTheme, validateTheme } from "@pactui/tokens";
import { allMetas, CATEGORIES } from "../src/meta/index";
import { validateMetas } from "../src/meta/validate";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, "../../../design-system");

const problems = validateMetas(allMetas);
if (problems.length) {
  for (const p of problems) console.error(`✗ ${p.id}: ${p.message}`);
  console.error(`\ncatalog:build — ${problems.length} problem(s); nothing written.`);
  process.exit(1);
}

const tokens = TOKEN_DEFS.map((d) => ({
  path: d.path,
  cssVar: cssVarName(d.path),
  kind: d.kind,
  tier: d.tier,
  ...(d.recommended ? { recommended: true } : {}),
  ...(d.derivedFrom ? { derivedFrom: d.derivedFrom } : {}),
  description: d.description,
}));

const themes = BUILTIN_THEMES.map((t) => {
  const v = validateTheme(t);
  return {
    id: t.id,
    name: t.name,
    base: t.base,
    description: t.description,
    contrast: { failing: v.contrast.filter((c) => !c.pass).length, checked: v.contrast.length },
    tokens: resolveTheme(t).tokens,
  };
});

const catalog = {
  $schema: "https://pactui.dev/schemas/design-system-catalog.v1.json",
  schemaVersion: 1,
  name: "PactUI design system",
  description:
    "語意化元件參考。寫 UI 前先讀：每個元件的用途、語意、何時用／不用、規則、變體、props（JSON Schema）、使用的 token、a11y、響應式行為、所屬區域與範例。元件只能用 var(--pactui-*) 上色。",
  source: "packages/ui/src/**/*.meta.ts — regenerate with `pnpm catalog:build`",
  categories: CATEGORIES.map((c) => ({ ...c, components: allMetas.filter((m) => m.category === c.id).map((m) => m.id) })),
  components: allMetas,
  tokens: { semantic: tokens, derived: DERIVED_VARS },
  themes,
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n");

/* ---------------- README ---------------- */

const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
const lines: string[] = [];
lines.push("# PactUI design system");
lines.push("");
lines.push("> 由 `pnpm catalog:build` 從 `packages/ui/src/**/*.meta.ts` 產生，請勿手動編輯。");
lines.push("> 機器可讀版本：[`catalog.json`](./catalog.json)。即時預覽：`pnpm dev:catalog`。");
lines.push("");
lines.push("寫 UI 之前（人或 agent）：");
lines.push("");
lines.push("1. 在這裡找到要用的元件，讀它的 **規則** 與 **何時不用**。");
lines.push("2. 只用 `var(--pactui-*)` 上色、圓角與字型（`pnpm --filter @pactui/ui lint:tokens` 會檢查）。");
lines.push("3. 每個區域都要處理 載入／空／錯誤／離線 四種狀態。");
lines.push("4. 對外動作一律透過 `DecisionCard`，不要自建確認對話框。");
lines.push("");
lines.push(`共 ${allMetas.length} 個元件、${TOKEN_DEFS.length} 個語意 token、${BUILTIN_THEMES.length} 個內建 theme。`);
lines.push("");
for (const cat of CATEGORIES) {
  const items = allMetas.filter((m) => m.category === cat.id);
  lines.push(`## ${cat.name}（${cat.id}）`);
  lines.push("");
  lines.push(cat.description);
  lines.push("");
  if (cat.id === "foundations") {
    lines.push("| token | CSS 變數 | 層級 | 說明 |");
    lines.push("| --- | --- | --- | --- |");
    for (const t of tokens) lines.push(`| \`${t.path}\` | \`${t.cssVar}\` | ${t.tier}${t.recommended ? "（建議）" : ""} | ${esc(t.description)} |`);
    lines.push("");
    lines.push("衍生版面變數（由 token 計算）：");
    lines.push("");
    for (const v of DERIVED_VARS) lines.push(`- \`${v.name}\` — ${v.description}`);
    lines.push("");
    continue;
  }
  lines.push("| 元件 | 用途 | 區域 |");
  lines.push("| --- | --- | --- |");
  for (const m of items) lines.push(`| [\`${m.name}\`](#${m.id.replace(".", "")}) | ${esc(m.purpose)} | ${m.zones.join("、")} |`);
  lines.push("");
  for (const m of items) {
    lines.push(`### ${m.name}`);
    lines.push("");
    lines.push(`<a id="${m.id.replace(".", "")}"></a>\`${m.id}\` · ${m.status}`);
    lines.push("");
    lines.push(m.semantics);
    lines.push("");
    lines.push(`**何時用：** ${m.whenToUse.join("；")}`);
    lines.push("");
    lines.push(`**何時不用：** ${m.whenNotToUse.join("；")}`);
    lines.push("");
    lines.push("**規則：**");
    lines.push("");
    for (const r of m.rules) lines.push(`- ${r}`);
    lines.push("");
    if (m.variants.length) lines.push(`**變體：** ${m.variants.map((v) => `\`${v.name}\`（${v.meaning}）`).join("、")}`), lines.push("");
    const props = Object.entries(m.props.properties);
    if (props.length) {
      lines.push("| prop | 型別 | 預設 | 說明 |");
      lines.push("| --- | --- | --- | --- |");
      for (const [name, p] of props) {
        const type = p["x-ts"] ?? (p.enum ? p.enum.map((e) => JSON.stringify(e)).join(" \\| ") : p.type ?? "");
        const req = m.props.required.includes(name) ? "（必填）" : "";
        const def = p.default === undefined ? "" : `\`${esc(JSON.stringify(p.default))}\``;
        lines.push(`| \`${name}\`${req} | \`${esc(type)}\` | ${def} | ${esc(p.description)} |`);
      }
      lines.push("");
    }
    lines.push(`**Token：** ${m.tokens.map((t) => `\`${t}\``).join(" ")}`);
    lines.push("");
    lines.push(`**無障礙：** ${m.a11y.join("；")}`);
    lines.push("");
    if (m.responsive.length) lines.push(`**響應式：** ${m.responsive.join("；")}`), lines.push("");
    if (m.related.length) lines.push(`**相關：** ${m.related.map((r) => `\`${r}\``).join("、")}`), lines.push("");
    const ex = m.examples[0]!;
    lines.push(`\`\`\`tsx\n${ex.code}\n\`\`\``);
    lines.push("");
  }
}
writeFileSync(join(outDir, "README.md"), lines.join("\n"));

console.log(`catalog:build — ${allMetas.length} components, ${tokens.length} tokens, ${themes.length} themes → ${outDir}`);
