/**
 * Development seed: performs first-launch setup with the dev owner from seed/dev.json (or the
 * PACTUI_DEV_* env overrides), adds a viewer, creates one project with tasks in every column, and
 * registers the built-in agent source templates (Claude Agent, Codex CLI, mock agent) for the workspace.
 * Idempotent: re-running reuses the existing org / users / project.
 *
 * Usage: pnpm --filter @pactui/server seed:dev   (honours PACTUI_DATA_DIR)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_SOURCE_TEMPLATES, type CreateTaskRequest, type TaskStatus, type User } from "@pactui/protocol";
import { loadConfig } from "../config.js";
import { AgentServices } from "../core/agent-services.js";
import { Core } from "../core/core.js";
import { Services } from "../core/services.js";
import { SqliteStorage } from "../storage/sqlite.js";

interface SeedFile {
  orgName: string;
  teamName: string;
  owner: { email: string; displayName: string; password: string };
  viewer: { email: string; displayName: string; password: string };
  project: { name: string; goal: string };
}

const here = path.dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(readFileSync(path.resolve(here, "../../seed/dev.json"), "utf8")) as SeedFile;
seed.owner.email = process.env.PACTUI_DEV_EMAIL ?? seed.owner.email;
seed.owner.password = process.env.PACTUI_DEV_PASSWORD ?? seed.owner.password;

const TASKS: (CreateTaskRequest & { path?: TaskStatus[] })[] = [
  { title: "Define event envelope", labels: ["core"], path: ["in_progress", "done"] },
  { title: "SQLite event store with per-scope seq", labels: ["core"], path: ["in_progress", "in_review", "done"] },
  {
    title: "Projection rebuild command",
    labels: ["core"],
    acceptanceCriteria: [{ text: "Rebuild equals live projections" }, { text: "Runs in under a second for 10k events" }],
    path: ["in_progress", "in_review"],
  },
  { title: "WebSocket replay with afterSeq", labels: ["realtime"], path: ["in_progress"] },
  { title: "Presence indicators on the board", labels: ["realtime", "ui"], path: ["in_progress", "blocked"] },
  { title: "Board drag and drop", labels: ["ui"], description: "Use `rankBetween` for ordering inside a column." },
  { title: "Inspector panel for task details", labels: ["ui"] },
  { title: "Login screen", labels: ["ui", "auth"], path: ["in_progress"] },
  { title: "Dark theme tokens", labels: ["ui"] },
  { title: "Legacy importer from Panergo", labels: ["migration"], path: ["cancelled"] },
  { title: "Write the M1 release notes", labels: ["docs"] },
];

const config = loadConfig();
const storage = new SqliteStorage(config.dataDir);
const core = new Core(storage);
const svc = new Services(core);
// Creating agent sources never talks to a runner, so no RunnerHub is needed here.
const agents = new AgentServices(core, null as never);

try {
  let owner: User | null = await storage.projections.getUserByEmail(seed.owner.email);
  if (!(await svc.isSetUp())) {
    const res = await svc.setup({
      orgName: seed.orgName,
      edition: "personal",
      email: seed.owner.email,
      displayName: seed.owner.displayName,
      password: seed.owner.password,
      teamName: seed.teamName,
    });
    owner = res.user;
    console.log(`setup done: owner ${owner.email}`);
  }
  if (!owner) throw new Error(`server is already set up and ${seed.owner.email} does not exist; use a fresh PACTUI_DATA_DIR`);

  const workspaces = await storage.projections.listWorkspacesForUser(owner.id, { limit: 50 });
  const team = workspaces.items[0];
  if (!team) throw new Error("owner has no workspace");

  let viewer = await storage.projections.getUserByEmail(seed.viewer.email);
  if (!viewer) {
    viewer = await svc.registerUser(owner, { ...seed.viewer, orgRole: "member" });
    console.log(`registered viewer ${viewer.email}`);
  }
  if (!(await storage.projections.getMemberRole(team.id, viewer.id))) {
    await svc.addMember(owner, team.id, { userId: viewer.id, role: "viewer" });
  }

  const projects = await storage.projections.listProjects(team.id, { limit: 200 });
  let project = projects.items.find((p) => p.name === seed.project.name);
  if (!project) {
    project = await svc.createProject(owner, team.id, seed.project);
    for (const { path: steps = [], ...req } of TASKS) {
      const task = await svc.createTask(owner, project.id, req);
      for (const to of steps) {
        await svc.transitionTask(owner, task.id, { to, ...(to === "done" ? { reason: "seed" } : {}) });
      }
    }
    // Give a couple of cards an assignee.
    const all = await storage.projections.listTasks(project.id, {}, { limit: 200 });
    for (const t of all.items.filter((t) => t.status === "in_progress").slice(0, 2)) {
      await svc.assignTask(owner, t.id, { kind: "user", id: owner.id });
    }
    console.log(`created project ${project.id} with ${TASKS.length} tasks`);
  } else {
    console.log(`project ${project.id} already exists; nothing to do`);
  }
  const existing = new Set((await storage.projections.listAgentSources(team.id)).map((src) => (src.kind === "acp" ? src.config.registryId : undefined)));
  for (const t of AGENT_SOURCE_TEMPLATES) {
    if (existing.has(t.registryId)) continue;
    await agents.createAgentSource(owner, team.id, { kind: "acp", name: t.name, config: { ...t.config, args: [...t.config.args], registryId: t.registryId } });
    console.log(`agent source: ${t.name} (${t.config.command})`);
  }
  console.log(`workspace ${team.id}; credentials: apps/server/seed/dev.json (dataDir ${config.dataDir})`);
} finally {
  await storage.close();
}
