/** Small HTML helpers: escaping, inline Markdown, source pins, schema tables, the page frame. */
import { z } from "zod";
import type { Loc, Revision } from "./source.js";

export const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Inline Markdown subset: `code`, **bold**, [text](href). */
export function md(s: string): string {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
}

let REV: Revision | null = null;
export const setRevision = (r: Revision) => (REV = r);

/** A source pin: `file:line`, linked to the file at the built commit when the repository is known. */
export function pin(at: Loc, label?: string): string {
  const name = label ?? `${at.file.split("/").pop()}:${at.line}`;
  const title = `${at.file}:${at.line}`;
  if (!REV?.repoUrl) return `<span class="pin" title="${esc(title)}">${esc(name)}</span>`;
  const href = `${REV.repoUrl}/blob/${REV.sha}/${at.file}#L${at.line}`;
  return `<a class="pin" href="${esc(href)}" title="${esc(title)}">${esc(name)}</a>`;
}

export const pins = (locs: Loc[], max = 3) =>
  locs.length === 0 ? "" : locs.slice(0, max).map((l) => pin(l)).join(" ") + (locs.length > max ? ` <span class="more">另 ${locs.length - max} 處</span>` : "");

export function table(head: string[], rows: string[][], cls = ""): string {
  return `<div class="tbl"><table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
}

export const code = (text: string, lang = "") => `<pre class="code" data-lang="${esc(lang)}"><code>${esc(text)}</code></pre>`;

/* ---------- JSON Schema summaries ---------- */

type JS = Record<string, unknown>;

export function typeSummary(s: JS | undefined): string {
  if (!s) return "any";
  if (Array.isArray(s.enum) && s.enum.length > 6) return `${s.enum.length} 個值之一`;
  if (Array.isArray(s.enum)) return s.enum.map((v) => `<code>${esc(JSON.stringify(v))}</code>`).join(" | ");
  if ("const" in s) return `<code>${esc(JSON.stringify(s.const))}</code>`;
  const alts = (s.anyOf ?? s.oneOf) as JS[] | undefined;
  if (alts) return alts.map(typeSummary).join(" | ");
  const t = s.type;
  if (t === "array") return `${typeSummary(s.items as JS)}[]`;
  if (t === "object") {
    if (s.properties) return `{ ${Object.keys(s.properties as JS).map(esc).join(", ")} }`;
    return "object";
  }
  if (Array.isArray(t)) return t.join(" | ");
  return typeof t === "string" ? t : "any";
}

/** Constraints worth showing: pattern, length, range, defaults. */
export function constraints(s: JS | undefined): string {
  if (!s) return "";
  const out: string[] = [];
  const inner = s.type === "array" ? (s.items as JS) : s;
  const add = (o: JS | undefined, prefix = "") => {
    if (!o) return;
    if (typeof o.pattern === "string") out.push(`${prefix}格式 <code>${esc(o.pattern)}</code>`);
    if (typeof o.minLength === "number" && o.minLength > 0) out.push(`${prefix}至少 ${o.minLength} 字`);
    if (typeof o.maxLength === "number") out.push(`${prefix}最多 ${o.maxLength} 字`);
    if (typeof o.minimum === "number") out.push(`${prefix}≥ ${o.minimum}`);
    if (typeof o.exclusiveMinimum === "number") out.push(`${prefix}> ${o.exclusiveMinimum}`);
    if (typeof o.maximum === "number" && o.maximum < Number.MAX_SAFE_INTEGER) out.push(`${prefix}≤ ${o.maximum}`);
  };
  add(s);
  if (inner !== s) add(inner, "每項");
  if (typeof s.minItems === "number" && s.minItems > 0) out.push(`至少 ${s.minItems} 項`);
  if ("default" in s) out.push(`預設 <code>${esc(JSON.stringify(s.default))}</code>`);
  return out.join("；");
}

/** JSON Schema of a zod schema, as the input side (defaults make fields optional). */
export const jsonSchema = (schema: z.ZodType): JS => z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as JS;

/* ---------- page frame ---------- */

export interface Page {
  slug: string;
  title: string;
  group: string;
  /** One line under the title. */
  lead: string;
  body: string;
}

export interface NavItem {
  slug: string;
  title: string;
}

export interface NavGroup {
  name: string;
  pages: NavItem[];
  /** Collapsible sub-lists (the per-type pages). */
  subs?: { name: string; pages: NavItem[] }[];
}

export function frame(page: Page, nav: NavGroup[], rev: Revision, siteTitle: string): string {
  const toc = [...page.body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)].map((m) => `<li><a href="#${m[1]}">${m[2]}</a></li>`).join("");
  const item = (p: NavItem) => `<a class="nav-item${p.slug === page.slug ? " on" : ""}" href="${p.slug}.html">${esc(p.title)}</a>`;
  const navHtml = nav
    .map((g) => {
      const subs = (g.subs ?? [])
        .map((sg) => `<details class="nav-sub${sg.pages[0]?.slug.startsWith("type-") ? " mono" : ""}"${sg.pages.some((p) => p.slug === page.slug) ? " open" : ""}><summary>${esc(sg.name)}</summary>${sg.pages.map(item).join("")}</details>`)
        .join("");
      return `<div class="nav-group"><div class="nav-head">${esc(g.name)}</div>${g.pages.map(item).join("")}${subs}</div>`;
    })
    .join("");
  const commit = rev.repoUrl ? `<a href="${esc(`${rev.repoUrl}/commit/${rev.sha}`)}">${esc(rev.short)}</a>` : esc(rev.short);
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)} · ${esc(siteTitle)}</title>
<meta name="description" content="${esc(page.lead)}">
<link rel="stylesheet" href="assets/site.css">
<link rel="icon" href="assets/mark.svg" type="image/svg+xml">
<script>try{var t=localStorage.getItem("pd-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body>
<header class="top">
  <button class="menu" aria-label="選單" data-menu>☰</button>
  <a class="brand" href="index.html"><img src="assets/mark.svg" alt="" width="22" height="22"><span>PactUI</span><em>API</em></a>
  <div class="stamp" title="${esc(rev.subject)}"><span class="stamp-k">實作版本</span> main · ${commit} · ${esc(rev.date)}</div>
  <button class="theme" aria-label="切換深淺色" data-theme-toggle>◐</button>
</header>
<div class="shell">
  <nav class="side" data-side>
    <input class="filter" type="search" placeholder="搜尋型別、欄位、端點、事件…" data-search aria-label="搜尋">
    <div class="results" data-results hidden></div>
    <div data-nav>${navHtml}</div>
  </nav>
  <main class="doc">
    <div class="eyebrow">${esc(page.group)}</div>
    <h1>${esc(page.title)}</h1>
    <p class="lead">${md(page.lead)}</p>
    ${page.body}
    <footer class="foot">本頁由 <code>apps/module-docs</code> 從 main ${commit}（${esc(rev.date)}）的程式產生。表格裡的 <span class="pin">檔名:行</span> 是事實的出處；文件與程式不一致時，以程式為準。</footer>
  </main>
  <aside class="toc">${toc ? `<div class="toc-head">本頁</div><ul>${toc}</ul>` : ""}</aside>
</div>
<script src="assets/site.js" defer></script>
</body>
</html>
`;
}

export const h2 = (id: string, text: string) => `<h2 id="${id}">${esc(text)}</h2>`;
export const h3 = (text: string) => `<h3>${esc(text)}</h3>`;
export const p = (text: string) => `<p>${md(text)}</p>`;
export const ul = (items: string[]) => `<ul>${items.map((i) => `<li>${md(i)}</li>`).join("")}</ul>`;

/** Two columns: what the surface does, and where it stops. */
export function boundary(can: string[], cannot: string[]): string {
  return `<div class="bound"><div class="can"><div class="bound-head">做得到</div><ul>${can.map((i) => `<li>${md(i)}</li>`).join("")}</ul></div><div class="cannot"><div class="bound-head">做不到（停在這裡）</div><ul>${cannot
    .map((i) => `<li>${md(i)}</li>`)
    .join("")}</ul></div></div>`;
}

export const note = (text: string, kind: "info" | "warn" = "info") => `<div class="note ${kind}">${md(text)}</div>`;
export const tag = (text: string, kind: "ok" | "warn" | "mute" | "accent" = "mute") => `<span class="tag ${kind}">${esc(text)}</span>`;
