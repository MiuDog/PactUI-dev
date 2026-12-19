/**
 * Builds the API site into dist/. `--check` builds in memory and fails on any problem (missing or stale
 * docs, a lookup that no longer finds its symbol, a planned item that already shipped) without writing.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EVENT_TYPES } from "@pactui/protocol";
import { TYPES } from "./catalog.js";
import { API_GROUPS } from "./docs/endpoints.js";
import { EVENT_DOMAINS } from "./docs/events.js";
import { TYPE_DOCS, TYPE_GROUPS } from "./docs/types.js";
import { usage } from "./extract.js";
import { frame, setRevision, type NavGroup, type Page } from "./html.js";
import * as api from "./pages-api.js";
import * as pages from "./pages.js";
import * as ref from "./pages-ref.js";
import { DocsError, revision } from "./source.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, "../dist");
const SITE = "PactUI API";
const checkOnly = process.argv.includes("--check");

const rev = revision();
setRevision(rev);
api.setUsage(usage);

let built: Page[];
try {
  const apiPages = api.apiPages();
  built = [
    pages.overview({ routes: api.ROUTES.filter((r) => !r.legacy).length, types: TYPES.length, events: EVENT_TYPES.length }),
    api.harnessGuide(),
    api.authGuide(),
    api.coreGuide(),
    pages.boundaryPage(api.contractDrift()),
    api.plannedPage(rev.repoUrl, rev.sha),
    ref.restModule(rev.repoUrl),
    ...apiPages,
    api.realtimePage(),
    ref.eventsModule(),
    ...api.eventPages(),
    ref.mcpModule(),
    ...ref.harnessPages(rev.repoUrl),
    pages.manifestPage(),
    ref.moduleUiPage(),
    pages.readsPage(),
    pages.capabilitiesPage(),
    pages.serverCodePage(),
    pages.cliPage(),
    pages.builtinPage(),
    pages.examplePage(),
    ref.protocolModule(rev.repoUrl),
    ref.constantsPage(),
    ...TYPES.map(api.typePage),
    ref.errorsPage(),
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
  for (const p of [...new Set(pages.problems)]) console.error(`  - ${p}`);
  process.exit(1);
}

const pick = (...slugs: string[]) => slugs.map((s) => built.find((p) => p.slug === s)!).map((p) => ({ slug: p.slug, title: p.title }));
const nav: NavGroup[] = [
  { name: "開始", pages: pick("index", "guide-harness", "guide-auth", "guide-core", "realtime", "boundary", "planned") },
  { name: "REST API", pages: [...pick("rest"), ...pick(...API_GROUPS.map((g) => `api-${g.id}`)), ...pick("api-legacy")] },
  {
    name: "@pactui/protocol",
    pages: pick("types", "constants"),
    subs: TYPE_GROUPS.map((g) => ({ name: g.title, pages: TYPES.filter((t) => TYPE_DOCS[t.name]?.group === g.id).map((t) => ({ slug: `type-${t.name}`, title: t.name })) })),
  },
  { name: "Harness API", pages: pick("harness", "harness-ctx", "harness-records", "harness-dispatch", "harness-llm", "harness-util") },
  { name: "MCP", pages: pick("mcp") },
  { name: "事件", pages: pick("events"), subs: [{ name: "依領域", pages: pick(...EVENT_DOMAINS.map((d) => `events-${d.id}`)) }] },
  { name: "模組開發", pages: pick("manifest", "module-ui", "reads", "capabilities", "server-code", "cli", "builtin", "example") },
  { name: "參考", pages: pick("errors") },
];
const navved = new Set(nav.flatMap((g) => [...g.pages, ...(g.subs ?? []).flatMap((s) => s.pages)]).map((p) => p.slug));
for (const p of built) if (!navved.has(p.slug)) console.warn(`module-docs: ${p.slug} is not in the navigation`);

/** Search entries: page titles, h2 headings, and every `<code class="k">` term. */
function index(page: Page) {
  const out: { t: string; p: string; h: string; s: string }[] = [{ t: page.title, p: `${page.slug}.html`, h: page.group, s: page.slug }];
  let section = "";
  let heading = page.title;
  const unesc = (x: string) => x.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
  for (const m of page.body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>|<div class="ep[^"]*" id="([^"]+)">\s*<h3>(.*?)<\/h3>|<code class="k">(.*?)<\/code>/g)) {
    if (m[1]) {
      section = m[1];
      heading = unesc(m[2]!);
      if (page.slug.startsWith("events-")) out.push({ t: heading, p: `${page.slug}.html#${section}`, h: page.title, s: page.slug });
    } else if (m[3]) {
      section = m[3];
      heading = unesc(m[4]!).trim();
      out.push({ t: heading, p: `${page.slug}.html#${section}`, h: page.title, s: page.slug });
    } else out.push({ t: unesc(m[5]!), p: `${page.slug}.html${section ? `#${section}` : ""}`, h: `${page.title} › ${heading}`, s: page.slug });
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
writeFileSync(path.join(OUT, "404.html"), frame({ slug: "404", title: "找不到這一頁", group: "開始", lead: "這個網址沒有頁面。從左側選單或 [首頁](index.html) 開始。", body: "" }, nav, rev, SITE));
console.log(`module-docs: wrote ${built.length} pages to ${path.relative(process.cwd(), OUT) || OUT} (main ${rev.short})`);
