/**
 * Builds the module API site into dist/. `--check` builds in memory and fails on any problem
 * (missing or stale docs, a lookup that no longer finds its symbol) without writing files.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { frame, setRevision, type NavGroup, type Page } from "./html.js";
import * as pages from "./pages.js";
import { DocsError, revision } from "./source.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, "../dist");
const SITE = "PactUI 模組 API";
const checkOnly = process.argv.includes("--check");

const rev = revision();
setRevision(rev);

let built: Page[];
try {
  built = [
    pages.overview(),
    pages.boundaryPage(),
    pages.manifestPage(),
    pages.readsPage(),
    pages.capabilitiesPage(),
    pages.serverCodePage(),
    pages.cliPage(),
    pages.restPage(),
    pages.mcpPage(),
    pages.errorsPage(),
    pages.builtinPage(),
    pages.examplePage(),
  ];
} catch (err) {
  if (err instanceof DocsError) {
    console.error(`module-docs: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

if (pages.problems.length) {
  console.error(`module-docs: ${pages.problems.length} problem(s); the docs no longer match the code:`);
  for (const p of pages.problems) console.error(`  - ${p}`);
  process.exit(1);
}

const order = ["總覽", "模組作者", "整合", "參考"];
const nav: NavGroup[] = order.map((name) => ({ name, pages: built.filter((p) => p.group === name).map((p) => ({ slug: p.slug, title: p.title })) }));

/** Search entries: every `<code class="k">` term with the section it is in. */
function index(page: Page) {
  const out: { t: string; p: string; h: string; s: string }[] = [];
  let section = "";
  let heading = page.title;
  for (const m of page.body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>|<code class="k">(.*?)<\/code>/g)) {
    if (m[1]) {
      section = m[1];
      heading = m[2]!;
    } else out.push({ t: m[3]!.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"), p: `${page.slug}.html${section ? `#${section}` : ""}`, h: `${page.title} › ${heading}`, s: page.slug });
  }
  return out;
}
const search = built.flatMap(index);

if (checkOnly) {
  console.log(`module-docs: ok, ${built.length} pages, ${search.length} indexed terms (main ${rev.short})`);
  process.exit(0);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(path.join(OUT, "assets"), { recursive: true });
for (const page of built) writeFileSync(path.join(OUT, `${page.slug}.html`), frame(page, nav, rev, SITE));
writeFileSync(path.join(OUT, "assets/search.json"), JSON.stringify(search));
for (const f of ["site.css", "site.js", "mark.svg"]) copyFileSync(path.join(HERE, "assets", f), path.join(OUT, "assets", f));
writeFileSync(path.join(OUT, ".nojekyll"), "");
writeFileSync(path.join(OUT, "404.html"), frame({ slug: "404", title: "找不到這一頁", group: "總覽", lead: "這個網址沒有頁面。從左側選單或 [首頁](index.html) 開始。", body: "" }, nav, rev, SITE));
console.log(`module-docs: wrote ${built.length} pages to ${path.relative(process.cwd(), OUT) || OUT} (main ${rev.short})`);
