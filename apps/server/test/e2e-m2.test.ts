/**
 * M2 end-to-end (spec/08 §3 demo): server + in-process Host Runner + mock agent over real stdio / WS / MCP.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type { Decision, Run, ServerMessage, Task, Transcript } from "@pactui/protocol";
import { startRunner, type RunnerHandle } from "@pactui/runner";
import { api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
let httpBase: string;
let root: string;
let runner: RunnerHandle | null = null;
let envId: string;
let lastRunId: string | null = null;

async function waitFor<T>(fn: () => Promise<T | undefined | null | false>, label: string, ms = 15_000): Promise<T> {
  const until = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > until) {
      const last = lastRunId ? JSON.stringify(await getRun(lastRunId)) : "";
      throw new Error(`timeout waiting for ${label} ${last}`);
    }
    await new Promise((r) => setTimeout(r, 50));
  }
}

const owner = () => api(s, fx.owner.token);
const getRun = async (id: string) => (await owner().get(`/runs/${id}`)).body as Run;
const runReaches = (id: string, statuses: string[]) =>
  waitFor(async () => {
    const r = await getRun(id);
    return statuses.includes(r.status) ? r : null;
  }, `run ${id} in ${statuses.join("/")}`);
const openDecision = (projectId: string) =>
  waitFor(async () => ((await owner().get(`/projects/${projectId}/decisions?status=open`)).body.items as Decision[])[0], "open decision");

async function createSource(script?: unknown): Promise<string> {
  const env = script ? { PACTUI_MOCK_SCRIPT_JSON: JSON.stringify(script) } : {};
  const res = await owner().post(`/teams/${fx.team.id}/agent-sources`, {
    kind: "acp",
    name: "mock",
    config: { command: "pactui-mock-agent", args: [], env },
  });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

async function startRun(sourceId: string, task: Task | null, harness: { id: string; version: number } | null = { id: "builtin.focus", version: 1 }) {
  const res = await owner().post(`/projects/${fx.project.id}/runs`, {
    harness,
    agentSourceId: sourceId,
    ...(task ? { taskId: task.id } : {}),
    input: [{ type: "text", text: "請處理這個任務" }],
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  lastRunId = res.body.id;
  return res.body as Run;
}

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
  await s.app.listen({ host: "127.0.0.1", port: 0 });
  const addr = s.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  httpBase = `http://127.0.0.1:${addr.port}`;
  root = mkdtempSync(path.join(os.tmpdir(), "pactui-e2e-ws-"));

  // Pair a runner with a one-time code (F-22 AC-1).
  const code = await owner().post(`/teams/${fx.team.id}/runners/pairing-codes`, { kind: "host" });
  expect(code.status).toBe(201);
  const paired = await api(s).post("/runners/pair", { code: code.body.code, name: "e2e-box" });
  expect(paired.status).toBe(201);
  expect((await api(s).post("/runners/pair", { code: code.body.code, name: "again" })).status).not.toBe(201);

  runner = startRunner({ url: httpBase, runnerId: paired.body.runnerId, token: paired.body.token, allowedRoots: [root], log: () => {} });
  await runner.whenOnline();
  const envs = await waitFor(async () => {
    const items = (await owner().get(`/teams/${fx.team.id}/environments`)).body.items as { id: string; status: string }[];
    return items.length && items[0]!.status === "available" ? items : null;
  }, "environment available");
  envId = envs[0]!.id;
  const bound = await owner().put(`/projects/${fx.project.id}/workspace`, { environmentId: envId, rootPath: root, mode: "directory" });
  expect(bound.status, JSON.stringify(bound.body)).toBe(200);
});

afterEach(async () => {
  await runner?.stop();
  runner = null;
  await s.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

describe("M2 demo end-to-end", () => {
  it("runs the mock agent: chunks, transcript, permission decision, file write with diff, task in_review, completed", async () => {
    // Live chunks over the project subscription.
    const ws = new WebSocket(`${httpBase.replace("http", "ws")}/ws?token=${encodeURIComponent(fx.owner.token)}`);
    const messages: ServerMessage[] = [];
    ws.on("message", (raw) => messages.push(JSON.parse(String(raw)) as ServerMessage));
    await new Promise<void>((resolve, reject) => (ws.once("open", () => resolve()), ws.once("error", reject)));
    ws.send(JSON.stringify({ op: "subscribe", id: "p", scope: { kind: "project", id: fx.project.id } }));
    await waitFor(async () => messages.some((m) => m.op === "subscribed"), "subscribed");

    const task = await createTask(s, fx.owner.token, fx.project.id, { title: "跑測試", acceptanceCriteria: [{ text: "測試通過" }] });
    const sourceId = await createSource();
    const run = await startRun(sourceId, task);
    expect(run).toMatchObject({ status: "pending", origin: "web", taskId: task.id });

    // Permission → Decision (F-17), run waits.
    const decision = await openDecision(fx.project.id);
    expect(decision).toMatchObject({ kind: "permission", runId: run.id, taskId: task.id, status: "open" });
    expect(decision.question).toContain("npm test");
    expect((await getRun(run.id)).status).toBe("waiting_decision");
    const allow = decision.options.find((o) => o.id === "allow")!;
    const t0 = Date.now();
    const resolved = await owner().post(`/decisions/${decision.id}/resolve`, { optionId: allow.id });
    expect(resolved.status).toBe(200);
    expect(resolved.body.resolution.by).toMatchObject({ kind: "user", id: fx.owner.user.id });
    expect((await owner().post(`/decisions/${decision.id}/resolve`, { optionId: allow.id })).status).toBe(409);
    await waitFor(async () => (await getRun(run.id)).status !== "waiting_decision", "run resumed", 2000);
    expect(Date.now() - t0).toBeLessThan(2000);

    const done = await runReaches(run.id, ["completed", "failed", "cancelled"]);
    expect(done.status, JSON.stringify(done)).toBe("completed");
    expect(done.usage.durationMs).toBeGreaterThanOrEqual(0);

    // The file was written in the workspace through the runner.
    const written = path.join(root, "pactui-mock-result.md");
    expect(existsSync(written)).toBe(true);
    expect(readFileSync(written, "utf8")).toContain("模擬 agent 的結果");

    // Transcript: user message, thought, agent message, plan, tool calls with a diff, status entries.
    const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
    const kinds = new Set(tr.entries.map((e) => e.kind));
    for (const k of ["message", "thought", "plan", "tool_call", "status"]) expect(kinds, k).toContain(k);
    const agentMsgs = tr.entries.filter((e) => e.kind === "message" && e.role === "agent");
    expect(agentMsgs.map((m) => (m.kind === "message" ? JSON.stringify(m.content) : "")).join("")).toContain("好的，我來處理這個任務。");
    const plans = tr.entries.filter((e) => e.kind === "plan");
    expect(plans).toHaveLength(1); // replaced in place
    const diffs = tr.entries.flatMap((e) => (e.kind === "tool_call" ? e.diffs : []));
    expect(diffs.some((d) => d.path.endsWith("pactui-mock-result.md") && d.newText.includes("模擬"))).toBe(true);

    // Task moved to in_review; the MCP update was made by the agent actor bound to the run.
    const t = (await owner().get(`/tasks/${task.id}`)).body as Task;
    expect(t.status).toBe("in_review");
    const events = (await owner().get(`/events?scope=project:${fx.project.id}&limit=500`)).body.items as {
      type: string;
      actor: { kind: string; id: string; runId?: string };
      payload: Record<string, unknown>;
    }[];
    const agentNote = events.find((e) => e.type === "message.posted" && e.actor.kind === "agent" && e.actor.runId === run.id);
    expect(agentNote, "agent actor message via MCP").toBeTruthy();
    expect(agentNote!.actor.id).toBe(sourceId);

    // Chunks arrived over WS for this run.
    const chunks = messages.filter((m): m is Extract<ServerMessage, { op: "chunk" }> => m.op === "chunk" && m.runId === run.id);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.map((c) => c.text).join("")).toContain("好的");
    ws.close();

    // F-01 AC-4 with M2 events: dropping and rebuilding projections reproduces them exactly.
    const live = await s.storage.projections.dump();
    for (const t of ["runs", "transcript_entries", "decisions", "runners", "environments", "agent_sources"]) expect((live as Record<string, unknown[]>)[t]?.length, t).toBeGreaterThan(0);
    await s.storage.transaction((tx) => tx.projections.clear());
    await s.core.rebuildProjections();
    expect(await s.storage.projections.dump()).toEqual(live);
  }, 60_000);

  it("reject: the tool call fails, nothing is written, the decision records the rejection", async () => {
    const task = await createTask(s, fx.owner.token, fx.project.id, { title: "拒絕路徑" });
    const run = await startRun(await createSource(), task, null);
    const decision = await openDecision(fx.project.id);
    const res = await owner().post(`/decisions/${decision.id}/resolve`, { optionId: "reject" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "resolved", resolution: { optionId: "reject" } });
    const done = await runReaches(run.id, ["completed", "failed", "cancelled"]);
    expect(done.status).toBe("completed");
    expect(existsSync(path.join(root, "pactui-mock-result.md"))).toBe(false);
    const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
    expect(tr.entries.some((e) => e.kind === "tool_call" && e.status === "failed")).toBe(true);
    expect(((await owner().get(`/tasks/${task.id}`)).body as Task).status).not.toBe("in_review");
  }, 60_000);

  it("allow_always records project.tool_allowed and skips the next identical request", async () => {
    const perm = { type: "permission", title: "執行 lint", kind: "execute" };
    const script = { steps: [perm, { type: "tool_done" }, perm, { type: "tool_done" }, { type: "message", text: "完成" }] };
    const run = await startRun(await createSource(script), null, null);
    const decision = await openDecision(fx.project.id);
    expect((await owner().post(`/decisions/${decision.id}/resolve`, { optionId: "always" })).status).toBe(200);
    await waitFor(async () => {
      const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
      return tr.entries.filter((e) => e.kind === "tool_call" && e.status === "completed").length === 2;
    }, "both tool calls completed");
    const all = (await owner().get(`/projects/${fx.project.id}/decisions`)).body.items as Decision[];
    expect(all).toHaveLength(1);
    const events = (await owner().get(`/events?scope=project:${fx.project.id}&limit=500`)).body.items as { type: string }[];
    expect(events.filter((e) => e.type === "project.tool_allowed")).toHaveLength(1);
    await owner().post(`/runs/${run.id}/cancel`);
  }, 60_000);

  it("ACP record/replay: every recorded session/update type becomes the right events (F-19 AC-5)", async () => {
    const recording = JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", "acp-recording.json"), "utf8")) as { updates: Record<string, unknown>[] };
    const sourceId = await createSource({ steps: recording.updates.map((update) => ({ type: "raw", update })) });
    const run = await startRun(sourceId, null, null);
    // Passthrough without a task waits for input after the turn; wait for the last message instead.
    await waitFor(async () => {
      const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
      return tr.entries.some((e) => e.kind === "message" && e.role === "agent" && JSON.stringify(e.content).includes("已修好"));
    }, "replayed turn");
    const events = (await owner().get(`/events?scope=project:${fx.project.id}&limit=500`)).body.items as { type: string; payload: Record<string, any> }[];
    const mine = events.filter((e) => e.payload.runId === run.id);
    const count = (t: string) => mine.filter((e) => e.type === t).length;
    expect(count("tool_call.started")).toBe(3);
    expect(count("tool_call.completed")).toBe(3);
    expect(count("plan.updated")).toBe(2);
    expect(mine.filter((e) => e.type === "message.posted" && e.payload.kind === "thought")).toHaveLength(1);
    const agentText = mine
      .filter((e) => e.type === "message.posted" && e.payload.role === "agent" && e.payload.kind === "message")
      .map((e) => e.payload.content.map((b: { text?: string }) => b.text ?? "").join(""));
    expect(agentText).toEqual(["我先讀檔，再修改。", "已修好 sum.ts。"]);
    // No event for user_message_chunk / available_commands_update / current_mode_update.
    expect(mine.some((e) => JSON.stringify(e.payload).includes("請修好測試"))).toBe(false);
    const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
    const calls = tr.entries.filter((e) => e.kind === "tool_call");
    expect(calls.map((c) => (c.kind === "tool_call" ? [c.toolCallId, c.toolKind, c.status] : []))).toEqual([
      ["rec-1", "read", "completed"],
      ["rec-2", "edit", "completed"],
      ["rec-3", "execute", "failed"],
    ]);
    const edit = calls.find((c) => c.kind === "tool_call" && c.toolCallId === "rec-2");
    expect(edit && edit.kind === "tool_call" ? edit.diffs : []).toEqual([{ path: "sum.ts", oldText: "return a - b;", newText: "return a + b;" }]);
    const read = calls.find((c) => c.kind === "tool_call" && c.toolCallId === "rec-1");
    expect(read && read.kind === "tool_call" ? read.locations : []).toEqual([{ path: "sum.test.ts", line: 3 }]);
    await owner().post(`/runs/${run.id}/cancel`);
  }, 60_000);

  it("cancel: session/cancel ends the run as cancelled", async () => {
    const script = { steps: [{ type: "message", text: "開始" }, { type: "delay", ms: 30_000 }, { type: "message", text: "不應出現" }] };
    const run = await startRun(await createSource(script), null);
    await waitFor(async () => {
      const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
      return (await getRun(run.id)).status === "running" && tr.entries.some((e) => e.kind === "status" && e.status === "running");
    }, "running");
    await new Promise((r) => setTimeout(r, 300));
    const res = await owner().post(`/runs/${run.id}/cancel`);
    expect(res.status).toBe(200);
    const done = await runReaches(run.id, ["completed", "failed", "cancelled"]);
    expect(done.status).toBe("cancelled");
    const tr = (await owner().get(`/runs/${run.id}/transcript`)).body as Transcript;
    expect(JSON.stringify(tr)).not.toContain("不應出現");
  }, 60_000);

  it("runner disconnect: the run fails with runner_offline", async () => {
    const script = { steps: [{ type: "message", text: "開始" }, { type: "delay", ms: 30_000 }] };
    const run = await startRun(await createSource(script), null);
    // Text chunks are folded into the transcript at segment end; the open session marks the agent as live.
    await waitFor(async () => (await getRun(run.id)).sessions.length > 0, "agent session opened");
    await new Promise((r) => setTimeout(r, 300));
    runner!.dropConnection();
    const done = await runReaches(run.id, ["completed", "failed", "cancelled"]);
    expect(done.status).toBe("failed");
    expect(done.stopReason).toBe("runner_offline");
  }, 60_000);
});
