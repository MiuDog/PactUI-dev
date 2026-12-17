/**
 * V-03 (server migration) and V-15 (export / import, rebuild): a database written by the M2 server
 * (user_version 1, `team.*` events) is upgraded in place; a workspace exported from one server and
 * imported into an empty one has the same projections.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { newId } from "@pactui/protocol";
import { buildServer, type PactServer } from "../src/app.js";
import { hashPassword } from "../src/auth/auth.js";
import { loadConfig } from "../src/config.js";
import { MIGRATIONS } from "../src/storage/sqlite.js";
import { api, createTask, OWNER, setupFixture, startTestServer, type TestServer } from "./helpers.js";

const dirs: string[] = [];
const servers: { close(): Promise<void> }[] = [];
afterEach(async () => {
  for (const s of servers.splice(0)) await s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

const ulid = () => newId("event").slice(4);

async function serverAt(dataDir: string): Promise<PactServer> {
  const s = await buildServer({ ...loadConfig({ NODE_ENV: "test", PACTUI_DATA_DIR: dataDir }), logLevel: "silent" });
  servers.push({ close: () => s.app.close() });
  return s;
}

/** Writes the event log an M2 server (commit 2992c86) would have produced for a small team. */
async function legacyDatabase(dir: string) {
  const db = new Database(path.join(dir, "pactui.sqlite"));
  db.exec(MIGRATIONS[0]!);
  db.pragma("user_version = 1");
  const org = `org_${ulid()}`;
  const user = `usr_${ulid()}`;
  const team = `team_${ulid()}`;
  const project = `prj_${ulid()}`;
  const env = `env_${ulid()}`;
  let pos = 0;
  const seqs = new Map<string, number>();
  const t0 = Date.parse("2026-12-01T00:00:00.000Z");
  const add = (kind: string, scope: string, type: string, payload: unknown) => {
    const seq = (seqs.get(scope) ?? 0) + 1;
    seqs.set(scope, seq);
    pos++;
    db.prepare(
      `INSERT INTO events (scope_id, seq, position, id, scope_kind, type, schema_version, occurred_at, actor, causation_id, correlation_id, payload)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, NULL, ?)`,
    ).run(scope, seq, pos, `evt_${ulid()}`, kind, type, new Date(t0 + pos * 1000).toISOString(), JSON.stringify({ kind: "user", id: user }), JSON.stringify(payload));
  };
  add("org", org, "org.created", { name: "Acme", edition: "personal" });
  add("org", org, "user.registered", { userId: user, email: OWNER.email, displayName: "Owner", orgRole: "owner" });
  db.prepare("INSERT INTO credentials (user_id, password_hash) VALUES (?, ?)").run(user, await hashPassword(OWNER.password));
  add("team", team, "team.created", { orgId: org, name: "Core" });
  add("team", team, "team.member_added", { userId: user, role: "owner" });
  add("team", team, "team.renamed", { name: "Core 2" });
  add("project", project, "project.created", { teamId: team, name: "Alpha", goal: "Ship it" });
  add("team", team, "team.project_listed", { projectId: project, name: "Alpha" });
  const tasks = [`tsk_${ulid()}`, `tsk_${ulid()}`];
  tasks.forEach((taskId, i) =>
    add("project", project, "task.created", {
      taskId,
      number: i + 1,
      title: `T${i + 1}`,
      description: "",
      acceptanceCriteria: [{ id: "ac1", text: "works", met: false }],
      status: "todo",
      parentId: null,
      labels: [],
      rank: `a${i}`,
    }),
  );
  add("project", project, "project.workspace_bound", { workspace: { environmentId: env, rootPath: "/repo", mode: "directory" } });
  add("project", project, "project.module_installed", { moduleId: "pactui.board", version: 1 });
  const hash = createHash("sha256").update(JSON.stringify(db.prepare("SELECT * FROM events ORDER BY position").all())).digest("hex");
  db.close();
  return { org, user, team, project, tasks, hash };
}

describe("V-03: upgrading an M2 database", () => {
  it("keeps team ids as workspaces, counts, the untouched event table, and the /teams shape", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "pactui-mig-"));
    dirs.push(dir);
    const legacy = await legacyDatabase(dir);
    const s = await serverAt(dir);
    const token = (await api(s).post("/auth/login", { email: OWNER.email, password: OWNER.password })).body.token;
    const a = api(s, token);

    const ws = (await a.get(`/workspaces/${legacy.team}`)).body;
    expect(ws).toMatchObject({ id: legacy.team, name: "Core 2", status: "active" });
    expect(ws.core.defaultWorkerId).toMatch(/^wkr_/);
    expect((await a.get(`/teams/${legacy.team}`)).body).toMatchObject({ id: legacy.team, name: "Core 2", members: [{ userId: legacy.user, role: "owner" }] });
    expect((await a.get("/me")).body.teams.map((t: { id: string }) => t.id)).toEqual([legacy.team]);

    const projects = (await a.get(`/teams/${legacy.team}/projects`)).body.items;
    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({ id: legacy.project, workspaceId: legacy.team, workdir: { rootPath: "/repo" }, modules: [{ id: "pactui.board", version: 1 }] });
    const tasks = (await a.get(`/projects/${legacy.project}/tasks`)).body.items;
    expect(tasks).toHaveLength(2);
    expect(tasks[0].acceptanceCriteria[0]).toMatchObject({ level: "manual", evidence: null });
    expect((await a.get(`/workspaces/${legacy.team}/modules`)).body.items).toHaveLength(8);
    expect((await a.get(`/workspaces/${legacy.team}/interfaces`)).body.items).toHaveLength(1);

    // The backfill wrote new events (actor system) pointing at the team.created event; old rows are untouched.
    const db = new Database(path.join(dir, "pactui.sqlite"), { readonly: true });
    const legacyRows = db.prepare("SELECT * FROM events WHERE position <= 11 ORDER BY position").all();
    const backfill = db.prepare("SELECT actor, causation_id FROM events WHERE scope_id = ? AND position > 11").all(legacy.team) as { actor: string; causation_id: string }[];
    db.close();
    expect(createHash("sha256").update(JSON.stringify(legacyRows)).digest("hex")).toBe(legacy.hash);
    expect(backfill.length).toBeGreaterThan(8);
    expect(backfill.every((r) => JSON.parse(r.actor).kind === "system" && r.causation_id?.startsWith("evt_"))).toBe(true);

    // Restarting does not provision again.
    await servers.pop()!.close();
    const s2 = await serverAt(dir);
    const again = (await api(s2, token).get(`/workspaces/${legacy.team}/modules`)).body.items;
    expect(again).toHaveLength(8);
  });
});

describe("V-15: export, import and rebuild", () => {
  let src: TestServer;
  let dst: TestServer;

  it("an imported workspace has the same projections; the export has no key values and no other workspace", async () => {
    src = await startTestServer();
    dst = await startTestServer();
    servers.push(src, dst);
    process.env.PACTUI_SECRET_EXPORT_KEY = "sk-export-should-not-leak";
    const fx = await setupFixture(src);
    const o = api(src, fx.owner.token);
    await o.post(`/workspaces/${fx.team.id}/llm-endpoints`, { name: "c", provider: "anthropic", model: "m", keyRef: "secret:EXPORT_KEY" });
    const t = await createTask(src, fx.owner.token, fx.project.id, { title: "帶走", acceptanceCriteria: [{ text: "ok", level: "judgement" }] });
    await o.post(`/projects/${fx.project.id}/modules`, { moduleId: "pactui.sop" });
    await o.post("/actions/pactui.sop.classify/invoke", { scope: { kind: "project", id: fx.project.id }, input: { taskId: t.id, type: "E" } });
    const other = (await o.post("/workspaces", { name: "不要帶" })).body;
    await o.post(`/workspaces/${other.id}/projects`, { name: "別的" });

    const exp = await o.post(`/workspaces/${fx.team.id}/export`);
    expect(exp.status, JSON.stringify(exp.body)).toBe(200);
    const zipText = Buffer.from(exp.body.packageBase64, "base64").toString("utf8");
    expect(zipText).not.toContain("sk-export-should-not-leak");
    expect(zipText).not.toContain(other.id);
    expect(zipText).toContain("secret:EXPORT_KEY");

    // Rebuilding the source from its log gives the same rows.
    const before = await src.storage.projections.dump();
    await src.core.rebuildProjections();
    expect(await src.storage.projections.dump()).toEqual(before);

    const dfx = await api(dst).post("/setup", { ...OWNER, orgName: "Other", workspaceName: "Mine" });
    const d = api(dst, dfx.body.token);
    const imp = await d.post("/workspaces/import", { packageBase64: exp.body.packageBase64 });
    expect(imp.status, JSON.stringify(imp.body)).toBe(201);
    expect((await d.post("/workspaces/import", { packageBase64: exp.body.packageBase64 })).body.error.code).toBe("workspace_exists");

    const strip = (rows: unknown[]) => JSON.stringify(rows);
    const srcTasks = (await o.get(`/projects/${fx.project.id}/tasks`)).body.items;
    expect(strip((await d.get(`/projects/${fx.project.id}/tasks`)).body.items)).toBe(strip(srcTasks));
    expect((await d.get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}`)).body.items).toEqual(
      (await o.get(`/collections/pactui.sop:task_state/records?scopeId=${fx.project.id}`)).body.items,
    );
    expect((await d.get(`/workspaces/${fx.team.id}/interfaces`)).body).toEqual((await o.get(`/workspaces/${fx.team.id}/interfaces`)).body);
    expect((await d.get(`/workspaces/${other.id}`)).status).toBe(404);
    delete process.env.PACTUI_SECRET_EXPORT_KEY;
  });
});
