/**
 * Test-only: the M2.5 namespaces of the fake client (workspaces, rail, core, modules, records, the
 * SOP module's actions). Just enough state for component tests; the real behaviour is tested on the
 * server (apps/server/test/m25.test.ts).
 */
import {
  newId,
  rankBetween,
  type CoreView,
  type LlmEndpoint,
  type Module,
  type ModuleInstallation,
  type PactRecord,
  type Project,
  type Task,
  type Workspace,
  type WorkspaceInterface,
} from "@pactui/protocol";
import type { PactApiError, PactClient } from "@pactui/sdk";

type M25 = Pick<PactClient, "workspaces" | "core" | "context" | "llmEndpoints" | "workers" | "dispatches" | "modules" | "interfaces" | "records" | "actions">;

export interface WorkspaceMockCtx {
  wait(): Promise<void>;
  clone<T>(x: T): T;
  nowIso(): string;
  err(status: number, code: string, message: string, details?: Record<string, unknown>): PactApiError;
  teams: Workspace[];
  projects: Project[];
  tasks: Task[];
  userId(): string;
}

const BUILTINS: [string, string][] = [
  ["pactui.overview", "總覽"],
  ["pactui.sop", "流程"],
  ["pactui.board", "看板"],
  ["pactui.chat", "對話"],
  ["pactui.runs", "Run"],
  ["pactui.decisions", "待決"],
  ["pactui.workers", "worker團隊"],
  ["pactui.memory", "記憶"],
];

const meta = (now: string) => ({ createdAt: now, updatedAt: now, version: 1 });

export function builtinModule(id: string, name: string): Module {
  return {
    id,
    version: 1,
    origin: "builtin",
    manifest: { specVersion: 2, id, version: 1, name, interfaces: [{ id: "main", label: name }], collections: [], actions: [], reads: [], capabilities: [] },
    packageRef: null,
    sha256: null,
    publishedBy: { kind: "system", id: "system" },
    createdAt: new Date(0).toISOString(),
  } as unknown as Module;
}

export function createWorkspaceMock(ctx: WorkspaceMockCtx, initialRail: Record<string, string[]> = {}): M25 {
  const rail: WorkspaceInterface[] = [];
  const records: PactRecord[] = [];
  const endpoints: LlmEndpoint[] = [];
  const catalogue = BUILTINS.map(([id, name]) => builtinModule(id, name));

  const ws = (id: string) => {
    const w = ctx.teams.find((x) => x.id === id && x.members.some((m) => m.userId === ctx.userId()));
    if (!w) throw ctx.err(404, "not_found", "找不到工作空間");
    return w;
  };
  const sorted = (w: string) => rail.filter((r) => r.workspaceId === w).sort((a, b) => (a.rank < b.rank ? -1 : 1));
  const addRail = (w: string, moduleId: string) => {
    const last = sorted(w).at(-1);
    const item: WorkspaceInterface = {
      id: newId("workspaceInterface"),
      workspaceId: w as WorkspaceInterface["workspaceId"],
      moduleId,
      interfaceId: "main",
      rank: rankBetween(last?.rank ?? null, null),
      label: null,
      ...meta(ctx.nowIso()),
    };
    rail.push(item);
    return item;
  };
  for (const w of ctx.teams) for (const m of initialRail[w.id] ?? ["pactui.sop"]) addRail(w.id, m);

  const coreView = (w: Workspace): CoreView => {
    const ep = endpoints.find((e) => e.id === w.core.llmEndpointId);
    return {
    workspaceId: w.id,
    version: w.version,
    llm: ep
      ? { endpointId: ep.id, name: ep.name, provider: ep.provider, model: ep.model, baseUrl: ep.baseUrl, keyRef: ep.keyRef, keyPresent: false, status: "unchecked", checkedAt: null }
      : null,
    agents: [],
    runtime: null,
    workers: { defaultWorkerId: null, count: 0, items: [] },
    missing: [...(ep ? [] : (["llm"] as const)), "agents", "runtime"],
    };
  };
  const notHere = async (): Promise<never> => {
    throw ctx.err(501, "not_implemented", "not in the test fake");
  };
  const sopFor = (scopeId: string, taskId: string) => records.find((r) => r.scopeId === scopeId && r.data.taskId === taskId && !r.archived);

  return {
    workspaces: {
      async list() {
        await ctx.wait();
        return { items: ctx.clone(ctx.teams.filter((w) => w.members.some((m) => m.userId === ctx.userId()))), nextCursor: null };
      },
      async create(req) {
        await ctx.wait();
        const w: Workspace = {
          id: newId("workspace"),
          orgId: ctx.teams[0]!.orgId,
          name: req.name,
          description: req.description ?? "",
          icon: req.icon ?? null,
          status: "active",
          members: [{ userId: ctx.userId() as Workspace["members"][number]["userId"], role: "owner" }],
          core: { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null, defaultWorkerId: null },
          settings: {},
          templateRef: null,
          ...meta(ctx.nowIso()),
        };
        ctx.teams.push(w);
        addRail(w.id, "pactui.sop");
        return ctx.clone(w);
      },
      async get(id) {
        await ctx.wait();
        return ctx.clone(ws(id));
      },
      update: notHere,
      archive: notHere,
      reopen: notHere,
      addMember: notHere,
      changeMemberRole: notHere,
      removeMember: notHere,
      export: notHere,
      import: notHere,
    },
    core: {
      async get(id) {
        await ctx.wait();
        return coreView(ws(id));
      },
      async put(id, req) {
        await ctx.wait();
        const w = ws(id);
        w.core = { ...w.core, ...req };
        w.version++;
        return coreView(w);
      },
    },
    context: { get: notHere },
    llmEndpoints: {
      async list(id) {
        ws(id);
        return { items: ctx.clone(endpoints.filter((e) => e.workspaceId === id)), nextCursor: null };
      },
      async create(id, req) {
        await ctx.wait();
        ws(id);
        const ep = {
          id: newId("llmEndpoint"),
          workspaceId: id,
          name: req.name,
          provider: req.provider,
          model: req.model,
          baseUrl: req.baseUrl ?? null,
          keyRef: req.keyRef ?? null,
          options: {},
          environmentId: null,
          check: { status: "unchecked", at: null, error: null, keyPresent: false },
          ...meta(ctx.nowIso()),
        } as LlmEndpoint;
        endpoints.push(ep);
        return ctx.clone(ep);
      },
      get: notHere,
      update: notHere,
      remove: notHere,
      check: notHere,
    },
    workers: { list: notHere, create: notHere, get: notHere, update: notHere, rebind: notHere, pause: notHere, resume: notHere, retire: notHere, queue: notHere },
    dispatches: { list: notHere, listForProject: notHere, create: notHere, get: notHere, update: notHere, cancel: notHere },
    modules: {
      publish: notHere,
      async catalogue() {
        await ctx.wait();
        return { items: ctx.clone(catalogue), nextCursor: null };
      },
      version: notHere,
      file: notHere,
      async installed(id) {
        await ctx.wait();
        const w = ws(id);
        const items: ModuleInstallation[] = catalogue.map((m) => ({
          id: newId("moduleInstallation"),
          workspaceId: w.id,
          moduleId: m.id,
          moduleVersion: 1,
          status: "enabled",
          grantedCapabilities: [],
          grantedReads: [],
          config: {},
          installedBy: { kind: "system", id: "system" },
          ...meta(ctx.nowIso()),
        })) as unknown as ModuleInstallation[];
        return { items, nextCursor: null };
      },
      install: notHere,
      updateInstallation: notHere,
      uninstall: notHere,
      attached: notHere,
      async attach(projectId, req) {
        await ctx.wait();
        const p = ctx.projects.find((x) => x.id === projectId);
        if (!p) throw ctx.err(404, "not_found", "找不到 Project");
        if (!p.modules.some((m) => m.id === req.moduleId)) p.modules.push({ id: req.moduleId, version: 1 });
        return { id: newId("moduleAttachment"), projectId, moduleId: req.moduleId } as never;
      },
      updateAttachment: notHere,
      detach: notHere,
      data: notHere,
    },
    interfaces: {
      async list(id) {
        await ctx.wait();
        ws(id);
        return { items: ctx.clone(sorted(id)), nextCursor: null };
      },
      async add(id, req) {
        await ctx.wait();
        ws(id);
        if (sorted(id).some((r) => r.moduleId === req.moduleId)) throw ctx.err(409, "conflict", "已在左側欄");
        return ctx.clone(addRail(id, req.moduleId));
      },
      async update(itemId, req) {
        await ctx.wait();
        const item = rail.find((r) => r.id === itemId);
        if (!item) throw ctx.err(404, "not_found", "找不到");
        const list = sorted(item.workspaceId).filter((r) => r.id !== itemId);
        if (req.before) {
          const i = list.findIndex((r) => r.id === req.before);
          item.rank = rankBetween(list[i - 1]?.rank ?? null, list[i]!.rank);
        } else if (req.after) {
          const i = list.findIndex((r) => r.id === req.after);
          item.rank = rankBetween(list[i]!.rank, list[i + 1]?.rank ?? null);
        }
        if (req.label !== undefined) item.label = req.label;
        return ctx.clone(item);
      },
      async remove(itemId) {
        await ctx.wait();
        const i = rail.findIndex((r) => r.id === itemId);
        if (i >= 0) rail.splice(i, 1);
      },
    },
    records: {
      collections: notHere,
      async list(collectionId, q) {
        await ctx.wait();
        return { items: ctx.clone(records.filter((r) => r.collectionId === collectionId && (!q.scopeId || r.scopeId === q.scopeId) && !r.archived)), nextCursor: null };
      },
    },
    actions: {
      async invoke(actionId, req) {
        await ctx.wait();
        const input = req.input as { taskId: string; type?: string; direction?: string };
        const scopeId = req.scope.id;
        const p = ctx.projects.find((x) => x.id === scopeId);
        if (!p?.modules.some((m) => m.id === "pactui.sop")) throw ctx.err(409, "module_not_attached", "模組沒有接上");
        const rec = sopFor(scopeId, input.taskId);
        if (actionId === "pactui.sop.classify") {
          if (rec) rec.data = { ...rec.data, type: input.type };
          else
            records.push({
              id: newId("record"),
              collectionId: "pactui.sop:task_state",
              workspaceId: p.workspaceId,
              scopeId,
              state: null,
              data: { taskId: input.taskId, type: input.type, step: 1, exampleRef: null },
              archived: false,
              seq: 1,
              ...meta(ctx.nowIso()),
            } as PactRecord);
          return { result: {}, events: [] };
        }
        if (actionId === "pactui.sop.advance") {
          if (!rec) throw ctx.err(422, "validation_failed", "classify the task first");
          const step = Number(rec.data.step) + (input.direction === "back" ? -1 : 1);
          if (step < 1 || step > 8) throw ctx.err(422, "validation_failed", "out of range");
          rec.data = { ...rec.data, step };
          return { result: {}, events: [] };
        }
        throw ctx.err(422, "validation_failed", "no handler");
      },
    },
  };
}
