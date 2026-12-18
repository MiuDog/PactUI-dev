import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminOverview, AdminUser, SessionResponse } from "@pactui/protocol";
import { loadConfig } from "../src/config.js";
import { OWNER, addUser, api, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

const ROOT = { email: "root@example.test", password: "root-password", displayName: "root" };

let s: TestServer;
beforeEach(async () => {
  s = await startTestServer();
});
afterEach(async () => {
  await s.close();
});

async function rootSession(): Promise<SessionResponse> {
  await s.services.ensureRoot(ROOT);
  const res = await api(s).post("/auth/login", { email: ROOT.email, password: ROOT.password });
  expect(res.status).toBe(200);
  return res.body as SessionResponse;
}

describe("self registration", () => {
  it("is rejected with 503 before setup", async () => {
    const res = await api(s).post("/auth/register", { email: "a@example.test", displayName: "A", password: "a-password" });
    expect(res.status).toBe(503);
  });

  it("creates a member with a personal workspace and signs in", async () => {
    await setupFixture(s);
    expect((await api(s).get("/status")).body.registrationOpen).toBe(true);
    const res = await api(s).post("/auth/register", { email: "New@Example.test", displayName: "New", password: "new-password" });
    expect(res.status).toBe(201);
    const session = res.body as SessionResponse;
    expect(session.user).toMatchObject({ email: "new@example.test", orgRole: "member", status: "active" });
    const me = await api(s, session.token).get("/me");
    expect(me.status).toBe(200);
    expect(me.body.workspaces).toHaveLength(1);
    expect(me.body.workspaces[0].members).toEqual([{ userId: session.user.id, role: "owner" }]);
    const login = await api(s).post("/auth/login", { email: "new@example.test", password: "new-password" });
    expect(login.status).toBe(200);
  });

  it("rejects duplicate emails and short passwords", async () => {
    await setupFixture(s);
    expect((await api(s).post("/auth/register", { email: OWNER.email, displayName: "X", password: "x-password" })).status).toBe(409);
    expect((await api(s).post("/auth/register", { email: "b@example.test", displayName: "B", password: "short" })).status).toBe(400);
  });
});

describe("root account", () => {
  it("is created from config after setup and can sign in", async () => {
    const before = await s.services.ensureRoot(ROOT);
    expect(before).toBeNull(); // not set up yet
    await setupFixture(s);
    const root = await rootSession();
    expect(root.user.orgRole).toBe("root");
    const me = await api(s, root.token).get("/me");
    expect(me.body.workspaces).toEqual([]);
  });

  it("follows the configured password and promotes an existing account", async () => {
    const fx = await setupFixture(s);
    await addUser(s, fx, "boss@example.test", null);
    const promoted = await s.services.ensureRoot({ email: "boss@example.test", password: "brand-new-password", displayName: "boss" });
    expect(promoted?.orgRole).toBe("root");
    expect((await api(s).post("/auth/login", { email: "boss@example.test", password: "user-password" })).status).toBe(401);
    expect((await api(s).post("/auth/login", { email: "boss@example.test", password: "brand-new-password" })).status).toBe(200);
  });

  it("reads PACTUI_ROOT_* from the environment", () => {
    expect(loadConfig({}).root).toBeNull();
    expect(loadConfig({ PACTUI_ROOT_EMAIL: "r@x.test", PACTUI_ROOT_PASSWORD: "12345678" }).root).toEqual({ email: "r@x.test", password: "12345678", displayName: "root" });
    expect(() => loadConfig({ PACTUI_ROOT_EMAIL: "r@x.test" })).toThrow();
    expect(() => loadConfig({ PACTUI_ROOT_EMAIL: "r@x.test", PACTUI_ROOT_PASSWORD: "short" })).toThrow();
  });
});

describe("admin console", () => {
  let fx: Fixture;
  let root: SessionResponse;
  beforeEach(async () => {
    fx = await setupFixture(s);
    root = await rootSession();
  });

  it("is forbidden for everyone but root", async () => {
    for (const url of ["/admin/overview", "/admin/users", "/admin/workspaces", "/admin/settings"]) {
      expect((await api(s, fx.owner.token).get(url)).status).toBe(403);
    }
    expect((await api(s).get("/admin/users")).status).toBe(401);
  });

  it("shows an overview and every account", async () => {
    const o = await api(s, root.token).get("/admin/overview");
    expect(o.status).toBe(200);
    const overview = AdminOverview.parse(o.body);
    expect(overview.counts).toMatchObject({ users: 2, activeUsers: 2, disabledUsers: 0, workspaces: 1, projects: 1 });
    const users = await api(s, root.token).get("/admin/users");
    const items = users.body.items.map((u: unknown) => AdminUser.parse(u));
    expect(items.map((u: AdminUser) => u.email).sort()).toEqual([OWNER.email, ROOT.email].sort());
    const owner = items.find((u: AdminUser) => u.email === OWNER.email)!;
    expect(owner).toMatchObject({ workspaceCount: 1 });
    expect(owner.activeSessions).toBeGreaterThanOrEqual(1);
    const ws = await api(s, root.token).get("/admin/workspaces");
    expect(ws.body.items).toHaveLength(1);
    expect(ws.body.items[0]).toMatchObject({ memberCount: 1, projectCount: 1, owners: [{ email: OWNER.email }] });
  });

  it("creates accounts, changes roles and refuses to touch root", async () => {
    const created = await api(s, root.token).post("/admin/users", { email: "c@example.test", displayName: "C", password: "c-password", orgRole: "admin" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ orgRole: "admin", workspaceCount: 1 });
    const patched = await api(s, root.token).patch(`/admin/users/${created.body.id}`, { orgRole: "member", displayName: "Cee" });
    expect(patched.body).toMatchObject({ orgRole: "member", displayName: "Cee" });
    expect((await api(s, root.token).patch(`/admin/users/${root.user.id}`, { status: "disabled" })).status).toBe(403);
    expect((await api(s, root.token).patch(`/admin/users/${root.user.id}`, { orgRole: "member" })).status).toBe(403);
    expect((await api(s, root.token).patch(`/admin/users/${created.body.id}`, { orgRole: "root" })).status).toBe(400);
  });

  it("keeps at least one active owner", async () => {
    const res = await api(s, root.token).patch(`/admin/users/${fx.owner.user.id}`, { orgRole: "member" });
    expect(res.status).toBe(422);
    expect((await api(s, root.token).patch(`/admin/users/${fx.owner.user.id}`, { status: "disabled" })).status).toBe(422);
  });

  it("disabling an account signs it out and blocks sign-in until enabled", async () => {
    const u = await addUser(s, fx, "d@example.test", "member");
    expect((await api(s, u.token).get("/me")).status).toBe(200);
    const off = await api(s, root.token).patch(`/admin/users/${u.user.id}`, { status: "disabled" });
    expect(off.body).toMatchObject({ status: "disabled", activeSessions: 0 });
    expect((await api(s, u.token).get("/me")).status).toBe(401);
    const login = await api(s).post("/auth/login", { email: "d@example.test", password: "user-password" });
    expect(login.status).toBe(403);
    expect(login.body.error.details.reason).toBe("account_disabled");
    await api(s, root.token).patch(`/admin/users/${u.user.id}`, { status: "active" });
    expect((await api(s).post("/auth/login", { email: "d@example.test", password: "user-password" })).status).toBe(200);
  });

  it("resets a password and revokes sessions", async () => {
    const u = await addUser(s, fx, "e@example.test", "member");
    const reset = await api(s, root.token).post(`/admin/users/${u.user.id}/password`, { password: "reset-password" });
    expect(reset.status).toBe(200);
    expect((await api(s, u.token).get("/me")).status).toBe(401);
    expect((await api(s).post("/auth/login", { email: "e@example.test", password: "user-password" })).status).toBe(401);
    const again = await api(s).post("/auth/login", { email: "e@example.test", password: "reset-password" });
    expect(again.status).toBe(200);
    const revoked = await api(s, root.token).post(`/admin/users/${u.user.id}/revoke-sessions`);
    expect(revoked.body.activeSessions).toBe(0);
    expect((await api(s, again.body.token).get("/me")).status).toBe(401);
  });

  it("closing registration blocks sign-up; the workspace toggle is honoured", async () => {
    const closed = await api(s, root.token).patch("/admin/settings", { registrationOpen: false });
    expect(closed.body).toEqual({ registrationOpen: false, registrationCreatesWorkspace: true });
    expect((await api(s).get("/status")).body.registrationOpen).toBe(false);
    expect((await api(s).post("/auth/register", { email: "f@example.test", displayName: "F", password: "f-password" })).status).toBe(403);

    await api(s, root.token).patch("/admin/settings", { registrationOpen: true, registrationCreatesWorkspace: false });
    const reg = await api(s).post("/auth/register", { email: "g@example.test", displayName: "G", password: "g-password" });
    expect(reg.status).toBe(201);
    expect((await api(s, reg.body.token).get("/me")).body.workspaces).toEqual([]);
  });

  it("survives a projection rebuild", async () => {
    const u = await addUser(s, fx, "h@example.test", "member");
    await api(s, root.token).patch(`/admin/users/${u.user.id}`, { status: "disabled", orgRole: "auditor" });
    await api(s, root.token).patch("/admin/settings", { registrationOpen: false });
    await s.core.rebuildProjections();
    const user = await s.core.storage.projections.getUser(u.user.id);
    expect(user).toMatchObject({ status: "disabled", orgRole: "auditor" });
    expect((await s.core.storage.projections.getDefaultOrg())?.settings.registrationOpen).toBe(false);
  });
});
