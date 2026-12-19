import { describe, expect, it } from "vitest";
import { appEntries, checkManifest } from "./index.js";

/** Module UI layer (D-0031, spec/11): declarative views, apps and modals, checked at `module check`. */
const base = {
  specVersion: 2,
  id: "acme.notes",
  version: 1,
  name: "筆記",
  author: { kind: "user", name: "dev" },
  collections: [
    { name: "note", scope: "project", schema: { type: "object", properties: { title: { type: "string" }, body: { type: "string" } }, required: ["title"] }, states: ["draft", "done"] },
    { name: "tag", scope: "workspace", schema: { type: "object", properties: { name: { type: "string" } } } },
  ],
  actions: [
    { name: "create_note", inputSchema: { type: "object", properties: { title: { type: "string" }, body: { type: "string" } }, required: ["title"] }, exposeTo: ["ui", "agent"], effect: "write_internal" },
    { name: "move", inputSchema: { type: "object", properties: { recordId: { type: "string" }, to: { type: "string" } } }, exposeTo: ["ui"], effect: "write_internal" },
    { name: "agent_only", inputSchema: { type: "object" }, exposeTo: ["agent"], effect: "read" },
  ],
  reads: [{ source: "task", scope: "project", fields: ["id", "title", "status"] }],
};

const ok = {
  ...base,
  interfaces: [
    {
      id: "notes",
      label: "筆記",
      needsProject: true,
      stage: { kind: "board", source: "collection:note", title: "title", onMove: { action: "move" }, onSelect: { openModal: "note" }, toolbar: [{ label: "新筆記", openModal: "new" }] },
      sidebar: { kind: "list", source: "task", title: "title", meta: "status" },
    },
  ],
  modals: [
    { id: "new", title: "新筆記", body: { kind: "form", action: "create_note", fields: [{ name: "title" }, { name: "body", multiline: true }] } },
    { id: "note", title: "筆記", size: "lg", body: { kind: "detail", source: "collection:note", fields: [{ field: "title" }, { field: "state", label: "狀態" }], actions: [{ label: "完成", action: "move" }] } },
    { id: "canvas", title: "畫布", size: "full", body: { kind: "app", entry: "ui/canvas.html" } },
  ],
};

const issues = (m: unknown) => checkManifest(m).issues.map((i) => `${i.path}: ${i.message}`);

describe("module UI layer manifest", () => {
  it("accepts declared views, modals and apps", () => {
    expect(issues(ok)).toEqual([]);
    const m = checkManifest(ok).manifest!;
    expect(m.modals[0]!.size).toBe("md");
    expect(appEntries(m)).toEqual(["ui/canvas.html"]);
  });

  it("still accepts the named view form of built-in modules", () => {
    expect(issues({ ...base, interfaces: [{ id: "b", label: "看板", needsProject: true, stage: { view: "board" } }] })).toEqual([]);
  });

  it("accepts an app as the stage and lists its entry", () => {
    const m = { ...base, interfaces: [{ id: "c", label: "畫布", needsProject: false, stage: { kind: "app", entry: "ui/index.html" } }] };
    expect(issues(m)).toEqual([]);
    expect(appEntries(checkManifest(m).manifest!)).toEqual(["ui/index.html"]);
  });

  it("rejects an app in the sidebar (declarative only, U2)", () => {
    const m = { ...base, interfaces: [{ id: "c", label: "x", needsProject: true, stage: { view: "board" }, sidebar: { kind: "app", entry: "ui/a.html" } }] };
    expect(checkManifest(m).manifest).toBeNull();
  });

  it("rejects bindings that point nowhere", () => {
    const bad = {
      ...base,
      interfaces: [
        {
          id: "n",
          label: "x",
          needsProject: true,
          stage: { kind: "board", source: "collection:tag", title: "nope", onMove: { action: "agent_only" }, onSelect: { openModal: "missing" } },
          sidebar: { kind: "list", source: "run", title: "title" },
        },
      ],
      modals: [{ id: "f", title: "f", body: { kind: "form", action: "create_note", fields: [{ name: "colour" }] } }],
    };
    expect(issues(bad)).toEqual([
      "interfaces.0.stage.source: board needs a collection with states; tag has none",
      "interfaces.0.stage.title: nope is not a field of tag",
      "interfaces.0.stage.onMove.action: action agent_only is not exposed to ui",
      "interfaces.0.stage.onSelect.openModal: unknown modal missing",
      "interfaces.0.sidebar.source: run is not declared in reads",
      "modals.0.body.fields.0.name: colour is not an input of create_note",
    ]);
  });

  it("keeps detail views inside modals and buttons to one target", () => {
    const m = { ...base, interfaces: [{ id: "d", label: "x", needsProject: true, stage: { kind: "detail", source: "collection:note", fields: [{ field: "title" }] } }] };
    expect(issues(m)).toEqual(["interfaces.0.stage: a detail view shows one record and can only be the body of a modal"]);
    const both = { ...ok, modals: [{ id: "x", title: "x", body: { kind: "list", source: "collection:note", title: "title", toolbar: [{ label: "a", action: "move", openModal: "x" }] } }] };
    expect(checkManifest(both).manifest).toBeNull();
  });

  it("rejects duplicate modal ids and unknown columns", () => {
    const m = {
      ...ok,
      interfaces: [{ ...ok.interfaces[0]!, stage: { kind: "board", source: "collection:note", title: "title", columns: ["draft", "archived"] } }],
      modals: [ok.modals[0]!, ok.modals[0]!],
    };
    expect(issues(m)).toEqual(["modals.1: duplicate name new", "interfaces.0.stage.columns.1: archived is not a state of note"]);
  });
});
