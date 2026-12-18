import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildServer, loadConfig, type PactServer } from "@pactui/server";
import { createPactClient, type PactClient } from "../src/index.js";

let server: PactServer;
let dataDir: string;
let baseUrl: string;
let token: string | null = null;
let client: PactClient;

beforeEach(async () => {
  dataDir = mkdtempSync(path.join(os.tmpdir(), "pactui-sdk-m2-"));
  server = await buildServer({ ...loadConfig({ NODE_ENV: "test", PACTUI_DATA_DIR: dataDir }), logLevel: "silent" });
  await server.app.listen({ host: "127.0.0.1", port: 0 });
  const addr = server.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  baseUrl = `http://127.0.0.1:${addr.port}`;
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
  const team = (await client.me()).teams[0]!;
  const project = await client.projects.create(team.id, { name: "P", goal: "g" });
  return { team, project, user: s.user };
}

describe("M2 client methods", () => {
  it("agent sources, runners, environments, workspace", async () => {
    const { team, project } = await setup();
    const src = await client.agentSources.create(team.id, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent", env: { K: "secret:k" } } });
    expect(src.kind === "acp" && src.config.env.K).toBe("***");
    const listed = await client.agentSources.list(team.id);
    expect(listed.items.map((x) => x.source.id)).toEqual([src.id]);
    expect((await client.agentSources.check(src.id)).availability[0]?.status).toBe("unavailable");

    const code = await client.runners.createPairingCode(team.id);
    expect(code.code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    const paired = await fetch(`${baseUrl}/api/v1/runners/pair`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: code.code, name: "box" }),
    }).then((r) => r.json() as Promise<{ runnerId: string }>);
    expect((await client.runners.list(team.id)).items).toEqual([expect.objectContaining({ id: paired.runnerId, status: "offline" })]);
    expect((await client.runners.revoke(paired.runnerId)).status).toBe("revoked");
    expect((await client.environments.list(team.id)).items).toEqual([]);
    await expect(client.environments.get("env_01ARZ3NDEKTSV4RRFFQ69G5FAV")).rejects.toMatchObject({ status: 404 });
    await expect(client.environments.check("env_01ARZ3NDEKTSV4RRFFQ69G5FAV")).rejects.toMatchObject({ status: 404 });
    await expect(client.projects.bindWorkdir(project.id, { environmentId: "env_01ARZ3NDEKTSV4RRFFQ69G5FAV", rootPath: "/x", mode: "directory", isolation: "project" })).rejects.toMatchObject({
      status: expect.any(Number),
    });

    // The default executor picked up the first source (spec/09 §9.1); rebind it before deleting.
    await expect(client.agentSources.remove(src.id)).rejects.toMatchObject({ code: "in_use" });
    const ws = await client.workspaces.get(team.id);
    const def = await client.workers.get(ws.core.defaultWorkerId!);
    await client.workers.rebind(def.id, { ...def.binding, agentSourceId: null });
    await client.agentSources.remove(src.id);
    expect((await client.agentSources.list(team.id)).items).toEqual([]);
  });

  it("runs, external sessions and decisions", async () => {
    const { team, project, user } = await setup();
    const src = await client.agentSources.create(team.id, { kind: "acp", name: "mock", config: { command: "pactui-mock-agent" } });
    // No workspace / environment bound: 422 maps to PactApiError.
    await expect(client.runs.create(project.id, { agentSourceId: src.id, input: [{ type: "text", text: "hi" }] })).rejects.toMatchObject({ status: 422 });

    const session = await client.runs.createSessionToken(project.id, { name: "Zed" });
    expect(session.token).toMatch(/^pact_x_/);
    const run = await client.runs.get(session.runId);
    expect(run).toMatchObject({ origin: "external_session", externalName: "Zed", status: "running" });
    expect((await client.runs.list(project.id)).items.map((r) => r.id)).toEqual([run.id]);
    expect((await client.runs.list(project.id, { status: ["completed"] })).items).toEqual([]);
    expect((await client.runs.transcript(run.id)).runId).toBe(run.id);

    const d = await server.agents.requestDecision(user, project.id, { question: "OK?", kind: "approval" });
    const open = await client.decisions.list(project.id, { status: ["open"] });
    expect(open.items.map((x) => x.id)).toEqual([d.id]);
    const optionId = d.options[0]!.id;
    expect((await client.decisions.resolve(d.id, { optionId })).status).toBe("resolved");
    expect((await client.decisions.get(d.id)).resolution?.optionId).toBe(optionId);
    await expect(client.decisions.resolve(d.id, { optionId })).rejects.toMatchObject({ status: 409, code: "conflict" });

    expect((await client.runs.cancel(run.id)).status).toBe("cancelled");
    await expect(client.runs.postMessage(run.id, { content: [{ type: "text", text: "x" }] })).rejects.toMatchObject({ status: 409 });
  });

  it("delivers run chunks to onChunk on project subscriptions", async () => {
    const { project } = await setup();
    const chunks: string[] = [];
    let subscribed = false;
    const unsubscribe = client.realtime.subscribe(
      { kind: "project", id: project.id },
      { onEvent: () => {}, onChunk: (c) => chunks.push(`${c.runId}:${c.kind}:${c.text}`) },
    );
    client.realtime.onStateChange((st) => (subscribed ||= st === "open"));
    await until(() => subscribed);
    await new Promise((r) => setTimeout(r, 100)); // let the subscribe ack land
    server.core.chunks.publish({ projectId: project.id, runId: "run_x", sessionId: "ses_x", kind: "message", text: "嗨" });
    server.core.chunks.publish({ projectId: "prj_other", runId: "run_y", sessionId: "ses_y", kind: "message", text: "no" });
    await until(() => chunks.length === 1);
    expect(chunks).toEqual(["run_x:message:嗨"]);
    unsubscribe();
  });
});
