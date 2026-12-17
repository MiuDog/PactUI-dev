/**
 * M1/M2 acceptance criteria that had no implementation before M2.5:
 * F-03 AC-6 personal tokens, F-05 AC-1 workspace roots on create, F-07 AC-3 subtask progress,
 * F-07 AC-5 blockedBy auto-resume, F-09 AC-5 decision expiry, F-18 AC-2 Ollama model check.
 */
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { RUNNER_PROTOCOL_VERSION, type Decision, type Task } from "@pactui/protocol";
import { api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
const owner = () => api(s, fx.owner.token);

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
});
afterEach(async () => {
  await s.close();
});

const transition = (taskId: string, to: string, reason?: string) => owner().post(`/tasks/${taskId}/transition`, { to, ...(reason ? { reason } : {}) });

async function decision(taskId?: string, timeoutSeconds?: number): Promise<Decision> {
  return s.agents.requestDecision(fx.owner.user, fx.project.id, {
    question: "要用哪個方案？",
    kind: "choice",
    options: [{ id: "a", label: "A" }, { id: "b", label: "B" }],
    ...(taskId ? { taskId } : {}),
    ...(timeoutSeconds ? { timeoutSeconds } : {}),
  });
}

describe("personal access tokens (F-03 AC-6)", () => {
  it("creates, lists, authenticates, and revokes", async () => {
    const created = await owner().post("/tokens", { name: "cli" });
    expect(created.status).toBe(201);
    expect(created.body.token).toMatch(/^pact_p_/);
    expect(created.body.info).toMatchObject({ name: "cli", kind: "personal", revokedAt: null });
    const pat = created.body.token as string;
    expect((await api(s, pat).get("/me")).status).toBe(200);

    const list = await owner().get("/tokens");
    expect(list.body.items.map((t: { id: string }) => t.id)).toEqual([created.body.info.id]);
    expect(JSON.stringify(list.body)).not.toContain(pat);

    expect((await owner().delete(`/tokens/${created.body.info.id}`)).status).toBe(204);
    expect((await api(s, pat).get("/me")).status).toBe(401);
    expect((await owner().get("/tokens")).body.items[0].revokedAt).not.toBeNull();
  });

  it("rejects past expiry, and another user's token is not found", async () => {
    expect((await owner().post("/tokens", { name: "old", expiresAt: "2000-01-01T00:00:00.000Z" })).status).toBe(422);
    const other = await s.services.registerUser(fx.owner.user, { email: "x@example.test", displayName: "X", password: "x-password" });
    const login = await api(s).post("/auth/login", { email: "x@example.test", password: "x-password" });
    const mine = await owner().post("/tokens", { name: "mine" });
    expect(other.id).toBeTruthy();
    expect((await api(s, login.body.token).delete(`/tokens/${mine.body.info.id}`)).status).toBe(404);
  });
});

describe("project workspace on create (F-05 AC-1)", () => {
  it("rejects an unknown environment and a root outside allowedRoots", async () => {
    const bad = await owner().post(`/teams/${fx.team.id}/projects`, {
      name: "Beta",
      workspace: { environmentId: "env_01J0000000000000000000000Z", rootPath: "/tmp/x", mode: "directory" },
    });
    expect(bad.status).toBe(422);

    // A runner environment with one allowed root.
    await s.app.listen({ host: "127.0.0.1", port: 0 });
    const addr = s.app.server.address();
    if (!addr || typeof addr === "string") throw new Error("no address");
    const root = mkdtempSync(path.join(os.tmpdir(), "pactui-gap-"));
    const code = (await owner().post(`/teams/${fx.team.id}/runners/pairing-codes`, {})).body.code;
    const paired = (await api(s).post("/runners/pair", { code, name: "box" })).body;
    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws/runner`, { headers: { authorization: `Bearer ${paired.token}` } });
    await new Promise<void>((resolve, reject) => (ws.once("open", () => resolve()), ws.once("error", reject)));
    const got: { type: string }[] = [];
    ws.on("message", (raw) => got.push(JSON.parse(String(raw))));
    ws.send(
      JSON.stringify({
        type: "hello",
        protocolVersion: RUNNER_PROTOCOL_VERSION,
        runnerId: paired.runnerId,
        kind: "host",
        version: "test",
        os: process.platform,
        arch: process.arch,
        environments: [{ envKey: "local", kind: "local", name: "local", allowedRoots: [root], capabilities: { agentCommands: {} } }],
      }),
    );
    for (let i = 0; i < 100 && !got.some((m) => m.type === "hello.result"); i++) await new Promise((r) => setTimeout(r, 20));
    const envId = (await owner().get(`/teams/${fx.team.id}/environments`)).body.items[0].id as string;

    const outside = await owner().post(`/teams/${fx.team.id}/projects`, {
      name: "Gamma",
      workspace: { environmentId: envId, rootPath: path.join(os.tmpdir(), "elsewhere-pactui"), mode: "directory" },
    });
    expect(outside.status).toBe(422);
    expect(outside.body.error.details.field).toBe("rootPath");
    const inside = await owner().post(`/teams/${fx.team.id}/projects`, {
      name: "Delta",
      workspace: { environmentId: envId, rootPath: path.join(root, "repo"), mode: "directory" },
    });
    expect(inside.status, JSON.stringify(inside.body)).toBe(201);
    expect(inside.body.workspace.rootPath).toBe(path.join(root, "repo"));
    // The failed attempts wrote nothing (the transaction rolled back).
    const names = (await owner().get(`/teams/${fx.team.id}/projects`)).body.items.map((p: { name: string }) => p.name);
    expect(names).toEqual(expect.arrayContaining(["Alpha", "Delta"]));
    expect(names).not.toContain("Gamma");
    ws.close();
    rmSync(root, { recursive: true, force: true });
  });
});

describe("subtask progress (F-07 AC-3)", () => {
  it("counts children done / not cancelled without bumping the parent's version", async () => {
    const parent = await createTask(s, fx.owner.token, fx.project.id, { title: "父任務" });
    const a = await createTask(s, fx.owner.token, fx.project.id, { title: "a", parentId: parent.id });
    const b = await createTask(s, fx.owner.token, fx.project.id, { title: "b", parentId: parent.id });
    await createTask(s, fx.owner.token, fx.project.id, { title: "c", parentId: parent.id });
    const get = async () => (await owner().get(`/tasks/${parent.id}`)).body as Task;
    expect((await get()).subtasks).toEqual({ done: 0, total: 3 });
    await transition(a.id, "in_progress");
    await transition(a.id, "done");
    await transition(b.id, "cancelled");
    expect((await get()).subtasks).toEqual({ done: 1, total: 2 });
    await transition(a.id, "in_progress"); // reopen
    expect((await get()).subtasks).toEqual({ done: 0, total: 2 });
    expect((await get()).version).toBe(parent.version);

    const live = await s.storage.projections.dump();
    await s.storage.transaction((tx) => tx.projections.clear());
    await s.core.rebuildProjections();
    expect(await s.storage.projections.dump()).toEqual(live);
  });
});

describe("blockedBy (F-07 AC-5)", () => {
  it("a blocked task resumes when its decision is resolved", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id, { title: "等決定" });
    const d = await decision(task.id);
    await transition(task.id, "in_progress");
    const set = await owner().patch(`/tasks/${task.id}`, { blockedBy: [{ kind: "decision", id: d.id }] });
    expect(set.status, JSON.stringify(set.body)).toBe(200);
    await transition(task.id, "blocked");
    expect((await owner().post(`/decisions/${d.id}/resolve`, { optionId: "a" })).status).toBe(200);
    const t = (await owner().get(`/tasks/${task.id}`)).body as Task;
    expect(t.status).toBe("in_progress");
    expect(t.blockedBy).toEqual([]);
    const events = (await owner().get(`/events?scope=project:${fx.project.id}&types=task.status_changed`)).body.items;
    expect(events.at(-1).payload).toMatchObject({ taskId: task.id, from: "blocked", to: "in_progress" });
  });

  it("waits for every blocker; a blocking task counts when done", async () => {
    const first = await createTask(s, fx.owner.token, fx.project.id, { title: "先做" });
    const d = await decision();
    const waiting = await createTask(s, fx.owner.token, fx.project.id, {
      title: "後做",
      blockedBy: [{ kind: "task", id: first.id }, { kind: "decision", id: d.id }],
    });
    expect(waiting.blockedBy).toHaveLength(2);
    await transition(waiting.id, "in_progress");
    await transition(waiting.id, "blocked");
    await transition(first.id, "in_progress");
    await transition(first.id, "done");
    let t = (await owner().get(`/tasks/${waiting.id}`)).body as Task;
    expect(t.status).toBe("blocked");
    expect(t.blockedBy).toEqual([{ kind: "decision", id: d.id }]);
    await owner().post(`/decisions/${d.id}/resolve`, { optionId: "b" });
    t = (await owner().get(`/tasks/${waiting.id}`)).body as Task;
    expect(t.status).toBe("in_progress");
  });

  it("validates blockers", async () => {
    const t = await createTask(s, fx.owner.token, fx.project.id);
    expect((await owner().patch(`/tasks/${t.id}`, { blockedBy: [{ kind: "task", id: t.id }] })).status).toBe(422);
    expect((await owner().patch(`/tasks/${t.id}`, { blockedBy: [{ kind: "decision", id: "dec_01J0000000000000000000000Z" }] })).status).toBe(422);
  });
});

describe("decision expiry (F-09 AC-5)", () => {
  it("expires open decisions after their timeout; resolving afterwards is a conflict", async () => {
    const d = await decision(undefined, 30);
    expect(d.expiresAt).not.toBeNull();
    expect(await s.agents.expireDue(new Date(Date.now() + 10_000))).toBe(0);
    expect(await s.agents.expireDue(new Date(Date.now() + 31_000))).toBe(1);
    const after = (await owner().get(`/decisions/${d.id}`)).body as Decision;
    expect(after.status).toBe("expired");
    expect((await owner().post(`/decisions/${d.id}/resolve`, { optionId: "a" })).status).toBe(409);
    const open = (await owner().get(`/projects/${fx.project.id}/decisions?status=open`)).body.items;
    expect(open).toHaveLength(0);
    // Without a timeout it never expires.
    const forever = await decision();
    expect(forever.expiresAt).toBeNull();
    expect(await s.agents.expireDue(new Date(Date.now() + 365 * 86_400_000))).toBe(0);
  });
});

describe("Ollama availability (F-18 AC-2)", () => {
  let ollama: Server;
  let url: string;
  let models: string[] = ["llama3.2:latest"];
  beforeEach(async () => {
    ollama = createServer((req, res) => {
      if (req.url === "/api/tags") {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ models: models.map((name) => ({ name })) }));
      } else res.writeHead(404).end();
    });
    await new Promise<void>((r) => ollama.listen(0, "127.0.0.1", () => r()));
    const a = ollama.address();
    url = `http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`;
  });
  afterEach(() => new Promise<void>((r) => ollama.close(() => r())));

  it("reports available / model_not_found / ollama_offline", async () => {
    const created = await owner().post(`/teams/${fx.team.id}/agent-sources`, { kind: "ollama", name: "local", config: { baseUrl: url, model: "llama3.2" } });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    expect((await owner().get(`/teams/${fx.team.id}/agent-sources`)).body.items[0].availability[0].reason).toBe("not_checked");
    expect((await owner().post(`/agent-sources/${id}/check`)).body.availability[0]).toMatchObject({ status: "available" });
    models = ["qwen2.5"];
    expect((await owner().post(`/agent-sources/${id}/check`)).body.availability[0]).toMatchObject({ status: "unavailable", reason: "model_not_found" });
    await new Promise<void>((r) => ollama.close(() => r()));
    ollama = createServer();
    expect((await owner().post(`/agent-sources/${id}/check`)).body.availability[0]).toMatchObject({ status: "unavailable", reason: "ollama_offline" });
  });
});
