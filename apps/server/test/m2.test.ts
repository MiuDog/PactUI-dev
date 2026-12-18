/**
 * M2 REST / permissions / runner hub / MCP tools (no real agent process; see e2e-m2.test.ts for that).
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { MCP_TOOLS, PAIRING_CODE_TTL_MS, RUNNER_PROTOCOL_VERSION } from "@pactui/protocol";
import { addUser, api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
let base: string;
let root: string;

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
  await s.app.listen({ host: "127.0.0.1", port: 0 });
  const addr = s.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  base = `127.0.0.1:${addr.port}`;
  root = mkdtempSync(path.join(os.tmpdir(), "pactui-m2-"));
});
afterEach(async () => {
  vi.useRealTimers();
  await s.close();
  rmSync(root, { recursive: true, force: true });
});

const owner = () => api(s, fx.owner.token);

async function pair(name = "box") {
  const code = (await owner().post(`/teams/${fx.team.id}/runners/pairing-codes`, {})).body.code as string;
  const res = await api(s).post("/runners/pair", { code, name });
  expect(res.status).toBe(201);
  return res.body as { runnerId: string; teamId: string; token: string };
}

/** Raw runner socket: connect, hello, wait for hello.result. */
async function connectRunner(runnerId: string, token: string, roots: string[] = [root]) {
  const ws = new WebSocket(`ws://${base}/ws/runner`, { headers: { authorization: `Bearer ${token}` } });
  const messages: { type: string; id?: string }[] = [];
  ws.on("message", (raw) => messages.push(JSON.parse(String(raw))));
  await new Promise<void>((resolve, reject) => (ws.once("open", () => resolve()), ws.once("error", reject), ws.once("unexpected-response", (_r, res) => reject(new Error(`HTTP ${res.statusCode}`)))));
  ws.send(
    JSON.stringify({
      type: "hello",
      protocolVersion: RUNNER_PROTOCOL_VERSION,
      runnerId,
      kind: "host",
      version: "test",
      os: "win32",
      arch: "x64",
      environments: [{ envKey: "local", kind: "local", name: "local", allowedRoots: roots, capabilities: { agentCommands: { "pactui-mock-agent": true, "codex-acp": false } } }],
    }),
  );
  await until(() => messages.some((m) => m.type === "hello.result"), "hello.result");
  return { ws, messages };
}

async function until(fn: () => boolean | Promise<boolean>, label: string, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await fn())) {
    if (Date.now() > end) throw new Error(`timeout: ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function mcp(token: string) {
  const c = new Client({ name: "test", version: "0" });
  await c.connect(new StreamableHTTPClientTransport(new URL(`http://${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } } }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = (await c.callTool({ name, arguments: args })) as { isError?: boolean; content: { type: string; text: string }[] };
    const text = r.content.map((x) => x.text).join("");
    return { isError: !!r.isError, text, json: r.isError ? null : JSON.parse(text) };
  };
  return { client: c, call };
}

describe("agent sources (F-18)", () => {
  it("masks env values, stores secret references, and needs owner/maintainer", async () => {
    const res = await owner().post(`/teams/${fx.team.id}/agent-sources`, {
      kind: "acp",
      name: "Claude",
      config: { command: "claude-agent-acp", env: { ANTHROPIC_API_KEY: "secret:anthropic", PLAIN: "visible?" } },
    });
    expect(res.status).toBe(201);
    expect(res.body.config.env).toEqual({ ANTHROPIC_API_KEY: "***", PLAIN: "***" });
    const list = await owner().get(`/teams/${fx.team.id}/agent-sources`);
    expect(list.body.items[0].source.config.env.ANTHROPIC_API_KEY).toBe("***");
    expect(list.body.items[0].availability).toEqual([expect.objectContaining({ status: "unavailable", reason: "no_environment" })]);
    // Stored as the reference, never the resolved value.
    const stored = await s.storage.projections.getAgentSource(res.body.id);
    expect(stored?.kind === "acp" && stored.config.env.ANTHROPIC_API_KEY).toBe("secret:anthropic");

    const member = await addUser(s, fx, "m@example.test", "member");
    expect((await api(s, member.token).post(`/teams/${fx.team.id}/agent-sources`, { kind: "acp", name: "x", config: { command: "x" } })).status).toBe(403);
    expect((await api(s, member.token).get(`/teams/${fx.team.id}/agent-sources`)).status).toBe(200);
    const outsider = await addUser(s, fx, "o@example.test", null);
    expect((await api(s, outsider.token).get(`/teams/${fx.team.id}/agent-sources`)).status).toBe(404);
    expect((await api(s, member.token).delete(`/agent-sources/${res.body.id}`)).status).toBe(403);
    // M2.5: the default executor picked up this first source, so it is in use until rebound.
    expect((await owner().delete(`/agent-sources/${res.body.id}`)).body.error.code).toBe("in_use");
    const def = (await owner().get(`/workspaces/${fx.team.id}`)).body.core.defaultWorkerId;
    await owner().post(`/workers/${def}/rebind`, { agentSourceId: null });
    expect((await owner().delete(`/agent-sources/${res.body.id}`)).status).toBe(204);
    expect((await owner().get(`/teams/${fx.team.id}/agent-sources`)).body.items).toHaveLength(0);
  });

  it("lists harnesses", async () => {
    const res = await owner().get(`/teams/${fx.team.id}/harnesses`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain("builtin.focus");
  });
});

describe("runner pairing and hub (F-22)", () => {
  it("pairing codes are single use and expire after 10 minutes", async () => {
    const first = await owner().post(`/teams/${fx.team.id}/runners/pairing-codes`, { kind: "host" });
    expect(first.status).toBe(201);
    expect(first.body.code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect((await api(s).post("/runners/pair", { code: first.body.code.toLowerCase(), name: "a" })).status).toBe(201);
    const reuse = await api(s).post("/runners/pair", { code: first.body.code, name: "b" });
    expect(reuse.status).toBe(401);

    const second = await owner().post(`/teams/${fx.team.id}/runners/pairing-codes`, {});
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + PAIRING_CODE_TTL_MS + 1000 });
    expect((await api(s).post("/runners/pair", { code: second.body.code, name: "late" })).status).toBe(401);
    vi.useRealTimers();

    const member = await addUser(s, fx, "m@example.test", "member");
    expect((await api(s, member.token).post(`/teams/${fx.team.id}/runners/pairing-codes`, {})).status).toBe(403);
  });

  it("hello creates the environment; revoke closes the socket and blocks reconnect", async () => {
    const p = await pair();
    expect((await owner().get(`/teams/${fx.team.id}/runners`)).body.items[0]).toMatchObject({ id: p.runnerId, status: "offline" });
    await expect(connectRunner(p.runnerId, "pact_r_bogus")).rejects.toThrow(/401/);

    const { ws } = await connectRunner(p.runnerId, p.token);
    const runners = (await owner().get(`/teams/${fx.team.id}/runners`)).body.items;
    expect(runners[0]).toMatchObject({ status: "online", name: "box" });
    const envs = (await owner().get(`/teams/${fx.team.id}/environments`)).body.items;
    expect(envs).toHaveLength(1);
    expect(envs[0]).toMatchObject({ runnerId: p.runnerId, status: "available" });
    expect((await owner().get(`/environments/${envs[0].id}`)).status).toBe(200);

    // Reconnecting with the same env key reuses the environment.
    ws.close();
    await until(async () => (await owner().get(`/teams/${fx.team.id}/runners`)).body.items[0].status === "offline", "offline");
    const again = await connectRunner(p.runnerId, p.token);
    expect((await owner().get(`/teams/${fx.team.id}/environments`)).body.items).toHaveLength(1);

    // Bind a workspace: inside allowedRoots only.
    const outside = await owner().put(`/projects/${fx.project.id}/workspace`, { environmentId: envs[0].id, rootPath: path.join(os.tmpdir(), "elsewhere"), mode: "directory" });
    expect(outside.status).toBe(422);
    const bound = await owner().put(`/projects/${fx.project.id}/workspace`, { environmentId: envs[0].id, rootPath: path.join(root, "proj"), mode: "directory" });
    expect(bound.status).toBe(200);
    expect(bound.body.workdir).toMatchObject({ environmentId: envs[0].id, mode: "directory" });

    // Agent source availability follows the runner's capability report.
    await owner().post(`/teams/${fx.team.id}/agent-sources`, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent" } });
    await owner().post(`/teams/${fx.team.id}/agent-sources`, { kind: "acp", name: "codex", config: { command: "codex-acp" } });
    const sources = (await owner().get(`/teams/${fx.team.id}/agent-sources`)).body.items as { source: { name: string }; availability: { status: string }[] }[];
    expect(Object.fromEntries(sources.map((x) => [x.source.name, x.availability[0]?.status]))).toEqual({ mock: "available", codex: "unavailable" });

    const closed = new Promise<number>((resolve) => again.ws.once("close", (code) => resolve(code)));
    const revoked = await owner().post(`/runners/${p.runnerId}/revoke`);
    expect(revoked.status).toBe(200);
    expect(revoked.body.status).toBe("revoked");
    expect(await closed).toBe(4401);
    await expect(connectRunner(p.runnerId, p.token)).rejects.toThrow(/401/);
    expect((await owner().get(`/environments/${envs[0].id}`)).body.status).toBe("unavailable");
  });

  it("refuses runs when the environment's runner is offline", async () => {
    const p = await pair();
    const { ws } = await connectRunner(p.runnerId, p.token);
    const env = (await owner().get(`/teams/${fx.team.id}/environments`)).body.items[0];
    await owner().put(`/projects/${fx.project.id}/workspace`, { environmentId: env.id, rootPath: root, mode: "directory" });
    const src = (await owner().post(`/teams/${fx.team.id}/agent-sources`, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent" } })).body;
    ws.close();
    await until(async () => (await owner().get(`/teams/${fx.team.id}/runners`)).body.items[0].status === "offline", "offline");
    const run = await owner().post(`/projects/${fx.project.id}/runs`, { agentSourceId: src.id, input: [{ type: "text", text: "hi" }] });
    expect(run.status).toBe(201);
    await until(async () => (await owner().get(`/runs/${run.body.id}`)).body.status === "failed", "failed");
    expect((await owner().get(`/runs/${run.body.id}`)).body.stopReason).toBe("runner_offline");
  });
});

describe("runs REST permissions", () => {
  it("validates input and enforces roles / cross-team 404", async () => {
    const noSource = await owner().post(`/projects/${fx.project.id}/runs`, { agentSourceId: "src_nope", input: [{ type: "text", text: "x" }] });
    expect(noSource.status).toBe(422); // unknown id in the body: validation, not a missing resource
    const src = (await owner().post(`/teams/${fx.team.id}/agent-sources`, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent" } })).body;
    const noEnv = await owner().post(`/projects/${fx.project.id}/runs`, { agentSourceId: src.id, input: [{ type: "text", text: "x" }] });
    expect(noEnv.status).toBe(422);
    const badHarness = await owner().post(`/projects/${fx.project.id}/runs`, { agentSourceId: src.id, harness: { id: "nope", version: 1 }, input: [{ type: "text", text: "x" }] });
    expect(badHarness.status).toBe(422);
    expect((await owner().post(`/projects/${fx.project.id}/runs`, { agentSourceId: src.id, input: [] })).status).toBe(400);

    const viewer = await addUser(s, fx, "v@example.test", "viewer");
    expect((await api(s, viewer.token).post(`/projects/${fx.project.id}/runs`, { agentSourceId: src.id, input: [{ type: "text", text: "x" }] })).status).toBe(403);
    expect((await api(s, viewer.token).get(`/projects/${fx.project.id}/runs`)).status).toBe(200);
    const outsider = await addUser(s, fx, "o@example.test", null);
    expect((await api(s, outsider.token).get(`/projects/${fx.project.id}/runs`)).status).toBe(404);
    expect((await api(s, outsider.token).get(`/projects/${fx.project.id}/decisions`)).status).toBe(404);
    expect((await owner().get(`/runs/run_01ARZ3NDEKTSV4RRFFQ69G5FAV`)).status).toBe(404);
  });
});

describe("external sessions + MCP tools (F-21, D-0020)", () => {
  async function external() {
    const res = await owner().post(`/projects/${fx.project.id}/session-tokens`, { name: "Cursor" });
    expect(res.status).toBe(201);
    expect(res.body.token).toMatch(/^pact_x_/);
    return res.body as { token: string; runId: string };
  }

  it("lists the 8 tools with their effect", async () => {
    const x = await external();
    const { client } = await mcp(x.token);
    const tools = (await client.listTools()).tools;
    expect(tools.map((t) => t.name).sort()).toEqual(Object.keys(MCP_TOOLS).sort());
    for (const t of tools) expect(t._meta?.effect).toBe(MCP_TOOLS[t.name as keyof typeof MCP_TOOLS].effect);
    await client.close();
  });

  it("rejects missing / bad tokens with 401", async () => {
    const res = await fetch(`http://${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: "{}" });
    expect(res.status).toBe(401);
    await expect(mcp("pact_x_bogus")).rejects.toThrow();
  });

  it("each tool: positive path, bound to the project, actor external_session + runId", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id, { title: "MCP task", acceptanceCriteria: [{ text: "works" }] });
    const x = await external();
    const { call, client } = await mcp(x.token);

    const ctx = await call("pactui_get_context");
    expect(ctx.json.project).toMatchObject({ id: fx.project.id, goal: "Ship it" });
    expect(ctx.json.run.id).toBe(x.runId);
    expect((await call("pactui_get_context", { taskId: task.id })).json.task.id).toBe(task.id);

    expect((await call("pactui_list_tasks")).json.map((t: { id: string }) => t.id)).toContain(task.id);
    expect((await call("pactui_list_tasks", { status: ["done"] })).json).toEqual([]);
    expect((await call("pactui_get_task", { taskId: task.id })).json.title).toBe("MCP task");

    const created = await call("pactui_create_task", { title: "From MCP", acceptanceCriteria: ["a"] });
    expect(created.json).toMatchObject({ title: "From MCP", projectId: fx.project.id });

    const criterion = task.acceptanceCriteria[0]!.id;
    const updated = await call("pactui_update_task", { taskId: task.id, status: "in_progress", criterionMet: criterion, note: "開始了" });
    expect(updated.json.status).toBe("in_progress");
    expect(updated.json.acceptanceCriteria[0].met).toBe(true);

    const d = await call("pactui_request_decision", { question: "用哪個方案？", kind: "choice", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
    const decisionId = d.json.decisionId as string;
    expect((await call("pactui_get_decision", { decisionId })).json.status).toBe("open");
    const resolved = await owner().post(`/decisions/${decisionId}/resolve`, { optionId: "b" });
    expect(resolved.status).toBe(200);
    expect((await owner().post(`/decisions/${decisionId}/resolve`, { optionId: "a" })).status).toBe(409);
    expect((await call("pactui_get_decision", { decisionId })).json.resolution.optionId).toBe("b");

    expect((await call("pactui_post_message", { content: "哈囉" })).isError).toBe(false);

    const events = (await owner().get(`/events?scope=project:${fx.project.id}&limit=500`)).body.items as { type: string; actor: { kind: string; id: string; runId?: string } }[];
    const mine = events.filter((e) => ["task.created", "task.transitioned", "task.criterion_met", "decision.requested", "message.posted"].includes(e.type) && e.actor.kind === "external_session");
    expect(mine.length).toBeGreaterThanOrEqual(5);
    for (const e of mine) expect(e.actor).toMatchObject({ kind: "external_session", id: "Cursor", runId: x.runId });
    await client.close();
  });

  it("each tool: error paths (other project not found, bad input, bad transition)", async () => {
    const other = (await owner().post(`/teams/${fx.team.id}/projects`, { name: "Other" })).body;
    const otherTask = await createTask(s, fx.owner.token, other.id, { title: "elsewhere" });
    const x = await external();
    const { call, client } = await mcp(x.token);
    const notFound = (r: { isError: boolean; text: string }) => {
      expect(r.isError).toBe(true);
      expect(r.text).toMatch(/^not_found/);
    };
    notFound(await call("pactui_get_context", { projectId: other.id }));
    notFound(await call("pactui_list_tasks", { projectId: other.id }));
    notFound(await call("pactui_get_task", { taskId: otherTask.id }));
    notFound(await call("pactui_create_task", { projectId: other.id, title: "x" }));
    notFound(await call("pactui_update_task", { taskId: otherTask.id, status: "in_progress" }));
    notFound(await call("pactui_request_decision", { projectId: other.id, question: "q", kind: "approval" }));
    notFound(await call("pactui_get_decision", { decisionId: "dec_01ARZ3NDEKTSV4RRFFQ69G5FAV" }));
    notFound(await call("pactui_post_message", { projectId: other.id, content: "x" }));

    const task = await createTask(s, fx.owner.token, fx.project.id);
    const bad = await call("pactui_update_task", { taskId: task.id, status: "done" });
    expect(bad.isError).toBe(true);
    expect(bad.text).toMatch(/^(invalid_transition|conflict|validation_failed)/);
    expect((await call("pactui_update_task", { taskId: task.id, criterionMet: "nope" })).isError).toBe(true);
    const badInput = (await client.callTool({ name: "pactui_create_task", arguments: { title: "" } })) as { isError?: boolean };
    expect(badInput.isError).toBe(true);

    // Cancelling the external session revokes its token.
    expect((await owner().post(`/runs/${x.runId}/cancel`)).body.status).toBe("cancelled");
    await client.close();
    await expect(mcp(x.token)).rejects.toThrow();
  });

  it("personal tokens must name the project and respect membership", async () => {
    const { call, client } = await mcp(fx.owner.token);
    expect((await call("pactui_list_tasks")).text).toMatch(/^invalid_request/);
    expect((await call("pactui_list_tasks", { projectId: fx.project.id })).isError).toBe(false);
    await client.close();
    const outsider = await addUser(s, fx, "o@example.test", null);
    const o = await mcp(outsider.token);
    expect((await o.call("pactui_list_tasks", { projectId: fx.project.id })).text).toMatch(/^not_found/);
    await o.client.close();
  });
});
