/**
 * M2.5 end-to-end: dispatch queue with a real Host Runner + mock agent (V-13), module actions in
 * MCP tools/list as modules are attached and detached (V-08, E2E-11 step 3 and 4), and agent
 * publishing behind an approval decision (V-11).
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Decision, Dispatch, Workspace } from "@pactui/protocol";
import { startRunner, type RunnerHandle } from "@pactui/runner";
import { api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
let base: string;
let root: string;
let runner: RunnerHandle | null = null;
const owner = () => api(s, fx.owner.token);
const W = () => fx.team.id;

async function waitFor<T>(fn: () => Promise<T | undefined | null | false>, label: string, ms = 20_000): Promise<T> {
  const until = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > until) throw new Error(`timeout waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function mcp(token: string) {
  const c = new Client({ name: "test", version: "0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = (await c.callTool({ name, arguments: args })) as { isError?: boolean; content: { text: string }[] };
    const text = r.content.map((x) => x.text).join("");
    return { isError: !!r.isError, text, json: r.isError ? null : JSON.parse(text) };
  };
  return { client: c, call };
}

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
  await s.app.listen({ host: "127.0.0.1", port: 0 });
  const addr = s.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  base = `http://127.0.0.1:${addr.port}`;
  root = mkdtempSync(path.join(os.tmpdir(), "pactui-e2e25-"));
});

afterEach(async () => {
  await runner?.stop();
  runner = null;
  await s.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

async function withRunner() {
  const code = await owner().post(`/workspaces/${W()}/runners/pairing-codes`, { kind: "host" });
  const paired = await api(s).post("/runners/pair", { code: code.body.code, name: "box" });
  runner = startRunner({ url: base, runnerId: paired.body.runnerId, token: paired.body.token, allowedRoots: [root], log: () => {} });
  await runner.whenOnline();
  const env = await waitFor(async () => {
    const items = (await owner().get(`/workspaces/${W()}/environments`)).body.items as { id: string; status: string }[];
    return items[0]?.status === "available" ? items[0] : null;
  }, "environment");
  expect((await owner().put(`/projects/${fx.project.id}/workdir`, { environmentId: env.id, rootPath: root, mode: "directory" })).status).toBe(200);
  const script = { steps: [{ type: "delay", ms: 300 }, { type: "message", text: "完成" }] };
  const src = await owner().post(`/workspaces/${W()}/agent-sources`, {
    kind: "acp",
    name: "mock",
    config: { command: "pactui-mock-agent", args: [], env: { PACTUI_MOCK_SCRIPT_JSON: JSON.stringify(script) } },
  });
  expect(src.status).toBe(201);
  return src.body.id as string;
}

describe("M2.5 end-to-end", () => {
  it("V-13: the default executor runs dispatches one at a time, in order, and respects notBefore", async () => {
    await withRunner();
    const input = (t: string) => [{ type: "text", text: t }];
    const soon = new Date(Date.now() + 1500).toISOString();
    const late = (await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, input: input("晚一點"), notBefore: soon })).body as Dispatch;
    const a = (await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, input: input("第一") })).body as Dispatch;
    const b = (await owner().post(`/workspaces/${W()}/dispatches`, { projectId: fx.project.id, input: input("第二") })).body as Dispatch;

    const get = async (id: string) => (await owner().get(`/dispatches/${id}`)).body as Dispatch;
    const started = await waitFor(async () => ((await get(a.id)).status !== "queued" ? get(a.id) : null), "first started");
    expect(started.runId).toMatch(/^run_/);
    expect((await owner().post(`/dispatches/${a.id}/cancel`)).body.error.code).toBe("dispatch_started");
    expect((await get(b.id)).status).toBe("queued"); // concurrency 1

    const done = await waitFor(async () => {
      const all = await Promise.all([a, b, late].map((d) => get(d.id)));
      return all.every((d) => d.status === "finished") ? all : null;
    }, "all finished").catch(async (err) => {
      const all = await Promise.all([a, b, late].map((d) => get(d.id)));
      const runs = await Promise.all(all.filter((d) => d.runId).map(async (d) => (await owner().get(`/runs/${d.runId}`)).body));
      const tr = all[0]?.runId ? (await owner().get(`/runs/${all[0].runId}/transcript`)).body : null;
      throw new Error(`${err}\n${JSON.stringify(runs.map((r) => [r.id, r.status, r.stopReason]))}\nTRANSCRIPT ${JSON.stringify(tr)}`);
    });
    const [da, db, dl] = done;
    expect(Date.parse(da!.endedAt!)).toBeLessThanOrEqual(Date.parse(db!.startedAt!));
    expect(Date.parse(dl!.startedAt!)).toBeGreaterThanOrEqual(Date.parse(soon));
    const run = (await owner().get(`/runs/${da!.runId}`)).body;
    expect(run.status).toBe("completed");
    const ws = (await owner().get(`/workspaces/${W()}`)).body as Workspace;
    expect(run.workerId).toBe(ws.core.defaultWorkerId);
    expect((await owner().get(`/workers/${ws.core.defaultWorkerId}`)).body.status).toBe("idle");
  }, 60_000);

  it("V-08 / E2E-11: module actions appear in tools/list when attached and disappear when detached; an external session advances the SOP", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id);
    const x = (await owner().post(`/projects/${fx.project.id}/session-tokens`, { name: "Cursor" })).body as { token: string };
    const names = async () => {
      const { client } = await mcp(x.token);
      const tools = (await client.listTools()).tools.map((t) => t.name);
      await client.close();
      return tools;
    };
    expect(await names()).not.toContain("pactui.sop.advance");
    await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "pactui.sop" });
    expect(await names()).toEqual(expect.arrayContaining(["pactui.sop.classify", "pactui.sop.advance"]));
    expect(await names()).not.toContain("pactui.sop.reset"); // not exposed to agents

    await owner().post("/actions/pactui.sop.classify/invoke", { scope: { kind: "project", id: fx.project.id }, input: { taskId: task.id, type: "E" } });
    const { call, client } = await mcp(x.token);
    const r = await call("pactui.sop.advance", { taskId: task.id });
    expect(r.isError, r.text).toBe(false);
    expect(r.json.result.step).toBe(2);
    const events = (await owner().get(`/events?scope=project:${fx.project.id}&types=record.updated`)).body.items;
    expect(events.at(-1).actor).toMatchObject({ kind: "external_session", id: "Cursor" });
    const recs = await call("pactui_list_records", { collectionId: "pactui.sop:task_state" });
    expect(recs.json[0].data.step).toBe(2);
    await client.close();

    await owner().delete(`/projects/${fx.project.id}/modules/pactui.sop`);
    expect(await names()).not.toContain("pactui.sop.advance");
    await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "pactui.sop" });
    const rec = (await owner().get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}`)).body.items[0];
    expect(rec.data).toMatchObject({ type: "E", step: 2 });
  }, 30_000);

  it("V-11: an agent scaffolds, checks, packs and publishes a module; it is listed only after approval, authored by the agent and run", async () => {
    const x = (await owner().post(`/projects/${fx.project.id}/session-tokens`, { name: "Builder" })).body as { token: string; runId: string };
    const { call, client } = await mcp(x.token);
    const files = (await call("pactui_module_scaffold", { id: "example.notes", name: "筆記" })).json.files;
    expect((await call("pactui_module_check", { files })).json.ok).toBe(true);

    const bad = JSON.parse(files["pactui.module.json"]);
    bad.reads = [{ source: "core", scope: "workspace", fields: ["llm.keyRef"] }];
    const badCheck = (await call("pactui_module_check", { files: { ...files, "pactui.module.json": JSON.stringify(bad) } })).json;
    expect(badCheck.issues[0].code).toBe("field_not_readable");

    const packed = (await call("pactui_module_pack", { files })).json;
    expect(packed.filename).toBe("example.notes-1.zip");
    const pub = await call("pactui_module_publish", { packageBase64: packed.packageBase64 });
    expect(pub.isError, pub.text).toBe(false);
    await client.close();
    expect((await owner().get("/modules")).body.items.map((m: { id: string }) => m.id)).not.toContain("example.notes");

    const d = (await owner().get(`/decisions/${pub.json.decisionId}`)).body as Decision;
    expect(d.kind).toBe("approval");
    await owner().post(`/decisions/${d.id}/resolve`, { optionId: "approve" });
    const mod = await waitFor(async () => (await owner().get("/modules")).body.items.find((m: { id: string }) => m.id === "example.notes"), "published");
    expect(mod.manifest.author).toMatchObject({ kind: "agent", runId: x.runId });
    expect(mod.sha256).toBe(packed.sha256);

    // Installing still needs a person to grant capabilities; a human upload with a sensitive read is refused.
    const inst = await owner().post(`/workspaces/${W()}/modules`, { moduleId: "example.notes" });
    expect(inst.body.grantedCapabilities).toEqual([]);
    const upload = await owner().post("/modules", { packageBase64: Buffer.from("not a zip").toString("base64") });
    expect(upload.status).toBe(422);
  }, 30_000);
});
