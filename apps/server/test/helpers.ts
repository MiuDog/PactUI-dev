import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { LightMyRequestResponse } from "fastify";
import type { Project, SessionResponse, Task, Team, User } from "@pactui/protocol";
import { buildServer, type PactServer } from "../src/app.js";
import { loadConfig } from "../src/config.js";

export interface TestServer extends PactServer {
  dataDir: string;
  close(): Promise<void>;
}

export async function startTestServer(): Promise<TestServer> {
  const dataDir = mkdtempSync(path.join(os.tmpdir(), "pactui-test-"));
  const config = { ...loadConfig({ NODE_ENV: "test", PACTUI_DATA_DIR: dataDir }), logLevel: process.env.PACTUI_TEST_LOG ?? "silent" };
  const server = await buildServer(config);
  return {
    ...server,
    dataDir,
    async close() {
      await server.app.close();
      rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    },
  };
}

export const OWNER = { email: "owner@example.test", password: "owner-password", displayName: "Owner" };

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Small typed wrapper around fastify.inject for /api/v1. */
export function api(s: PactServer, token?: string) {
  const call = async (method: Method, url: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res: LightMyRequestResponse = await s.app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
    });
    const json = res.body ? (JSON.parse(res.body) as any) : undefined;
    return { status: res.statusCode, body: json, headers: res.headers };
  };
  return {
    get: (url: string, headers?: Record<string, string>) => call("GET", url, undefined, headers),
    post: (url: string, body?: unknown, headers?: Record<string, string>) => call("POST", url, body, headers),
    patch: (url: string, body?: unknown, headers?: Record<string, string>) => call("PATCH", url, body, headers),
    put: (url: string, body?: unknown) => call("PUT", url, body),
    delete: (url: string) => call("DELETE", url),
  };
}

export interface Fixture {
  owner: { token: string; user: User };
  team: Team;
  project: Project;
}

/** Setup + one project. */
export async function setupFixture(s: PactServer): Promise<Fixture> {
  const res = await api(s).post("/setup", { ...OWNER, teamName: "Core" });
  if (res.status !== 201) throw new Error(`setup failed: ${JSON.stringify(res.body)}`);
  const session = res.body as SessionResponse;
  const me = await api(s, session.token).get("/me");
  const team = me.body.teams[0] as Team;
  const p = await api(s, session.token).post(`/teams/${team.id}/projects`, { name: "Alpha", goal: "Ship it" });
  return { owner: session, team, project: p.body as Project };
}

/** Registers a user (no public endpoint yet), optionally adds them to a team, and logs in. */
export async function addUser(
  s: PactServer,
  fx: Fixture,
  email: string,
  role: "owner" | "maintainer" | "member" | "viewer" | null,
): Promise<{ token: string; user: User }> {
  const password = "user-password";
  const user = await s.services.registerUser(fx.owner.user, { email, displayName: email.split("@")[0]!, password });
  if (role) await s.services.addMember(fx.owner.user, fx.team.id, { userId: user.id, role });
  const login = await api(s).post("/auth/login", { email, password });
  return login.body as SessionResponse;
}

export async function createTask(s: PactServer, token: string, projectId: string, body: Record<string, unknown> = {}): Promise<Task> {
  const res = await api(s, token).post(`/projects/${projectId}/tasks`, { title: "A task", ...body });
  if (res.status !== 201) throw new Error(`createTask failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as Task;
}
