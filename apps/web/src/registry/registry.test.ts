import { describe, expect, it } from "vitest";
import { registerBuiltins } from "./builtins";
import { getBuiltins, hrefFor, interfaceCatalog, isActive, mobileTabs, railFor } from "./registry";

describe("builtin registry", () => {
  registerBuiltins();
  const all = getBuiltins();
  const byId = (id: string) => all.find((b) => b.contribution.id === id)!.contribution;

  it("registers the first-party packages", () => {
    expect(all.map((b) => b.contribution.id)).toEqual([
      "pactui.home",
      "pactui.overview",
      "pactui.sop",
      "pactui.board",
      "pactui.chat",
      "pactui.runs",
      "pactui.decisions",
      "pactui.workers",
      "pactui.memory",
      "pactui.settings",
    ]);
  });

  it("is idempotent", () => {
    registerBuiltins();
    expect(getBuiltins()).toHaveLength(all.length);
  });

  it("mobile tabs keep 4 by priority, in rail order", () => {
    const { tabs, more } = mobileTabs(all);
    expect(tabs.map((b) => b.contribution.id)).toEqual(["pactui.home", "pactui.board", "pactui.chat", "pactui.decisions"]);
    expect(more.map((b) => b.contribution.id)).toContain("pactui.settings");
  });

  it("board points at the last project and is active on board routes", () => {
    const board = byId("pactui.board");
    expect(hrefFor(board, { lastProjectId: null })).toBe("/");
    expect(hrefFor(board, { lastProjectId: "prj_1" })).toBe("/projects/prj_1/board");
    expect(isActive(board, "/projects/prj_1/board")).toBe(true);
    expect(isActive(byId("pactui.overview"), "/projects/prj_1/board")).toBe(false);
    expect(isActive(byId("pactui.settings"), "/settings/appearance")).toBe(true);
  });

  it("puts home first on every workspace's rail, and never offers it as an interface to add", () => {
    const rail = railFor(all, ["pactui.sop"]).map((b) => b.contribution.id);
    expect(rail).toEqual(["pactui.home", "pactui.sop", "pactui.settings"]);
    expect(interfaceCatalog(all).map((b) => b.contribution.id)).not.toContain("pactui.home");
  });
});
