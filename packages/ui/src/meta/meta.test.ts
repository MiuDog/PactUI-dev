import { describe, expect, it } from "vitest";
import * as ui from "../index";
import { allMetas, CATEGORIES, ComponentMetaSchema, getMeta } from "./index";
import { validateMetas } from "./validate";

/** Exported React components: PascalCase functions, minus context providers (documented with their component). */
const NON_COMPONENTS = new Set(["UiStringsProvider", "ToastProvider"]);
const componentExports = Object.entries(ui)
  .filter(([name, v]) => typeof v === "function" && /^[A-Z]/.test(name) && !NON_COMPONENTS.has(name))
  .map(([name]) => name)
  .sort();

describe("component metas", () => {
  it("finds the exported components", () => {
    expect(componentExports.length).toBeGreaterThan(30);
    expect(componentExports).toContain("Shell");
    expect(componentExports).toContain("TaskCard");
  });

  it.each(componentExports)("%s has a valid meta", (name) => {
    const meta = getMeta(name);
    expect(meta, `missing ${name}.meta.ts or not registered in src/meta/index.ts`).toBeDefined();
    const r = ComponentMetaSchema.safeParse(meta);
    expect(r.success, r.success ? "" : JSON.stringify(r.error.issues, null, 2)).toBe(true);
  });

  it("every meta names a real export", () => {
    for (const m of allMetas) expect(componentExports, m.id).toContain(m.name);
  });

  it("passes cross-reference checks (unique ids, related ids, token paths, required props)", () => {
    expect(validateMetas(allMetas)).toEqual([]);
  });

  it("every non-foundation category has components", () => {
    for (const c of CATEGORIES.filter((c) => c.id !== "foundations"))
      expect(allMetas.some((m) => m.category === c.id), c.id).toBe(true);
  });

  it("rejects malformed metas", () => {
    const bad = { ...allMetas[0], id: "Button", tokens: ["color.nope"], related: ["pactui.missing"] };
    const problems = validateMetas([bad]);
    expect(problems.some((p) => p.message.includes("id"))).toBe(true);
    const ok = { ...allMetas[0], tokens: ["color.nope"], related: ["pactui.missing"] };
    const msgs = validateMetas([ok]).map((p) => p.message).join("\n");
    expect(msgs).toContain("color.nope");
    expect(msgs).toContain("pactui.missing");
  });
});
