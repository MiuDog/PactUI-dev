import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PactEvent } from "@pactui/protocol";
import { buildServer, loadConfig, type PactServer } from "@pactui/server";
import { createPactClient, PactApiError, type ConnectionState, type PactClient } from "../src/index.js";

let server: PactServer;
let dataDir: string;
let baseUrl: string;
let token: string | null = null;
let client: PactClient;

async function start(port = 0) {
  server = await buildServer({ ...loadConfig({ NODE_ENV: "test", PACTUI_DATA_DIR: dataDir }), logLevel: "silent" });
  await server.app.listen({ host: "127.0.0.1", port });
  const addr = server.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  return addr.port;
}

beforeEach(async () => {
  dataDir = mkdtempSync(path.join(os.tmpdir(), "pactui-sdk-"));
  const port = await start();
  baseUrl = `http://127.0.0.1:${port}`;
  token = null;
  client = createPactClient({ baseUrl, getToken: () => token });
});

afterEach(async () => {
  client.realtime.close();
  await server.app.close();
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

const until = async (pred: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!pred()) {
    if (Date.now() > end) throw new Error("timeout");
    await new Promise((r) => setTimeout(r, 10));
  }
};

async function setup() {
  const s = await client.setup({ email: "o@example.test", displayName: "Owner", password: "password-1", teamName: "Core" });
  token = s.token;
  const me = await client.me();
  const team = me.teams[0]!;
  const project = await client.projects.create(team.id, { name: "P" });
  return { team, project, user: s.user };
}

describe("HTTP", () => {
  it("covers setup, auth and CRUD, mapping errors to PactApiError", async () => {
    expect((await client.status()).setupRequired).toBe(true);
    await expect(client.me()).rejects.toMatchObject({ status: 503, code: "setup_required" });

    const { team, project, user } = await setup();
    expect((await client.teams.list()).items.map((t) => t.id)).toEqual([team.id]);
    expect((await client.teams.update(team.id, { name: "Core!" })).name).toBe("Core!");
    expect((await client.projects.list(team.id)).items).toHaveLength(1);

    const task = await client.tasks.create(project.id, { title: "Hello", labels: ["a"] });
    expect(task.number).toBe(1);
    const err = await client.tasks.transition(task.id, { to: "done" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PactApiError);
    expect(err).toMatchObject({ status: 422, code: "invalid_transition", details: { from: "todo", to: "done" } });
    expect((err as PactApiError).requestId).toMatch(/^req_/);

    const moved = await client.tasks.transition(task.id, { to: "in_progress" }, { ifMatch: task.version });
    await expect(client.tasks.update(task.id, { title: "stale" }, { ifMatch: task.version })).rejects.toMatchObject({
      status: 409,
      code: "conflict",
    });
    expect((await client.tasks.update(task.id, { title: "fresh" }, { ifMatch: moved.version })).title).toBe("fresh");
    expect((await client.tasks.assign(task.id, { kind: "user", id: user.id })).assignee?.id).toBe(user.id);
    expect((await client.tasks.unassign(task.id)).assignee).toBeNull();
    expect((await client.tasks.list(project.id, { status: ["in_progress"], label: "a" })).items).toHaveLength(1);
    expect((await client.tasks.list(project.id, { status: ["todo"] })).items).toHaveLength(0);

    expect((await client.projects.archive(project.id)).status).toBe("archived");
    await expect(client.tasks.create(project.id, { title: "x" })).rejects.toMatchObject({ code: "project_archived" });
    expect((await client.projects.reopen(project.id)).status).toBe("active");

    await client.logout();
    await expect(client.me()).rejects.toMatchObject({ status: 401, code: "unauthenticated" });
    const again = await client.login({ email: "o@example.test", password: "password-1" });
    expect(again.user.id).toBe(user.id);
  });
});

describe("realtime", () => {
  it("receives live events, then resumes after a server restart with afterSeq", async () => {
    const { project } = await setup();
    const states: ConnectionState[] = [];
    client.realtime.onStateChange((s) => states.push(s));
    const received: PactEvent[] = [];
    client.realtime.subscribe({ kind: "project", id: project.id }, { afterSeq: 0, onEvent: (e) => received.push(e) });

    await until(() => received.length === 1);
    expect(received[0]!.type).toBe("project.created");
    await client.tasks.create(project.id, { title: "live" });
    await until(() => received.length === 2);
    expect(states).toContain("open");

    // Restart the server on the same port; write while the client is disconnected.
    const port = Number(new URL(baseUrl).port);
    await server.app.close();
    await until(() => states[states.length - 1] === "connecting");
    await start(port);
    await client.tasks.create(project.id, { title: "while away" });
    await client.tasks.create(project.id, { title: "while away 2" });

    await until(() => received.length === 4, 10_000);
    expect(received.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
    expect(states[states.length - 1]).toBe("open");
  }, 20_000);

  it("reports forbidden scopes through onError and unsubscribes cleanly", async () => {
    await setup();
    const errors: string[] = [];
    const unsubscribe = client.realtime.subscribe(
      { kind: "project", id: "prj_01JF3Z0000000000000000000A" },
      { onEvent: () => {}, onError: (e) => errors.push(e.code) },
    );
    await until(() => errors.length === 1);
    expect(errors).toEqual(["forbidden"]);
    unsubscribe();
  });
});
