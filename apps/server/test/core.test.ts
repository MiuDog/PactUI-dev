import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TASK_TRANSITIONS, TaskStatus, type Task } from "@pactui/protocol";
import { Core } from "../src/core/core.js";
import { applyEvent } from "../src/core/reducer.js";
import { SqliteStorage } from "../src/storage/sqlite.js";
import { addUser, api, createTask, setupFixture, startTestServer, type TestServer } from "./helpers.js";

let s: TestServer;
beforeEach(async () => {
  s = await startTestServer();
});
afterEach(async () => {
  await s.close();
});

/** Shortest path of allowed transitions from todo to `target`. */
function pathTo(target: TaskStatus): TaskStatus[] {
  const prev = new Map<TaskStatus, TaskStatus | null>([["todo", null]]);
  const queue: TaskStatus[] = ["todo"];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const n of TASK_TRANSITIONS[cur]) if (!prev.has(n)) (prev.set(n, cur), queue.push(n));
  }
  const out: TaskStatus[] = [];
  for (let c: TaskStatus | null = target; c && c !== "todo"; c = prev.get(c) ?? null) out.unshift(c);
  return out;
}

describe("task state machine (F-07 AC-2)", () => {
  it("accepts every allowed transition and rejects every other pair with 422", async () => {
    const fx = await setupFixture(s);
    const owner = api(s, fx.owner.token);
    for (const from of TaskStatus.options) {
      for (const to of TaskStatus.options) {
        const t = await createTask(s, fx.owner.token, fx.project.id, { title: `${from}->${to}` });
        for (const step of pathTo(from)) {
          const r = await owner.post(`/tasks/${t.id}/transition`, { to: step, reason: "path" });
          expect(r.status, `${t.status} -> ${step}`).toBe(200);
        }
        const res = await owner.post(`/tasks/${t.id}/transition`, { to, reason: "test" });
        const allowed = TASK_TRANSITIONS[from].includes(to);
        expect(res.status, `${from} -> ${to}`).toBe(allowed ? 200 : 422);
        if (!allowed) expect(res.body.error.code).toBe("invalid_transition");
        else expect((res.body as Task).status).toBe(to);
      }
    }
  });
});

describe("event log", () => {
  it("assigns contiguous seq per scope and rejects a stale expectedSeq", async () => {
    const fx = await setupFixture(s);
    const actor = { kind: "user", id: fx.owner.user.id } as const;
    const scope = { kind: "project", id: fx.project.id } as const;
    const head = await s.storage.events.headSeq(fx.project.id);
    const { events } = await s.core.execute(actor, async (ctx) => {
      await ctx.emit(scope, "project.updated", { goal: "g1" }, { expectedSeq: head });
      await ctx.emit(scope, "project.updated", { goal: "g2" });
    });
    expect(events.map((e) => e.seq)).toEqual([head + 1, head + 2]);
    await expect(
      s.core.execute(actor, (ctx) => ctx.emit(scope, "project.updated", { goal: "g3" }, { expectedSeq: head })),
    ).rejects.toMatchObject({ code: "conflict" });
    // The failed transaction left nothing behind.
    expect(await s.storage.events.headSeq(fx.project.id)).toBe(head + 2);
    expect((await s.storage.projections.getProject(fx.project.id))?.goal).toBe("g2");
  });

  it("rejects invalid payloads and rolls back the whole command", async () => {
    const fx = await setupFixture(s);
    const actor = { kind: "user", id: fx.owner.user.id } as const;
    const scope = { kind: "project", id: fx.project.id } as const;
    const head = await s.storage.events.headSeq(fx.project.id);
    await expect(
      s.core.execute(actor, async (ctx) => {
        await ctx.emit(scope, "project.updated", { goal: "ok" });
        await ctx.emit(scope, "task.unassigned", { taskId: "nope" } as never);
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(await s.storage.events.headSeq(fx.project.id)).toBe(head);
  });

  it("reducer is deterministic on an empty in-memory store", async () => {
    const fx = await setupFixture(s);
    await createTask(s, fx.owner.token, fx.project.id);
    const mem = new SqliteStorage(":memory:");
    await mem.transaction(async (tx) => {
      for await (const e of s.storage.events.readAll()) await applyEvent(tx.projections, e);
    });
    expect(await mem.projections.dump()).toEqual(await s.storage.projections.dump());
    await mem.close();
  });
});

describe("projection rebuild (F-01 AC-4)", () => {
  it("rebuild after dropping projections equals the live projections (hash)", async () => {
    const fx = await setupFixture(s);
    const owner = api(s, fx.owner.token);
    const viewer = await addUser(s, fx, "v@example.test", "viewer");
    await owner.post("/teams", { name: "Second" });
    await owner.patch(`/teams/${fx.team.id}`, { name: "Renamed", settings: { a: 1 } });
    await owner.patch(`/teams/${fx.team.id}/members/${viewer.user.id}`, { role: "member" });
    const tasks = [];
    for (let i = 0; i < 5; i++) tasks.push(await createTask(s, fx.owner.token, fx.project.id, { title: `T${i}`, labels: [`l${i}`] }));
    await owner.post(`/tasks/${tasks[0]!.id}/transition`, { to: "in_progress" });
    await owner.post(`/tasks/${tasks[0]!.id}/transition`, { to: "done" });
    await owner.post(`/tasks/${tasks[1]!.id}/assign`, { kind: "user", id: viewer.user.id });
    await owner.patch(`/tasks/${tasks[2]!.id}`, { description: "d", acceptanceCriteria: [{ id: "ac1", text: "x", met: true }] });
    await owner.post(`/projects/${fx.project.id}/archive`);
    await owner.post(`/projects/${fx.project.id}/reopen`);
    await owner.patch(`/projects/${fx.project.id}`, { goal: "new goal" });
    await owner.delete(`/teams/${fx.team.id}/members/${viewer.user.id}`);

    const hash = async () => createHash("sha256").update(JSON.stringify(await s.storage.projections.dump())).digest("hex");
    const live = await hash();
    const liveDump = await s.storage.projections.dump();
    await s.storage.transaction((tx) => tx.projections.clear());
    expect((await s.storage.projections.dump()).tasks).toHaveLength(0);
    const n = await s.core.rebuildProjections();
    expect(n).toBeGreaterThan(20);
    expect(await s.storage.projections.dump()).toEqual(liveDump);
    expect(await hash()).toBe(live);
  });

  it("works through a fresh Core on the same database file", async () => {
    const fx = await setupFixture(s);
    await createTask(s, fx.owner.token, fx.project.id);
    const before = await s.storage.projections.dump();
    await new Core(s.storage).rebuildProjections();
    expect(await s.storage.projections.dump()).toEqual(before);
  });
});
