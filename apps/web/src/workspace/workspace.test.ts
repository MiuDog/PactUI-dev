import { describe, expect, it } from "vitest";
import { registerBuiltins } from "../registry/builtins";
import { getBuiltins, interfaceCatalog, railFor } from "../registry/registry";
import { addInterface, canAdd, createWorkspace, current, moveInterface, removeInterface, seedWorkspaces, switchTo, updateCore, EMPTY_CORE } from "./workspaceModel";

describe("workspace model", () => {
  it("starts in the server-bound workspace; the others are local", () => {
    const s = seedWorkspaces();
    expect(current(s).boundToServer).toBe(true);
    expect(s.workspaces.filter((w) => w.boundToServer)).toHaveLength(1);
  });

  it("keeps each workspace's rail and core capabilities independent", () => {
    let s = seedWorkspaces();
    s = updateCore(s, "ws-client", EMPTY_CORE);
    s = removeInterface(s, "ws-client", "pactui.chat");
    const dev = s.workspaces.find((w) => w.id === "ws-dev")!;
    expect(dev.core.llm.provider).toBe("anthropic");
    expect(dev.interfaces).toContain("pactui.chat");
    expect(switchTo(s, "ws-client").workspaces.find((w) => w.id === "ws-client")!.interfaces).toEqual(["pactui.sop"]);
  });

  it("refuses server interfaces in a local workspace", () => {
    const s = seedWorkspaces();
    const client = s.workspaces.find((w) => w.id === "ws-client")!;
    expect(canAdd(client, "pactui.board")).toBe(false);
    expect(addInterface(s, "ws-client", "pactui.board").workspaces.find((w) => w.id === "ws-client")!.interfaces).not.toContain("pactui.board");
    expect(addInterface(s, "ws-client", "pactui.memory").workspaces.find((w) => w.id === "ws-client")!.interfaces).toContain("pactui.memory");
  });

  it("creates an empty workspace and switches to it", () => {
    const s = createWorkspace(seedWorkspaces(), "  研究  ", "ws-x");
    expect(current(s)).toMatchObject({ id: "ws-x", name: "研究", boundToServer: false, interfaces: ["pactui.sop"], sopTaskIds: [] });
    expect(current(s).core).toEqual(EMPTY_CORE);
  });

  it("reorders the rail within bounds", () => {
    const s = moveInterface(seedWorkspaces(), "ws-dev", "pactui.sop", -1);
    expect(current(s).interfaces.slice(0, 2)).toEqual(["pactui.sop", "pactui.overview"]);
    expect(moveInterface(s, "ws-dev", "pactui.sop", -1)).toEqual(s);
  });
});

describe("workspace rail", () => {
  registerBuiltins();
  it("puts the workspace's interfaces in its order, then system entries", () => {
    const rail = railFor(getBuiltins(), ["pactui.memory", "pactui.sop", "pactui.unknown"]);
    expect(rail.map((b) => b.contribution.id)).toEqual(["pactui.memory", "pactui.sop", "pactui.settings"]);
  });
  it("offers every non-system interface", () => {
    expect(interfaceCatalog(getBuiltins()).map((b) => b.contribution.id)).not.toContain("pactui.settings");
  });
});
