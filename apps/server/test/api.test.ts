import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { API_VERSION, ApiError, Project, Task, Team, isId } from "@pactui/protocol";
import { OWNER, addUser, api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
beforeEach(async () => {
  s = await startTestServer();
});
afterEach(async () => {
  await s.close();
});

describe("setup & auth (F-03)", () => {
  it("returns 503 setup_required before setup, except status/setup", async () => {
    const status = await api(s).get("/status");
    expect(status.status).toBe(200);
    expect(status.body).toMatchObject({ apiVersion: API_VERSION, profile: "solo", setupRequired: true });
    expect(status.headers["pactui-api-version"]).toBe(API_VERSION);

    for (const url of ["/me", "/teams", "/auth/login"]) {
      const res = url === "/auth/login" ? await api(s).post(url, { email: OWNER.email, password: "x" }) : await api(s).get(url);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe("setup_required");
      expect(ApiError.safeParse(res.body).success).toBe(true);
      expect(isId("request", res.body.error.requestId)).toBe(true);
    }
  });

  it("setup creates org, owner and first team once", async () => {
    const fx = await setupFixture(s);
    expect(fx.owner.user.orgRole).toBe("owner");
    expect(fx.team.members).toEqual([{ userId: fx.owner.user.id, role: "owner" }]);
    const again = await api(s).post("/setup", { ...OWNER, teamName: "Again" });
    expect(again.status).toBe(409);
    expect((await api(s).get("/status")).body.setupRequired).toBe(false);
  });

  it("validates request bodies with 400 invalid_request", async () => {
    const res = await api(s).post("/setup", { email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_request");
    expect(res.body.error.details.issues.length).toBeGreaterThan(0);
  });

  it("login / logout / 401", async () => {
    await setupFixture(s);
    expect((await api(s).get("/me")).status).toBe(401);
    expect((await api(s, "bogus").get("/me")).status).toBe(401);
    expect((await api(s).post("/auth/login", { email: OWNER.email, password: "wrong-password" })).status).toBe(401);

    const login = await api(s).post("/auth/login", { email: OWNER.email.toUpperCase(), password: OWNER.password });
    expect(login.status).toBe(200);
    const token = login.body.token as string;
    const me = await api(s, token).get("/me");
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(OWNER.email);
    expect(me.body.org.edition).toBe("personal");
    expect(me.body.teams).toHaveLength(1);

    expect((await api(s, token).post("/auth/logout")).status).toBe(204);
    expect((await api(s, token).get("/me")).status).toBe(401);
  });
});

describe("teams (F-04)", () => {
  let fx: Fixture;
  beforeEach(async () => {
    fx = await setupFixture(s);
  });

  it("creates a team with the creator as owner and lists only member teams", async () => {
    const owner = api(s, fx.owner.token);
    const created = await owner.post("/teams", { name: "Design" });
    expect(created.status).toBe(201);
    expect(Team.parse(created.body).members).toEqual([{ userId: fx.owner.user.id, role: "owner" }]);
    const events = await owner.get(`/events?scope=team:${created.body.id}`);
    // M2.5: a workspace is provisioned with built-in modules, collections, a default worker and the rail.
    const types = events.body.items.map((e: { type: string }) => e.type) as string[];
    expect(types.slice(0, 2)).toEqual(["workspace.created", "workspace.member_added"]);
    expect(types.filter((t) => t === "module.installed")).toHaveLength(8);
    expect(types).toContain("worker.created");
    expect(types.at(-1)).toBe("interface.added");

    const list = await owner.get("/teams?limit=1");
    expect(list.body.items).toHaveLength(1);
    expect(list.body.nextCursor).not.toBeNull();
    const next = await owner.get(`/teams?limit=1&cursor=${list.body.nextCursor}`);
    expect(next.body.items).toHaveLength(1);
    expect(next.body.nextCursor).toBeNull();

    const outsider = await addUser(s, fx, "outsider@example.test", null);
    expect((await api(s, outsider.token).get("/teams")).body.items).toHaveLength(0);
    expect((await api(s, outsider.token).get(`/teams/${fx.team.id}`)).status).toBe(404);
  });

  it("renames with If-Match and enforces roles", async () => {
    const owner = api(s, fx.owner.token);
    const res = await owner.patch(`/teams/${fx.team.id}`, { name: "Core 2" }, { "if-match": String(fx.team.version) });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Core 2");
    const stale = await owner.patch(`/teams/${fx.team.id}`, { name: "Core 3" }, { "if-match": String(fx.team.version) });
    expect(stale.status).toBe(409);

    const member = await addUser(s, fx, "m@example.test", "member");
    expect((await api(s, member.token).patch(`/teams/${fx.team.id}`, { name: "x" })).status).toBe(403);
    expect((await api(s, member.token).post(`/teams/${fx.team.id}/members`, { email: "m@example.test", role: "owner" })).status).toBe(403);
  });

  it("last owner cannot be removed or demoted (422)", async () => {
    const owner = api(s, fx.owner.token);
    const uid = fx.owner.user.id;
    expect((await owner.delete(`/teams/${fx.team.id}/members/${uid}`)).status).toBe(422);
    expect((await owner.patch(`/teams/${fx.team.id}/members/${uid}`, { role: "member" })).status).toBe(422);
    const m = await addUser(s, fx, "m2@example.test", "member");
    const promoted = await owner.patch(`/teams/${fx.team.id}/members/${m.user.id}`, { role: "owner" });
    expect(promoted.status).toBe(200);
    expect((await owner.patch(`/teams/${fx.team.id}/members/${uid}`, { role: "maintainer" })).status).toBe(200);
  });
});

describe("projects (F-05)", () => {
  let fx: Fixture;
  beforeEach(async () => {
    fx = await setupFixture(s);
  });

  it("writes project.created in the project scope and workspace.project_listed in the workspace scope", async () => {
    const owner = api(s, fx.owner.token);
    expect(Project.parse(fx.project).status).toBe("active");
    const pe = await owner.get(`/events?scope=project:${fx.project.id}`);
    expect(pe.body.items.map((e: { type: string; seq: number }) => [e.type, e.seq])).toEqual([["project.created", 1]]);
    const te = await owner.get(`/events?scope=team:${fx.team.id}&types=team.project_listed`);
    // The pre-M2.5 filter name still works and returns today's type.
    expect(te.body.items.map((e: { type: string }) => e.type)).toEqual(["workspace.project_listed"]);
    const list = await owner.get(`/teams/${fx.team.id}/projects`);
    expect(list.body.items.map((p: Project) => p.id)).toEqual([fx.project.id]);
  });

  it("archived projects reject writes with 422 project_archived and reopen restores them", async () => {
    const owner = api(s, fx.owner.token);
    const task = await createTask(s, fx.owner.token, fx.project.id);
    const archived = await owner.post(`/projects/${fx.project.id}/archive`);
    expect(archived.body.status).toBe("archived");

    const attempts = [
      await owner.post(`/projects/${fx.project.id}/tasks`, { title: "x" }),
      await owner.patch(`/tasks/${task.id}`, { title: "y" }),
      await owner.post(`/tasks/${task.id}/transition`, { to: "in_progress" }),
      await owner.patch(`/projects/${fx.project.id}`, { name: "z" }),
    ];
    for (const r of attempts) {
      expect(r.status).toBe(422);
      expect(r.body.error.code).toBe("project_archived");
    }
    expect((await owner.get(`/tasks/${task.id}`)).status).toBe(200);
    expect((await owner.post(`/projects/${fx.project.id}/reopen`)).body.status).toBe("active");
    expect((await owner.post(`/tasks/${task.id}/transition`, { to: "in_progress" })).status).toBe(200);
  });

  it("only owner/maintainer manage projects", async () => {
    const member = await addUser(s, fx, "m@example.test", "member");
    expect((await api(s, member.token).post(`/teams/${fx.team.id}/projects`, { name: "B" })).status).toBe(403);
    expect((await api(s, member.token).post(`/projects/${fx.project.id}/archive`)).status).toBe(403);
    const maint = await addUser(s, fx, "mt@example.test", "maintainer");
    expect((await api(s, maint.token).post(`/teams/${fx.team.id}/projects`, { name: "B" })).status).toBe(201);
  });
});

describe("tasks (F-07)", () => {
  let fx: Fixture;
  beforeEach(async () => {
    fx = await setupFixture(s);
  });

  it("assigns per-project numbers and increasing ranks; appends events with contiguous seq", async () => {
    const a = await createTask(s, fx.owner.token, fx.project.id, {
      title: "A",
      acceptanceCriteria: [{ text: "one" }, { text: "two" }],
      labels: ["x"],
    });
    const b = await createTask(s, fx.owner.token, fx.project.id, { title: "B" });
    const c = await createTask(s, fx.owner.token, fx.project.id, { title: "C", status: "in_progress" });
    expect(Task.parse(a).number).toBe(1);
    expect([b.number, c.number]).toEqual([2, 3]);
    expect(b.rank > a.rank).toBe(true);
    expect(a.acceptanceCriteria.map((c) => c.met)).toEqual([false, false]);
    expect(a.version).toBe(2);

    const ev = await api(s, fx.owner.token).get(`/events?scope=project:${fx.project.id}`);
    expect(ev.body.items.map((e: { seq: number }) => e.seq)).toEqual([1, 2, 3, 4]);

    const filtered = await api(s, fx.owner.token).get(`/projects/${fx.project.id}/tasks?status=todo&label=x`);
    expect(filtered.body.items.map((t: Task) => t.id)).toEqual([a.id]);
    const paged = await api(s, fx.owner.token).get(`/projects/${fx.project.id}/tasks?limit=2`);
    expect(paged.body.items).toHaveLength(2);
    const rest = await api(s, fx.owner.token).get(`/projects/${fx.project.id}/tasks?limit=2&cursor=${paged.body.nextCursor}`);
    expect(rest.body.items).toHaveLength(1);
    expect(rest.body.nextCursor).toBeNull();
  });

  it("PATCH updates fields but never status", async () => {
    const owner = api(s, fx.owner.token);
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const res = await owner.patch(`/tasks/${t.id}`, { title: "Renamed", labels: ["a"] });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Renamed", labels: ["a"], status: "todo" });
    const bad = await owner.patch(`/tasks/${t.id}`, { status: "done" });
    expect(bad.status).toBe(400);
    expect((await owner.get(`/tasks/${t.id}`)).body.status).toBe("todo");
  });

  it("transition follows the state machine (422 invalid_transition)", async () => {
    const owner = api(s, fx.owner.token);
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const bad = await owner.post(`/tasks/${t.id}/transition`, { to: "done" });
    expect(bad.status).toBe(422);
    expect(bad.body.error).toMatchObject({ code: "invalid_transition", details: { from: "todo", to: "done" } });
    const ok = await owner.post(`/tasks/${t.id}/transition`, { to: "in_progress" });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe("in_progress");
  });

  it("in_review → done with unmet criteria requires a reason (AC-4)", async () => {
    const owner = api(s, fx.owner.token);
    const t = await createTask(s, fx.owner.token, fx.project.id, { acceptanceCriteria: [{ text: "c" }] });
    await owner.post(`/tasks/${t.id}/transition`, { to: "in_progress" });
    await owner.post(`/tasks/${t.id}/transition`, { to: "in_review" });
    expect((await owner.post(`/tasks/${t.id}/transition`, { to: "done" })).status).toBe(422);
    expect((await owner.post(`/tasks/${t.id}/transition`, { to: "done", reason: "verified manually" })).status).toBe(200);
  });

  it("assign / unassign", async () => {
    const owner = api(s, fx.owner.token);
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const assignee = { kind: "user", id: fx.owner.user.id };
    expect((await owner.post(`/tasks/${t.id}/assign`, assignee)).body.assignee).toEqual(assignee);
    const outsider = await addUser(s, fx, "o@example.test", null);
    expect((await owner.post(`/tasks/${t.id}/assign`, { kind: "user", id: outsider.user.id })).status).toBe(422);
    expect((await owner.post(`/tasks/${t.id}/unassign`)).body.assignee).toBeNull();
    const types = (await owner.get(`/events?scope=project:${fx.project.id}&types=task.*`)).body.items.map((e: { type: string }) => e.type);
    expect(types).toEqual(["task.created", "task.assigned", "task.unassigned"]);
  });

  it("If-Match and PactUI-Expected-Seq conflicts return 409 (F-01 AC-2, F-07 AC-6)", async () => {
    const owner = api(s, fx.owner.token);
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const [r1, r2] = await Promise.all([
      owner.patch(`/tasks/${t.id}`, { title: "one" }, { "if-match": String(t.version) }),
      owner.patch(`/tasks/${t.id}`, { title: "two" }, { "if-match": String(t.version) }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const loser = r1.status === 409 ? r1 : r2;
    expect(loser.body.error.code).toBe("conflict");

    const head = (await owner.get(`/events?scope=project:${fx.project.id}`)).body.items.length;
    const stale = await owner.post(`/projects/${fx.project.id}/tasks`, { title: "x" }, { "pactui-expected-seq": String(head - 1) });
    expect(stale.status).toBe(409);
    const fresh = await owner.post(`/projects/${fx.project.id}/tasks`, { title: "x" }, { "pactui-expected-seq": String(head) });
    expect(fresh.status).toBe(201);
  });

  it("Idempotency-Key replays the first response", async () => {
    const owner = api(s, fx.owner.token);
    const h = { "idempotency-key": "k-1" };
    const a = await owner.post(`/projects/${fx.project.id}/tasks`, { title: "once" }, h);
    const b = await owner.post(`/projects/${fx.project.id}/tasks`, { title: "once" }, h);
    expect(b.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(b.headers["idempotent-replayed"]).toBe("true");
    expect((await owner.get(`/projects/${fx.project.id}/tasks`)).body.items).toHaveLength(1);
  });
});

describe("permissions (spec/07 §2.2)", () => {
  let fx: Fixture;
  beforeEach(async () => {
    fx = await setupFixture(s);
  });

  it("viewer reads but gets 403 on writes; non-member gets 404", async () => {
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const viewer = api(s, (await addUser(s, fx, "v@example.test", "viewer")).token);
    expect((await viewer.get(`/projects/${fx.project.id}/tasks`)).status).toBe(200);
    expect((await viewer.get(`/tasks/${t.id}`)).status).toBe(200);
    expect((await viewer.get(`/events?scope=project:${fx.project.id}`)).status).toBe(200);
    for (const r of [
      await viewer.post(`/projects/${fx.project.id}/tasks`, { title: "x" }),
      await viewer.patch(`/tasks/${t.id}`, { title: "x" }),
      await viewer.post(`/tasks/${t.id}/transition`, { to: "in_progress" }),
      await viewer.post(`/tasks/${t.id}/assign`, { kind: "user", id: fx.owner.user.id }),
    ]) {
      expect(r.status).toBe(403);
      expect(r.body.error.code).toBe("forbidden");
    }

    const outsider = api(s, (await addUser(s, fx, "x@example.test", null)).token);
    for (const r of [
      await outsider.get(`/projects/${fx.project.id}`),
      await outsider.get(`/projects/${fx.project.id}/tasks`),
      await outsider.get(`/tasks/${t.id}`),
      await outsider.patch(`/tasks/${t.id}`, { title: "x" }),
      await outsider.get(`/events?scope=project:${fx.project.id}`),
      await outsider.get(`/teams/${fx.team.id}/projects`),
    ]) {
      expect(r.status).toBe(404);
      expect(r.body.error.code).toBe("not_found");
    }
  });

  it("member can write tasks", async () => {
    const member = await addUser(s, fx, "m@example.test", "member");
    expect((await api(s, member.token).post(`/projects/${fx.project.id}/tasks`, { title: "mine" })).status).toBe(201);
  });
});

describe("events endpoint (F-01)", () => {
  it("is read-only (405) and paginates with nextCursor", async () => {
    const fx = await setupFixture(s);
    const owner = api(s, fx.owner.token);
    for (let i = 0; i < 3; i++) await createTask(s, fx.owner.token, fx.project.id);
    const p1 = await owner.get(`/events?scope=project:${fx.project.id}&limit=2`);
    expect(p1.body.items.map((e: { seq: number }) => e.seq)).toEqual([1, 2]);
    const p2 = await owner.get(`/events?scope=project:${fx.project.id}&limit=2&cursor=${p1.body.nextCursor}`);
    expect(p2.body.items.map((e: { seq: number }) => e.seq)).toEqual([3, 4]);
    expect(p2.body.nextCursor).toBeNull();
    expect((await owner.delete(`/events`)).status).toBe(405);
    expect((await owner.get(`/events?scope=nope`)).status).toBe(400);
  });

  it("unknown API routes return ApiError 404", async () => {
    await setupFixture(s);
    const res = await api(s).get("/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });
});
