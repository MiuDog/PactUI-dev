/**
 * M2.5 (spec/09 §12): workspaces, core capabilities, LLM endpoints, context, modules, rail,
 * collections and actions, declared-field reads, workers and dispatch validation.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { newId, type Workspace } from "@pactui/protocol";
import { addUser, api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
const owner = () => api(s, fx.owner.token);
const W = () => fx.team.id;

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
});
afterEach(async () => {
  await s.close();
  delete process.env.PACTUI_SECRET_TEST_KEY;
});

/** Publishes a module straight into the org catalogue (the upload endpoint comes with WP8). */
async function publish(manifest: Record<string, unknown>) {
  await s.core.execute({ kind: "system", id: "test" }, async (ctx) => {
    await ctx.emit({ kind: "org", id: fx.owner.user.orgId }, "module.published", {
      moduleId: manifest.id as string,
      version: manifest.version as number,
      origin: "uploaded",
      manifest: { specVersion: 2, author: { kind: "user", name: "t" }, ...manifest } as never,
      sha256: null,
      packageRef: null,
    });
  });
}

describe("workspaces (W1-A)", () => {
  it("setup provisions built-ins, a default executor and the default rail; /teams keeps the old shape", async () => {
    const ws = (await owner().get(`/workspaces/${W()}`)).body as Workspace;
    expect(ws.status).toBe("active");
    expect(ws.core.defaultWorkerId).toMatch(/^wkr_/);
    const mods = (await owner().get(`/workspaces/${W()}/modules`)).body.items as { moduleId: string }[];
    expect(mods.map((m) => m.moduleId).sort()).toEqual(
      ["pactui.board", "pactui.chat", "pactui.decisions", "pactui.memory", "pactui.overview", "pactui.runs", "pactui.sop", "pactui.workers"],
    );
    const rail = (await owner().get(`/workspaces/${W()}/interfaces`)).body.items;
    expect(rail).toEqual([expect.objectContaining({ moduleId: "pactui.sop", interfaceId: "main" })]);
    const team = (await owner().get(`/teams/${W()}`)).body;
    expect(team).not.toHaveProperty("core");
    expect(team.members).toEqual(ws.members);
  });

  it("archive is owner-only and makes the workspace read-only until reopened; list filters by status", async () => {
    const created = (await owner().post("/workspaces", { name: "接案" })).body as Workspace;
    expect(created.id).toMatch(/^wsp_/);
    expect((await owner().post(`/workspaces/${created.id}/archive`)).body.status).toBe("archived");
    expect((await owner().get("/workspaces")).body.items.map((w: Workspace) => w.id)).not.toContain(created.id);
    expect((await owner().get("/workspaces?status=active,archived")).body.items.map((w: Workspace) => w.id)).toContain(created.id);
    const blocked = await owner().post(`/workspaces/${created.id}/projects`, { name: "X" });
    expect(blocked.status).toBe(422);
    expect((await owner().post(`/workspaces/${created.id}/reopen`)).body.status).toBe("active");
    expect((await owner().post(`/workspaces/${created.id}/projects`, { name: "X" })).status).toBe(201);
  });

  it("V-01: another workspace's data is 404 for a non-member", async () => {
    const other = await addUser(s, fx, "b@example.test", null);
    const B = (await api(s, other.token).post("/workspaces", { name: "B" })).body as Workspace;
    const b = api(s, other.token);
    const task = await createTask(s, fx.owner.token, fx.project.id);
    const llm = (await owner().post(`/workspaces/${W()}/llm-endpoints`, { name: "x", provider: "ollama", model: "m" })).body;
    for (const url of [
      `/workspaces/${W()}`,
      `/workspaces/${W()}/core`,
      `/workspaces/${W()}/context`,
      `/workspaces/${W()}/modules`,
      `/workspaces/${W()}/interfaces`,
      `/workspaces/${W()}/workers`,
      `/workspaces/${W()}/dispatches`,
      `/workspaces/${W()}/collections`,
      `/workspaces/${W()}/llm-endpoints`,
      `/llm-endpoints/${llm.id}`,
      `/projects/${fx.project.id}`,
      `/projects/${fx.project.id}/modules`,
      `/tasks/${task.id}`,
      `/collections/pactui.sop:task_state/records?workspaceId=${W()}`,
    ]) {
      expect((await b.get(url)).status, url).toBe(404);
    }
    expect((await b.post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, input: [{ type: "text", text: "x" }] })).status).toBe(404);
    expect((await b.post("/actions/pactui.sop.classify/invoke", { scope: { kind: "project", id: fx.project.id }, input: {} })).status).toBe(404);
    expect((await owner().get(`/workspaces/${B.id}`)).status).toBe(404);
  });
});

describe("core capabilities and LLM endpoints (§7.3, §7.4, §8.3)", () => {
  it("V-06: key values never leave the server; keyPresent follows the environment; in_use guards removal", async () => {
    const res = await owner().post(`/workspaces/${W()}/llm-endpoints`, {
      name: "Claude",
      provider: "anthropic",
      model: "claude-sonnet",
      keyRef: "secret:TEST_KEY",
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const ep = res.body;
    expect(ep.check.keyPresent).toBe(false);
    let view = (await owner().get(`/workspaces/${W()}/core`)).body;
    expect(view.missing).toEqual(expect.arrayContaining(["llm", "agents", "runtime", "workers"]));

    const put = await owner().put(`/workspaces/${W()}/core`, { llmEndpointId: ep.id, agentSourceIds: [], defaultEnvironmentId: null });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    expect(put.body.llm).toMatchObject({ endpointId: ep.id, keyPresent: false, keyRef: "secret:TEST_KEY" });
    expect(put.body.missing).not.toContain("llm");

    process.env.PACTUI_SECRET_TEST_KEY = "sk-very-recognisable-value-123";
    view = (await owner().get(`/workspaces/${W()}/core`)).body;
    expect(view.llm.keyPresent).toBe(true);

    // A missing key is reported without a network call.
    delete process.env.PACTUI_SECRET_TEST_KEY;
    const check = await owner().post(`/llm-endpoints/${ep.id}/check`);
    expect(check.body).toMatchObject({ status: "error", error: "key_missing", keyPresent: false });
    expect((await owner().get(`/llm-endpoints/${ep.id}`)).body.check.status).toBe("error");

    expect((await owner().delete(`/llm-endpoints/${ep.id}`)).body.error.code).toBe("in_use");
    await owner().put(`/workspaces/${W()}/core`, { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null });
    expect((await owner().delete(`/llm-endpoints/${ep.id}`)).status).toBe(204);

    process.env.PACTUI_SECRET_TEST_KEY = "sk-very-recognisable-value-123";
    const events = JSON.stringify((await owner().get(`/events?scope=workspace:${W()}&limit=500`)).body);
    expect(events).not.toContain("sk-very-recognisable-value-123");
    expect(JSON.stringify(await s.storage.projections.dump())).not.toContain("sk-very-recognisable-value-123");
  });

  it("rejects plain http base URLs (except Ollama / localhost) and keyRefs that are not secret references", async () => {
    expect((await owner().post(`/workspaces/${W()}/llm-endpoints`, { name: "x", provider: "openai_compatible", model: "m", baseUrl: "http://example.com" })).status).toBe(422);
    expect((await owner().post(`/workspaces/${W()}/llm-endpoints`, { name: "x", provider: "openai", model: "m", keyRef: "sk-raw" })).status).toBe(400);
    expect((await owner().post(`/workspaces/${W()}/llm-endpoints`, { name: "x", provider: "ollama", model: "m", baseUrl: "http://10.0.0.5:11434" })).status).toBe(201);
  });

  it("agent sources used by the core or a worker cannot be removed (in_use)", async () => {
    const src = (await owner().post(`/workspaces/${W()}/agent-sources`, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent", args: [] } })).body;
    // The default executor picked up the first source.
    const workers = (await owner().get(`/workspaces/${W()}/workers`)).body.items;
    expect(workers[0].binding.agentSourceId).toBe(src.id);
    expect((await owner().delete(`/agent-sources/${src.id}`)).body.error.code).toBe("in_use");
  });

  it("context has the same shape as MCP get_context", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id);
    const ctx = (await owner().get(`/workspaces/${W()}/context?taskId=${task.id}`)).body;
    expect(ctx.workspace.id).toBe(W());
    expect(ctx.project.id).toBe(fx.project.id);
    expect(ctx.task.id).toBe(task.id);
    expect(ctx.core.workspaceId).toBe(W());
  });
});

describe("modules, rail, collections and actions (§6.4, §7.6 to §7.8)", () => {
  it("SOP: attach, classify, advance one step only, reset; actions need the module attached and enabled", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id);
    const invoke = (name: string, input: unknown) => owner().post(`/actions/pactui.sop.${name}/invoke`, { scope: { kind: "project", id: fx.project.id }, input });

    expect((await invoke("classify", { taskId: task.id, type: "E" })).body.error.code).toBe("module_not_attached");
    expect((await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "pactui.sop" })).status).toBe(201);
    expect((await owner().get(`/projects/${fx.project.id}`)).body.modules).toEqual([{ id: "pactui.sop", version: 1 }]);

    const c = await invoke("classify", { taskId: task.id, type: "E" });
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    expect(c.body.result).toMatchObject({ taskId: task.id, type: "E", step: 1 });
    expect(c.body.events).toHaveLength(2);
    expect((await invoke("classify", { taskId: task.id, type: "Z" })).status).toBe(422);
    expect((await invoke("advance", { taskId: task.id })).body.result.step).toBe(2);
    expect((await invoke("advance", { taskId: task.id, to: 4 })).status).toBe(422);
    expect((await invoke("advance", { taskId: task.id, to: 3 })).body.result.step).toBe(3);
    expect((await invoke("advance", { taskId: task.id, direction: "back" })).body.result.step).toBe(2);
    await invoke("classify", { taskId: task.id, type: "B" });

    let recs = (await owner().get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}`)).body;
    expect(recs.items).toHaveLength(1);
    expect(recs.items[0].data).toMatchObject({ taskId: task.id, type: "B", step: 2 });
    const since = recs.items[0].seq;
    await invoke("advance", { taskId: task.id });
    recs = (await owner().get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}&sinceSeq=${since}`)).body;
    expect(recs.items.map((r: { data: { step: number } }) => r.data.step)).toEqual([3]);

    expect((await owner().patch(`/workspaces/${W()}/modules/pactui.sop`, { status: "disabled" })).status).toBe(200);
    expect((await invoke("advance", { taskId: task.id })).body.error.code).toBe("module_disabled");
    await owner().patch(`/workspaces/${W()}/modules/pactui.sop`, { status: "enabled" });

    expect((await invoke("reset", { taskId: task.id })).body.result.archived).toBe(true);
    expect((await owner().get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}`)).body.items).toHaveLength(0);

    // Detach keeps the records readable; re-attach works.
    expect((await owner().delete(`/projects/${fx.project.id}/modules/pactui.sop`)).status).toBe(204);
    expect((await owner().get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}&includeArchived=true`)).body.items).toHaveLength(1);
    expect((await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "pactui.sop" })).status).toBe(201);
  });

  it("rail: add, rename, move and remove are stored on the server", async () => {
    const added = await owner().post(`/workspaces/${W()}/interfaces`, { moduleId: "pactui.board", interfaceId: "main" });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    expect((await owner().post(`/workspaces/${W()}/interfaces`, { moduleId: "pactui.board", interfaceId: "nope" })).status).toBe(422);
    let rail = (await owner().get(`/workspaces/${W()}/interfaces`)).body.items;
    expect(rail.map((i: { moduleId: string }) => i.moduleId)).toEqual(["pactui.sop", "pactui.board"]);
    await owner().patch(`/workspace-interfaces/${added.body.id}`, { before: rail[0].id, label: "板" });
    rail = (await owner().get(`/workspaces/${W()}/interfaces`)).body.items;
    expect(rail.map((i: { moduleId: string }) => i.moduleId)).toEqual(["pactui.board", "pactui.sop"]);
    expect(rail[0].label).toBe("板");
    expect((await owner().delete(`/workspace-interfaces/${added.body.id}`)).status).toBe(204);
    expect((await owner().get(`/workspaces/${W()}/interfaces`)).body.items).toHaveLength(1);
  });

  it("V-07: missing dependency lists providers; grants beyond the manifest are refused; uninstall removes rail items", async () => {
    await publish({
      id: "example.provider", version: 1, name: "P",
      collections: [{ name: "goal", scope: "project", contract: "goal@1", schema: { type: "object" } }],
    });
    await publish({
      id: "example.consumer", version: 1, name: "C",
      requires: { contracts: ["goal@1"] },
      interfaces: [{ id: "main", label: "C", stage: { view: "v" }, needsProject: true }],
      capabilities: ["task:write"],
    });
    const miss = await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.consumer" });
    expect(miss.status).toBe(422);
    expect(miss.body.error.code).toBe("module_dependency_missing");
    expect(miss.body.error.details.providers).toEqual([expect.objectContaining({ moduleId: "example.provider", provides: "goal@1" })]);
    expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.provider" })).status).toBe(201);
    expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.consumer", grantedCapabilities: ["dispatch:create"] })).status).toBe(422);
    expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.consumer", grantedCapabilities: ["task:write"] })).status).toBe(201);
    await owner().post(`/workspaces/${W()}/interfaces`, { moduleId: "example.consumer", interfaceId: "main" });
    expect((await owner().get(`/workspaces/${W()}/interfaces`)).body.items).toHaveLength(2);
    expect((await owner().delete(`/workspaces/${W()}/modules/example.consumer`)).status).toBe(204);
    expect((await owner().get(`/workspaces/${W()}/interfaces`)).body.items).toHaveLength(1);
  });

  it("V-16: a module that declares task.id and task.title reads only those fields, only from attached projects", async () => {
    await publish({
      id: "example.reader", version: 1, name: "R",
      reads: [{ source: "task", scope: "project", fields: ["id", "title"] }],
    });
    const grantedReads = [{ source: "task", scope: "project", fields: ["id", "title"] }];
    expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.reader", grantedReads: [{ source: "task", scope: "project", fields: ["id", "status"] }] })).body.error.code).toBe("field_not_readable");
    expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.reader", grantedReads })).status).toBe(201);
    const task = await createTask(s, fx.owner.token, fx.project.id, { title: "看得到", description: "看不到" });
    const other = (await owner().post(`/workspaces/${W()}/projects`, { name: "Other" })).body;
    await createTask(s, fx.owner.token, other.id, { title: "另一個專案" });

    expect((await owner().get(`/workspaces/${W()}/modules/example.reader/data/task`)).body.items).toEqual([]);
    await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "example.reader" });
    const data = (await owner().get(`/workspaces/${W()}/modules/example.reader/data/task`)).body.items;
    expect(data).toEqual([{ id: task.id, title: "看得到" }]);
    expect((await owner().get(`/workspaces/${W()}/modules/example.reader/data/task?projectId=${other.id}`)).body.error.code).toBe("module_not_attached");
    expect((await owner().get(`/workspaces/${W()}/modules/example.reader/data/decision`)).body.error.code).toBe("capability_not_granted");
  });
});

describe("workers and dispatches (§7.6a, §7.6b)", () => {
  it("V-13 validation: default executor, retired worker, task_already_assigned, cancel and update rules", async () => {
    const src = (await owner().post(`/workspaces/${W()}/agent-sources`, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent", args: [] } })).body;
    const later = new Date(Date.now() + 3600_000).toISOString();
    const input = [{ type: "text", text: "做事" }];
    const task = await createTask(s, fx.owner.token, fx.project.id);

    const d1 = await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, taskId: task.id, input, notBefore: later });
    expect(d1.status, JSON.stringify(d1.body)).toBe(201);
    const ws = (await owner().get(`/workspaces/${W()}`)).body as Workspace;
    expect(d1.body).toMatchObject({ workerId: ws.core.defaultWorkerId, status: "queued", position: 1, origin: { kind: "user" } });

    const tester = (await owner().post(`/workspaces/${W()}/workers`, { name: "測試", binding: { agentSourceId: src.id } })).body;
    expect(tester.isDefault).toBe(false);
    const clash = await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, taskId: task.id, workerId: tester.id, input });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe("task_already_assigned");

    const d2 = (await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, workerId: tester.id, input, notBefore: later })).body;
    expect((await owner().post(`/workers/${tester.id}/retire`)).body.error.code).toBe("in_use");
    expect((await owner().patch(`/dispatches/${d2.id}`, { notBefore: null, workerId: ws.core.defaultWorkerId, input })).status).toBe(200);
    expect((await owner().post(`/dispatches/${d1.body.id}/cancel`)).body.status).toBe("cancelled");
    expect((await owner().post(`/dispatches/${d1.body.id}/cancel`)).status).toBe(409);
    expect((await owner().post(`/workers/${tester.id}/retire`)).body.status).toBe("retired");
    expect((await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, workerId: tester.id, input })).body.error.code).toBe("worker_unavailable");
    expect((await owner().post(`/workers/${ws.core.defaultWorkerId}/retire`)).status).toBe(422);
    expect((await owner().get(`/projects/${fx.project.id}/dispatches`)).body.items.length).toBe(2);
    expect(newId("dispatch")).toMatch(/^dsp_/);
  });
});
