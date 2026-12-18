import { PactApiError } from "@pactui/sdk";
import type { PactEvent, Task } from "@pactui/protocol";
import { describe, expect, it } from "vitest";
import { createMockClient } from "../test/fake/mockClient";
import { SEED_USERS } from "../test/fake/seed";
import { applyTaskEvent, columnTasks, rankAt } from "./taskCache";

async function signedIn() {
  let token: string | null = null;
  const client = createMockClient({ latency: 0, simulate: false, getToken: () => token });
  const res = await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password });
  token = res.token;
  const me = await client.me();
  const team = me.teams[0]!;
  const projects = (await client.projects.list(team.id)).items;
  const project = projects.find((p) => p.status !== "archived")!;
  const tasks = (await client.tasks.list(project.id)).items;
  return { client, me, team, project, tasks };
}

describe("mock client", () => {
  it("rejects bad credentials and accepts the demo account", async () => {
    const client = createMockClient({ latency: 0, simulate: false });
    await expect(client.login({ email: SEED_USERS[0]!.email, password: "nope-nope" })).rejects.toMatchObject({ status: 401 });
    const ok = await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password });
    expect(ok.token).toMatch(/^mock\./);
  });

  it("requires a token for authenticated calls", async () => {
    const client = createMockClient({ latency: 0, simulate: false, getToken: () => null });
    await expect(client.me()).rejects.toMatchObject({ status: 401 });
  });

  it("enforces the task state machine with 422 invalid_transition", async () => {
    const { client, tasks } = await signedIn();
    const todo = tasks.find((t) => t.status === "todo")!;
    const err = await client.tasks.transition(todo.id, { to: "done" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PactApiError);
    expect(err).toMatchObject({ status: 422, code: "invalid_transition" });
    const moved = await client.tasks.transition(todo.id, { to: "in_progress" });
    expect(moved.status).toBe("in_progress");
    expect(moved.version).toBeGreaterThan(todo.version);
  });

  it("rejects stale writes with 409", async () => {
    const { client, tasks } = await signedIn();
    const t = tasks[0]!;
    await client.tasks.update(t.id, { title: "new title" });
    await expect(client.tasks.update(t.id, { title: "again" }, { ifMatch: t.version })).rejects.toMatchObject({ status: 409 });
  });

  it("emits task events to project subscribers", async () => {
    const { client, project, tasks } = await signedIn();
    const events: PactEvent[] = [];
    const off = client.realtime.subscribe({ kind: "project", id: project.id }, { types: ["task.*"], onEvent: (e) => events.push(e) });
    const todo = tasks.find((t) => t.status === "todo")!;
    await client.tasks.transition(todo.id, { to: "in_progress" });
    await new Promise((r) => setTimeout(r, 80));
    off();
    expect(events.map((e) => e.type)).toContain("task.status_changed");
    const seqs = events.map((e) => e.seq);
    expect([...seqs].sort((a, b) => a - b)).toEqual(seqs);
  });
});

describe("task cache", () => {
  it("applies status_changed events and ignores ones already applied", async () => {
    const { client, project, tasks } = await signedIn();
    const events: PactEvent[] = [];
    const off = client.realtime.subscribe({ kind: "project", id: project.id }, { onEvent: (e) => events.push(e) });
    const todo = tasks.find((t) => t.status === "todo")!;
    await client.tasks.transition(todo.id, { to: "in_progress" });
    await new Promise((r) => setTimeout(r, 80));
    off();
    const ev = events.find((e) => e.type === "task.status_changed")!;
    const next = applyTaskEvent(tasks, ev);
    expect(next.find((t) => t.id === todo.id)!.status).toBe("in_progress");
    // Re-applying is a no-op (version already >= seq).
    expect(applyTaskEvent(next, ev)).toEqual(next);
  });

  it("rankAt places cards between neighbours", () => {
    const mk = (id: string, rank: string) => ({ id, rank, status: "todo" }) as unknown as Task;
    const col = [mk("a", "b"), mk("b", "d"), mk("c", "f")];
    const top = rankAt(col, 0);
    const mid = rankAt(col, 1);
    const end = rankAt(col, 3);
    expect(top < "b").toBe(true);
    expect(mid > "b" && mid < "d").toBe(true);
    expect(end > "f").toBe(true);
    expect(rankAt([], 0).length).toBeGreaterThan(0);
  });

  it("columnTasks sorts by rank", () => {
    const mk = (id: string, rank: string, status = "todo") => ({ id, rank, status }) as unknown as Task;
    const out = columnTasks([mk("x", "m"), mk("y", "c"), mk("z", "a", "done")], "todo");
    expect(out.map((t) => t.id)).toEqual(["y", "x"]);
  });
});
