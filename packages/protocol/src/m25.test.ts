import { describe, expect, it } from "vitest";
import { checkManifest, idSchema, isId, newId, parseEvent, Scope, upcastEvent } from "./index.js";

const ULID = "01J0000000000000000000000Z";

describe("workspace ids (spec/09 §9.1)", () => {
  it("accept the new wsp_ prefix and the legacy team_ prefix", () => {
    expect(newId("workspace")).toMatch(/^wsp_/);
    expect(isId("workspace", `wsp_${ULID}`)).toBe(true);
    expect(isId("workspace", `team_${ULID}`)).toBe(true);
    expect(isId("workspace", `prj_${ULID}`)).toBe(false);
    expect(idSchema("workspace").parse(`team_${ULID}`)).toBe(`team_${ULID}`);
  });
  it("reads a team scope as a workspace scope", () => {
    expect(Scope.parse({ kind: "team", id: `team_${ULID}` })).toEqual({ kind: "workspace", id: `team_${ULID}` });
  });
});

describe("upcaster", () => {
  const base = { id: newId("event"), seq: 1, occurredAt: new Date().toISOString(), actor: { kind: "user", id: newId("user") } };
  it("renames team events, scope and teamId", () => {
    const e = upcastEvent({ ...base, type: "team.renamed", schemaVersion: 1, scope: { kind: "team", id: `team_${ULID}` }, payload: { name: "X" } });
    expect(e).toMatchObject({ type: "workspace.updated", scope: { kind: "workspace" }, payload: { name: "X" } });
    const p = parseEvent({ ...base, type: "project.created", schemaVersion: 1, scope: { kind: "project", id: newId("project") }, payload: { teamId: `team_${ULID}`, name: "A", goal: "" } });
    expect(p.payload).toEqual({ workspaceId: `team_${ULID}`, name: "A", goal: "" });
    const c = parseEvent({ ...base, type: "team.created", schemaVersion: 1, scope: { kind: "team", id: `team_${ULID}` }, payload: { orgId: newId("org"), name: "T" } });
    expect(c.type).toBe("workspace.created");
    expect(c.payload).toMatchObject({ name: "T", description: "", icon: null });
  });
  it("renames workspace_bound and module install events", () => {
    const workdir = { environmentId: "env_x", rootPath: "/r", mode: "directory", isolation: "project" };
    const scope = { kind: "project", id: newId("project") };
    expect(parseEvent({ ...base, type: "project.workspace_bound", schemaVersion: 1, scope, payload: { workspace: workdir } })).toMatchObject({
      type: "project.workdir_bound",
      payload: { workdir },
    });
    expect(parseEvent({ ...base, type: "project.module_installed", schemaVersion: 1, scope, payload: { moduleId: "pactui.sop", version: 1 } })).toMatchObject({
      type: "module.attached",
      payload: { moduleId: "pactui.sop", version: 1 },
    });
    expect(parseEvent({ ...base, type: "project.module_removed", schemaVersion: 1, scope, payload: { moduleId: "pactui.sop" } }).type).toBe("module.detached");
  });
  it("defaults criterion level on schemaVersion 1 tasks", () => {
    const e = upcastEvent({
      ...base,
      type: "task.created",
      schemaVersion: 1,
      scope: { kind: "project", id: newId("project") },
      payload: { acceptanceCriteria: [{ id: "ac1", text: "t", met: false }] },
    });
    expect((e.payload as { acceptanceCriteria: unknown[] }).acceptanceCriteria[0]).toEqual({ id: "ac1", text: "t", met: false, level: "manual", evidence: null });
  });
});

describe("module manifest check (§6.5a)", () => {
  const manifest = {
    specVersion: 2,
    id: "acme.timeline",
    version: 1,
    name: "時間軸",
    author: { kind: "user", name: "dev" },
    reads: [{ source: "task", scope: "project", fields: ["id", "title"] }],
    capabilities: ["action:invoke"],
  };
  it("accepts declared readable fields", () => {
    const r = checkManifest(manifest);
    expect(r.issues).toEqual([]);
    expect(r.manifest?.reads[0]?.fields).toEqual(["id", "title"]);
  });
  it("rejects sensitive and unknown fields, and wildcards", () => {
    const r = checkManifest({ ...manifest, reads: [{ source: "core", scope: "workspace", fields: ["llm.keyRef", "nope"] }] });
    expect(r.issues.map((i) => i.code)).toEqual(["field_not_readable", "field_not_readable"]);
    expect(r.issues[0]!.message).toContain("sensitive");
    expect(checkManifest({ ...manifest, reads: [{ source: "task", scope: "project", fields: ["*"] }] }).issues[0]!.code).toBe("validation_failed");
    expect(checkManifest({ ...manifest, reads: [{ source: "member", scope: "workspace", fields: ["email"] }] }).issues[0]!.code).toBe("field_not_readable");
  });
});
