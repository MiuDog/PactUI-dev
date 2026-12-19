// Theme toggle, mobile menu, and search over the identifiers on every page.
(() => {
  const root = document.documentElement;
  document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("pd-theme", root.dataset.theme); } catch {}
  });
  const side = document.querySelector("[data-side]");
  document.querySelector("[data-menu]")?.addEventListener("click", () => side?.classList.toggle("open"));

  const input = document.querySelector("[data-search]");
  const results = document.querySelector("[data-results]");
  const navEl = document.querySelector("[data-nav]");
  let data = null;
  let hits = [];
  let at = 0;
  const load = () => data ?? fetch("assets/search.json").then((r) => r.json()).then((d) => (data = d));
  const render = () => {
    results.textContent = "";
    if (!hits.length) {
      const d = document.createElement("div");
      d.className = "none";
      d.textContent = "沒有符合的項目";
      results.append(d);
      return;
    }
    hits.forEach((h, i) => {
      const a = document.createElement("a");
      a.href = h.p;
      if (i === at) a.className = "hi";
      const b = document.createElement("b");
      b.textContent = h.t;
      const s = document.createElement("span");
      s.textContent = h.h;
      a.append(b, s);
      results.append(a);
    });
  };
  input?.addEventListener("input", async () => {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      results.hidden = true;
      navEl.hidden = false;
      return;
    }
    const d = await load();
    const seen = new Set();
    hits = d
      .filter((e) => e.t.toLowerCase().includes(q) || e.h.toLowerCase().includes(q))
      .sort((a, b) => (a.t.toLowerCase().startsWith(q) ? 0 : 1) - (b.t.toLowerCase().startsWith(q) ? 0 : 1))
      .filter((e) => (seen.has(e.t + e.p) ? false : seen.add(e.t + e.p)))
      .slice(0, 30);
    at = 0;
    results.hidden = false;
    navEl.hidden = true;
    render();
  });
  input?.addEventListener("keydown", (e) => {
    if (results.hidden || !hits.length) return;
    if (e.key === "ArrowDown") { at = Math.min(at + 1, hits.length - 1); render(); e.preventDefault(); }
    if (e.key === "ArrowUp") { at = Math.max(at - 1, 0); render(); e.preventDefault(); }
    if (e.key === "Enter") location.href = hits[at].p;
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && document.activeElement === document.body)) {
      e.preventDefault();
      side?.classList.add("open");
      input?.focus();
    }
  });
})();
