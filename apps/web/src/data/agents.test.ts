import type { Decision, PactEvent, Run, Transcript } from "@pactui/protocol";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { applyChunk, applyDecisionEvent, applyRunEvent, applyTranscriptEvent, isStreaming, openDecisions, streamId, type Chunk } from "./agentCache";
import { ak, resolveDecision } from "./agentQueries";
import { createMockClient } from "../test/fake/mockClient";
import { applyAgentEvent, applyChunkToCache } from "./realtime";
import { SEED_USERS } from "../test/fake/seed";

async function until<T>(fn: () => T | undefined | false, ms = 4000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - start > ms) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function setup(opts: Parameters<typeof createMockClient>[0] = {}) {
  let token: string | null = null;
  const client = createMockClient({ latency: 0, simulate: false, agentSpeed: 0, pairingDelayMs: 20, getToken: () => token, ...opts });
  token = (await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password })).token;
  const me = await client.me();
  const team = me.teams[0]!;
  const project = (await client.projects.list(team.id)).items.find((p) => p.name === "新版結帳流程")!;
  const tasks = (await client.tasks.list(project.id)).items;
  const mock = (await client.agentSources.list(team.id)).items.find((s) => s.source.kind === "acp" && s.source.config.command === "pactui-mock-agent")!;
  return { client, team, project, tasks, mockSource: mock.source };
}

const noStream = (t: Transcript) => t.entries.filter((e) => !isStreaming(e));

describe("mock run lifecycle", () => {
  it("streams, asks for permission, continues after the answer and moves the task to review", async () => {
    const { client, project, tasks, mockSource } = await setup();
    const task = tasks.find((t) => t.status === "todo")!;
    const events: PactEvent[] = [];
    const chunks: Chunk[] = [];
    const off = client.realtime.subscribe({ kind: "project", id: project.id }, { onEvent: (e) => events.push(e), onChunk: (c) => chunks.push(c) });

    const run = await client.runs.create(project.id, { agentSourceId: mockSource.id, harness: { id: "builtin.focus", version: 1 }, taskId: task.id, input: [{ type: "text", text: "加上幣別檢查" }] });
    expect(run.status).toBe("pending");
    const requested = await until(() => events.find((e) => e.type === "decision.requested"));
    expect((await client.runs.get(run.id)).status).toBe("waiting_decision");
    expect(chunks.length).toBeGreaterThan(3);

    const decision = (await client.decisions.list(project.id, { status: ["open"] })).items.find((d) => d.runId === run.id)!;
    expect(decision.id).toBe((requested.payload as { decisionId: string }).decisionId);
    expect(decision.options.map((o) => o.permissionKind)).toEqual(["allow_once", "allow_always", "reject_once", "reject_always"]);
    await client.decisions.resolve(decision.id, { optionId: "allow_once" });

    await until(() => events.find((e) => e.type === "run.completed"));
    off();
    const final = await client.runs.get(run.id);
    expect(final.status).toBe("completed");
    expect(final.usage.inputTokens).toBeGreaterThan(0);
    expect((await client.tasks.get(task.id)).status).toBe("in_review");
    const transcript = await client.runs.transcript(run.id);
    const edit = transcript.entries.find((e) => e.kind === "tool_call" && e.toolKind === "edit");
    expect(edit && edit.kind === "tool_call" && edit.diffs.length).toBe(1);
    expect(transcript.entries.some(isStreaming)).toBe(false);
  });

  it("client-side folding of events and chunks reproduces the server projections", async () => {
    const { client, project, mockSource } = await setup();
    const qc = new QueryClient();
    qc.setQueryData(ak.runs(project.id), (await client.runs.list(project.id)).items);
    qc.setQueryData(ak.decisions(project.id), (await client.decisions.list(project.id)).items);
    let sawLive = false;
    const off = client.realtime.subscribe(
      { kind: "project", id: project.id },
      {
        onEvent: (e) => {
          // Deliver every event twice: folds must be idempotent.
          applyAgentEvent(qc, e);
          applyAgentEvent(qc, e);
        },
        onChunk: (c) => {
          applyChunkToCache(qc, c);
          sawLive ||= qc.getQueryData<Transcript>(ak.transcript(c.runId))!.entries.some(isStreaming);
        },
      },
    );
    const run = await client.runs.create(project.id, { agentSourceId: mockSource.id, input: [{ type: "text", text: "整理 README" }] });
    qc.setQueryData(ak.transcript(run.id), await client.runs.transcript(run.id));

    await until(() => qc.getQueryData<Decision[]>(ak.decisions(project.id))!.find((d) => d.runId === run.id && d.status === "open"));
    expect(qc.getQueryData<Run[]>(ak.runs(project.id))!.find((r) => r.id === run.id)!.status).toBe("waiting_decision");
    const open = openDecisions(qc.getQueryData<Decision[]>(ak.decisions(project.id))!).find((d) => d.runId === run.id)!;
    await client.decisions.resolve(open.id, { optionId: "reject_once" });
    await until(() => qc.getQueryData<Run[]>(ak.runs(project.id))!.find((r) => r.id === run.id)!.status === "completed");
    await new Promise((r) => setTimeout(r, 60));
    off();

    expect(sawLive).toBe(true);
    const cached = qc.getQueryData<Transcript>(ak.transcript(run.id))!;
    const server = await client.runs.transcript(run.id);
    expect(noStream(cached).map((e) => `${e.kind}:${e.id}`)).toEqual(server.entries.map((e) => `${e.kind}:${e.id}`));
    expect(cached.entries.some(isStreaming)).toBe(false);
    expect(qc.getQueryData<Run[]>(ak.runs(project.id))!.find((r) => r.id === run.id)).toEqual(await client.runs.get(run.id));
    const resolved = qc.getQueryData<Decision[]>(ak.decisions(project.id))!.find((d) => d.id === open.id)!;
    expect(resolved.status).toBe("resolved");
    expect(resolved.resolution?.optionId).toBe("reject_once");
  });

  it("cancelling closes open decisions and fails pending tool calls", async () => {
    const { client, project, mockSource } = await setup();
    const run = await client.runs.create(project.id, { agentSourceId: mockSource.id, input: [{ type: "text", text: "跑一次" }] });
    // wait for the permission request
    for (let i = 0; i < 200 && (await client.runs.get(run.id)).status !== "waiting_decision"; i++) await new Promise((r) => setTimeout(r, 10));
    const cancelled = await client.runs.cancel(run.id);
    expect(cancelled.status).toBe("cancelled");
    const decisions = (await client.decisions.list(project.id)).items.filter((x) => x.runId === run.id);
    expect(decisions.every((x) => x.status === "cancelled")).toBe(true);
    const t = await client.runs.transcript(run.id);
    expect(t.entries.some((e) => e.kind === "tool_call" && (e.status === "pending" || e.status === "in_progress"))).toBe(false);
  });
});

describe("decisions", () => {
  it("a second answer gets 409 and resolveDecision returns the actual resolution", async () => {
    const { client, project } = await setup();
    const open = (await client.decisions.list(project.id, { status: ["open"] })).items.find((d) => d.kind === "choice")!;
    const first = await resolveDecision(client, open.id, { optionId: open.options[0]!.id });
    expect(first.conflict).toBe(false);
    expect(first.decision.status).toBe("resolved");
    await expect(client.decisions.resolve(open.id, { optionId: open.options[1]!.id })).rejects.toMatchObject({ status: 409, code: "conflict" });
    const second = await resolveDecision(client, open.id, { optionId: open.options[1]!.id });
    expect(second.conflict).toBe(true);
    expect(second.decision.resolution?.optionId).toBe(open.options[0]!.id);
  });

  it("folds ignore events at or below the cached version", () => {
    const base: Decision = {
      id: "dec_01JF0000000000000000000001" as Decision["id"],
      projectId: "prj_01JF0000000000000000000001" as Decision["projectId"],
      runId: null,
      taskId: null,
      kind: "choice",
      question: "?",
      context: {},
      options: [{ id: "a", label: "A" }],
      status: "open",
      resolution: null,
      expiresAt: null,
      requestedBy: { kind: "user", id: "usr_1" },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      version: 10,
    };
    const ev = (seq: number) =>
      ({ id: `evt_${seq}`, type: "decision.resolved", schemaVersion: 1, scope: { kind: "project", id: base.projectId }, seq, occurredAt: "2026-01-01T00:01:00.000Z", actor: { kind: "user", id: "usr_1" }, payload: { decisionId: base.id, optionId: "a", text: null } }) as unknown as PactEvent;
    const list = [base];
    expect(applyDecisionEvent(list, ev(9))).toBe(list);
    const next = applyDecisionEvent(list, ev(11));
    expect(next[0]!.status).toBe("resolved");
    expect(applyDecisionEvent(next, ev(11))).toBe(next);
    expect(applyRunEvent([], ev(12))).toEqual([]);
  });
});

describe("streaming", () => {
  it("chunks build one live entry per session and kind; message.posted replaces it", () => {
    const runId = "run_01JF0000000000000000000009";
    let t: Transcript = { runId: runId as Transcript["runId"], entries: [] };
    t = applyChunk(t, { runId, sessionId: "ses_1", kind: "message", text: "Hel" });
    t = applyChunk(t, { runId, sessionId: "ses_1", kind: "message", text: "lo" });
    t = applyChunk(t, { runId, sessionId: "ses_1", kind: "thought", text: "hmm" });
    expect(t.entries.map((e) => e.id)).toEqual([streamId("ses_1", "message"), streamId("ses_1", "thought")]);
    const live = t.entries[0]!;
    expect(live.kind === "message" && live.content[0]!.type === "text" && live.content[0]!.text).toBe("Hello");
    const posted = {
      id: "evt_x",
      type: "message.posted",
      schemaVersion: 1,
      scope: { kind: "project", id: "prj_01JF0000000000000000000001" },
      seq: 40,
      occurredAt: "2026-01-01T00:00:00.000Z",
      actor: { kind: "agent", id: "src_1", runId },
      payload: { messageId: "msg_1", runId, sessionId: "ses_1", channel: { kind: "session", id: "ses_1" }, role: "agent", kind: "message", content: [{ type: "text", text: "Hello" }] },
    } as unknown as PactEvent;
    t = applyTranscriptEvent(t, posted);
    expect(t.entries.map((e) => e.id)).toEqual([streamId("ses_1", "thought"), "msg_1"]);
    expect(applyTranscriptEvent(t, posted)).toBe(t);
  });
});

describe("runners and agent sources", () => {
  it("a pairing code brings a runner online and makes sources available", async () => {
    const { client, team } = await setup({ runners: "none" });
    const qc = new QueryClient();
    qc.setQueryData(ak.runners(team.id), (await client.runners.list(team.id)).items);
    qc.setQueryData(ak.environments(team.id), (await client.environments.list(team.id)).items);
    const before = (await client.agentSources.list(team.id)).items;
    expect(before.every((s) => s.availability.every((a) => a.status !== "available"))).toBe(true);
    const off = client.realtime.subscribe({ kind: "workspace", id: team.id }, { onEvent: (e) => applyAgentEvent(qc, e) });
    const code = await client.runners.createPairingCode(team.id);
    expect(code.code).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(new Date(code.expiresAt).getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
    await until(() => qc.getQueryData<{ status: string }[]>(ak.runners(team.id))!.find((r) => r.status === "online"));
    await until(() => qc.getQueryData<{ status: string }[]>(ak.environments(team.id))!.find((e) => e.status === "available"), 3000);
    off();
    const after = (await client.agentSources.list(team.id)).items;
    expect(after.some((s) => s.availability.some((a) => a.status === "available"))).toBe(true);
  });

  it("masks env values and rejects workspace roots outside allowedRoots", async () => {
    const { client, team, project } = await setup();
    const created = await client.agentSources.create(team.id, { kind: "acp", name: "自訂", config: { command: "my-agent", args: ["--acp"], env: { TOKEN: "s3cret" } } });
    expect(created.kind === "acp" && created.config.env.TOKEN).toBe("***");
    const envs = (await client.environments.list(team.id)).items;
    const local = envs.find((e) => e.kind === "local")!;
    await expect(client.projects.bindWorkdir(project.id, { environmentId: local.id, rootPath: "E:\\elsewhere", mode: "directory", isolation: "project" })).rejects.toMatchObject({ status: 422 });
    const p = await client.projects.bindWorkdir(project.id, { environmentId: local.id, rootPath: "D:\\Projects\\shop", mode: "directory", isolation: "project" });
    expect(p.workdir?.rootPath).toBe("D:\\Projects\\shop");
  });
});
