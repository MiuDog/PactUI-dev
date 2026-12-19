/**
 * Development seed: performs first-launch setup with the dev owner from seed/dev.json (or the
 * PACTUI_DEV_* env overrides), adds a viewer, creates one project with tasks in every column, and
 * registers the built-in agent source templates (Claude Agent, Codex CLI, mock agent) for the workspace.
 * Then the demo SOP content (spec/09 §9.4): three workspaces, each with a project that has the 流程
 * module attached and demo tasks adapted from docs/examples, classified and moved to their step, with
 * acceptance criteria and open decisions. This replaces the browser prototype's DEMO_TASKS.
 * Idempotent: re-running reuses the existing org / users / projects / workspaces.
 *
 * Usage: pnpm --filter @pactui/server seed:dev   (honours PACTUI_DATA_DIR)
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_SOURCE_TEMPLATES, type CreateTaskRequest, type Decision, type TaskStatus, type User, type Workspace } from "@pactui/protocol";
import { loadConfig } from "../config.js";
import { AgentServices } from "../core/agent-services.js";
import { Core } from "../core/core.js";
import { Services } from "../core/services.js";
import { ModuleServices } from "../modules/module-services.js";
import { SqliteStorage } from "../storage/sqlite.js";

interface SeedFile {
  orgName: string;
  teamName: string;
  owner: { email: string; displayName: string; password: string };
  viewer: { email: string; displayName: string; password: string };
  /** Root (admin console) account; PACTUI_ROOT_* env overrides it. */
  root: { email: string; displayName: string; password: string };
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
const modules = new ModuleServices(core, agents, null);

type Level = "deterministic" | "statistical" | "judgement" | "manual";
interface DemoTask {
  title: string;
  type: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  example: number;
  step: number;
  criteria: [string, Level, boolean][];
  decisions: { step: number; kind: Decision["kind"]; question: string; context?: string; options: { id: string; label: string }[] }[];
}
interface DemoWorkspace {
  name: string;
  description: string;
  /** false = the setup workspace from seed/dev.json */
  create: boolean;
  rail: string[];
  project: { name: string; goal: string };
  tasks: DemoTask[];
}
const yesNo = (yes: string, no: string) => [
  { id: "yes", label: yes },
  { id: "no", label: no },
];

/** Adapted from docs/examples (the numbers are the example files). */
const SOP_DEMO: DemoWorkspace[] = [
  {
    name: seed.teamName,
    description: "",
    create: false,
    rail: ["pactui.overview", "pactui.sop", "pactui.board", "pactui.runs", "pactui.decisions", "pactui.workers"],
    project: { name: "讀書時段", goal: "讀書時段統計與講義問答。" },
    tasks: [
      {
        title: "讀書時段統計頁",
        type: "A",
        example: 1,
        step: 5,
        criteria: [
          ["pnpm typecheck、pnpm test 全部通過", "deterministic", true],
          ["本週與上週的總時數和資料庫加總一致", "deterministic", true],
          ["360 px 寬與深色模式下圖表不被截斷", "manual", false],
        ],
        decisions: [{ step: 5, kind: "choice", question: "圖表在 360 px 寬時要改成直條還是保留折線？", options: [{ id: "bar", label: "改成直條" }, { id: "line", label: "保留折線" }] }],
      },
      {
        title: "修正出貨單匯出 CSV 亂碼",
        type: "B",
        example: 22,
        step: 4,
        criteria: [
          ["新增的測試在修正前失敗、修正後通過", "deterministic", false],
          ["既有匯出測試全部維持通過", "deterministic", false],
        ],
        decisions: [{ step: 4, kind: "choice", question: "舊版匯出用 Big5，修正後要不要保留 Big5 選項？", context: "重現用 Codex CLI，修正用 Claude Agent", options: [{ id: "keep", label: "保留，預設改 UTF-8" }, { id: "drop", label: "只留 UTF-8" }] }],
      },
      {
        title: "講義問答附引用段落",
        type: "C",
        example: 8,
        step: 6,
        criteria: [
          ["固定的 40 題評測集，引用段落正確率不低於上一版", "statistical", true],
          ["答不出時明說不知道，不編造出處", "judgement", true],
          ["抽 5 題由人判讀，回答可接受", "manual", false],
        ],
        decisions: [{ step: 6, kind: "approval", question: "評測結果高於基準，要把這次結果設為新基準嗎？", context: "基準更新後，之後的版本都和它比", options: yesNo("設為新基準", "維持舊基準") }],
      },
    ],
  },
  {
    name: "接案：社區志工系統",
    description: "替客戶界定範圍與報價。",
    create: true,
    rail: ["pactui.sop", "pactui.chat"],
    project: { name: "志工排班系統", goal: "界定第一期範圍並報價。" },
    tasks: [
      {
        title: "志工排班系統範圍界定",
        type: "E",
        example: 28,
        step: 3,
        criteria: [
          ["每個未決點都有人做的決定", "manual", false],
          ["每條需求都能追到原始說明或語音訊息", "judgement", false],
        ],
        decisions: [
          { step: 3, kind: "input", question: "志工能不能自己換班，還是一律由管理者調整？", context: "原始說明沒有提到換班", options: [{ id: "self", label: "志工可自己換班" }, { id: "admin", label: "由管理者調整" }] },
          { step: 3, kind: "choice", question: "簡訊提醒放第一期還是第二期？", options: [{ id: "p1", label: "第一期" }, { id: "p2", label: "第二期" }, { id: "out", label: "不做" }] },
        ],
      },
    ],
  },
  {
    name: "例行營運",
    description: "每週信件分診與摘要。",
    create: true,
    rail: ["pactui.sop", "pactui.memory"],
    project: { name: "信件分診", goal: "每週處理完收件匣，對外回覆都經人核准。" },
    tasks: [
      {
        title: "每週信件分診與摘要",
        type: "G",
        example: 35,
        step: 6,
        criteria: [
          ["本週每封信都有分類", "deterministic", true],
          ["對外的回覆草稿都經人核准後才寄出", "manual", false],
        ],
        decisions: [{ step: 6, kind: "approval", question: "3 封回覆草稿要寄出嗎？", context: "對外動作預設必經人（D-0019）", options: yesNo("寄出", "先不要") }],
      },
    ],
  },
];

async function seedSop(owner: User, setupWorkspace: Workspace) {
  const mine = (await storage.projections.listWorkspacesForUser(owner.id, { limit: 50 })).items;
  for (const demo of SOP_DEMO) {
    let ws = demo.create ? mine.find((w) => w.name === demo.name) : setupWorkspace;
    if (!ws) {
      ws = await svc.createWorkspace(owner, { name: demo.name, description: demo.description });
      console.log(`workspace ${ws.id}: ${demo.name}`);
    }
    const onRail = new Set((await modules.interfaces(owner, ws.id)).items.map((i) => i.moduleId));
    for (const moduleId of demo.rail) {
      if (!onRail.has(moduleId)) await modules.addInterface(owner, ws.id, { moduleId, interfaceId: "main" });
    }
    const existing = (await storage.projections.listProjects(ws.id, { limit: 200 })).items.find((p) => p.name === demo.project.name);
    if (existing) continue;
    const project = await svc.createProject(owner, ws.id, demo.project);
    await modules.attach(owner, project.id, { moduleId: "pactui.sop" });
    const scope = { kind: "project" as const, id: project.id };
    for (const d of demo.tasks) {
      const task = await svc.createTask(owner, project.id, {
        title: d.title,
        acceptanceCriteria: d.criteria.map(([text, level]) => ({ text, level })),
      });
      await svc.transitionTask(owner, task.id, { to: "in_progress" });
      const met = d.criteria.map(([, , m]) => m);
      if (met.some(Boolean)) {
        const fresh = (await storage.projections.getTask(task.id))!;
        await svc.updateTask(owner, task.id, { acceptanceCriteria: fresh.acceptanceCriteria.map((c, i) => ({ ...c, met: met[i] ?? false })) });
      }
      await modules.invoke(owner, "pactui.sop.classify", scope, { taskId: task.id, type: d.type, exampleRef: d.example });
      for (let s = 1; s < d.step; s++) await modules.invoke(owner, "pactui.sop.advance", scope, { taskId: task.id, direction: "forward" });
      for (const q of d.decisions) {
        await agents.requestDecision(owner, project.id, {
          question: q.question,
          kind: q.kind,
          options: q.options,
          taskId: task.id,
          context: { sopStep: q.step, ...(q.context ? { note: q.context } : {}) },
        });
      }
    }
    console.log(`SOP demo: ${demo.name} / ${demo.project.name} (${demo.tasks.length} tasks)`);
  }
}

try {
  let owner: User | null = await storage.projections.getUserByEmail(seed.owner.email);
  if (!(await svc.isSetUp())) {
    const res = await svc.setup({
      orgName: seed.orgName,
      edition: "personal",
      email: seed.owner.email,
      displayName: seed.owner.displayName,
      password: seed.owner.password,
      workspaceName: seed.teamName,
    });
    owner = res.user;
    console.log(`setup done: owner ${owner.email}`);
  }
  if (!owner) throw new Error(`server is already set up and ${seed.owner.email} does not exist; use a fresh PACTUI_DATA_DIR`);

  const workspaces = await storage.projections.listWorkspacesForUser(owner.id, { limit: 50 });
  const team = workspaces.items[0];
  if (!team) throw new Error("owner has no workspace");

  const root = await svc.ensureRoot(config.root ?? seed.root);
  if (root) console.log(`root account ${root.email}`);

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
  await seedSop(owner, team);
  console.log(`workspace ${team.id}; credentials: apps/server/seed/dev.json (dataDir ${config.dataDir})`);
} finally {
  modules.close();
  await storage.close();
}
