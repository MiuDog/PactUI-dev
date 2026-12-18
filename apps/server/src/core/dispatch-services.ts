/**
 * Workers and dispatches as a core capability (spec/09 §7.6a, §7.6b, D-0026, W10-A, W11-A, W13-A):
 * one FIFO queue per worker, concurrency 1, `notBefore` respected, runs created through dispatches.
 */
import {
  CreateDispatchRequest,
  CreateWorkerRequest,
  DISPATCH_TERMINAL,
  UpdateDispatchRequest,
  UpdateWorkerRequest,
  WorkerBinding,
  newId,
  type Actor,
  type ContentBlock,
  type Dispatch,
  type DispatchOrigin,
  type DispatchStatus,
  type PactEvent,
  type Project,
  type User,
  type Worker,
  type WorkerStatus,
} from "@pactui/protocol";
import type { FastifyBaseLogger } from "fastify";
import type { z } from "zod";
import { AppError, conflict, notFound } from "../errors.js";
import type { HarnessEngine } from "../harness/engine.js";
import type { PageRequest, PageResult, ProjectionStore } from "../storage/types.js";
import { actorOf, isRunPrincipal, requireProjectFor, requireWorkspace, type Caller } from "./access.js";
import type { CommandContext, Core } from "./core.js";

const DISPATCHER: Actor = { kind: "system", id: "dispatcher" };

export class DispatchServices {
  private chain: Promise<void> = Promise.resolve();
  private timer: NodeJS.Timeout | null = null;
  private unlisten: (() => void) | null = null;
  private closed = false;

  constructor(
    readonly core: Core,
    readonly engine: HarnessEngine,
    readonly log: FastifyBaseLogger,
  ) {}

  private get store(): ProjectionStore {
    return this.core.storage.projections;
  }

  /** Event wiring and a first pass over every queue (after a restart). */
  async init() {
    this.unlisten = this.core.bus.subscribeAll((e) => {
      if (e.type === "run.completed" || e.type === "run.failed" || e.type === "run.cancelled") void this.runEnded(e);
    });
    // Dispatches whose run ended while the server was down (the restart sweep fails those runs).
    for (const w of await this.store.listAllWorkspaces()) {
      for (const d of (await this.store.listDispatches({ workspaceId: w.id, status: ["running"] }, { limit: 500 })).items) {
        const run = d.runId ? await this.store.getRun(d.runId) : null;
        if (run && ["completed", "failed", "cancelled"].includes(run.status)) await this.finishFor(run.id, run.status);
      }
    }
    this.kick();
  }

  close() {
    this.closed = true;
    this.unlisten?.();
    if (this.timer) clearTimeout(this.timer);
  }

  /* ================= workers ================= */

  async listWorkers(user: User, workspaceId: string, f: { projectId?: string | undefined; status?: string[] | undefined } = {}): Promise<PageResult<Worker>> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return { items: await this.store.listWorkers(workspaceId, f), nextCursor: null };
  }

  private async requireWorker(user: User, workerId: string, action: "read" | "manage_agents") {
    const w = await this.store.getWorker(workerId);
    if (!w) throw notFound("worker");
    try {
      await requireWorkspace(this.store, user, w.workspaceId, action);
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("worker");
      throw err;
    }
    return w;
  }

  async getWorker(user: User, workerId: string): Promise<Worker> {
    return this.requireWorker(user, workerId, "read");
  }

  private async checkBinding(store: ProjectionStore, workspaceId: string, b: WorkerBinding) {
    if (b.agentSourceId) {
      const s = await store.getAgentSource(b.agentSourceId);
      if (!s || s.workspaceId !== workspaceId) throw new AppError("validation_failed", "agent source not found in this workspace", { field: "binding.agentSourceId" });
    }
    if (b.environmentId) {
      const env = await store.getEnvironment(b.environmentId);
      if (!env || env.workspaceId !== workspaceId) throw new AppError("validation_failed", "environment not found in this workspace", { field: "binding.environmentId" });
    }
  }

  async createWorker(user: User, workspaceId: string, input: z.input<typeof CreateWorkerRequest>): Promise<Worker> {
    const req = CreateWorkerRequest.parse(input);
    const workerId = newId("worker");
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "manage_agents");
      await this.checkBinding(store, workspace.id, req.binding);
      if (req.projectId) {
        const p = await store.getProject(req.projectId);
        if (!p || p.workspaceId !== workspace.id) throw new AppError("validation_failed", "project not found in this workspace", { field: "projectId" });
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "worker.created", {
        workerId,
        projectId: req.projectId,
        name: req.name,
        responsibility: req.responsibility,
        binding: req.binding,
        isDefault: false,
      });
    });
    return (await this.store.getWorker(workerId))!;
  }

  async updateWorker(user: User, workerId: string, input: z.input<typeof UpdateWorkerRequest>): Promise<Worker> {
    const req = UpdateWorkerRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const w = await this.requireWorker(user, workerId, "manage_agents");
      if (w.status === "retired") throw new AppError("worker_unavailable", "the worker is retired");
      if (req.name === undefined && req.responsibility === undefined) return;
      await ctx.emit({ kind: "workspace", id: w.workspaceId }, "worker.updated", { workerId: w.id, ...req });
    });
    return (await this.store.getWorker(workerId))!;
  }

  async rebindWorker(user: User, workerId: string, input: unknown): Promise<Worker> {
    const binding = WorkerBinding.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const w = await this.requireWorker(user, workerId, "manage_agents");
      if (w.status === "retired") throw new AppError("worker_unavailable", "the worker is retired");
      await this.checkBinding(ctx.tx.projections, w.workspaceId, binding);
      await ctx.emit({ kind: "workspace", id: w.workspaceId }, "worker.rebound", { workerId: w.id, binding });
    });
    this.kick();
    return (await this.store.getWorker(workerId))!;
  }

  async setPaused(user: User, workerId: string, paused: boolean): Promise<Worker> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const w = await this.requireWorker(user, workerId, "manage_agents");
      if (w.status === "retired") throw new AppError("worker_unavailable", "the worker is retired");
      const busy = (await ctx.tx.projections.listDispatches({ workerId: w.id, status: ["running"] }, { limit: 1 })).items.length > 0;
      const to: WorkerStatus = paused ? "paused" : busy ? "running" : "idle";
      if (to !== w.status) await ctx.emit({ kind: "workspace", id: w.workspaceId }, "worker.status_changed", { workerId: w.id, from: w.status, to });
    });
    if (!paused) this.kick();
    return (await this.store.getWorker(workerId))!;
  }

  async retireWorker(user: User, workerId: string): Promise<Worker> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const w = await this.requireWorker(user, workerId, "manage_agents");
      if (w.status === "retired") return;
      if (w.isDefault) throw new AppError("validation_failed", "the default executor cannot be retired", { reason: "default_worker" });
      const open = (await ctx.tx.projections.listDispatches({ workerId: w.id, status: ["queued", "running"] }, { limit: 1 })).items;
      if (open.length) throw new AppError("in_use", "the worker still has queued or running dispatches", { dispatches: open.map((d) => d.id) });
      await ctx.emit({ kind: "workspace", id: w.workspaceId }, "worker.retired", { workerId: w.id });
    });
    return (await this.store.getWorker(workerId))!;
  }

  async workerQueue(user: User, workerId: string): Promise<PageResult<Dispatch>> {
    const w = await this.requireWorker(user, workerId, "read");
    return { items: withPositions(await this.store.listQueue(w.id)), nextCursor: null };
  }

  /* ================= dispatches ================= */

  async createDispatch(caller: Caller, workspaceId: string, input: z.input<typeof CreateDispatchRequest>, origin?: Partial<DispatchOrigin>): Promise<Dispatch> {
    const { result: dispatchId } = await this.core.execute(actorOf(caller), (ctx) => this.queueIn(ctx, caller, workspaceId, input, origin));
    this.kick();
    return this.withPosition((await this.store.getDispatch(dispatchId))!);
  }

  /** Queues a dispatch inside an open command (also used by module code, §6.8). Call `kick()` after commit. */
  async queueIn(ctx: CommandContext, caller: Caller, workspaceId: string, input: z.input<typeof CreateDispatchRequest>, origin?: Partial<DispatchOrigin>): Promise<Dispatch["id"]> {
    const req = CreateDispatchRequest.parse(input);
    const dispatchId = newId("dispatch");
    {
      const store = ctx.tx.projections;
      const { project } = await requireProjectFor(store, caller, req.projectId, "write_task");
      if (project.workspaceId !== workspaceId) throw notFound("project");
      const workspace = (await store.getWorkspace(project.workspaceId))!;
      if (workspace.status === "archived") throw new AppError("validation_failed", "workspace is archived", { reason: "workspace_archived" });
      const workerId = req.workerId ?? workspace.core.defaultWorkerId;
      if (!workerId) throw new AppError("worker_unavailable", "the workspace has no default executor");
      const worker = await this.usableWorker(store, workerId, project);
      if (req.taskId) await this.checkTask(store, project, req.taskId, worker.id);
      const o: DispatchOrigin = isRunPrincipal(caller)
        ? { kind: "agent", runId: caller.runId, ...origin }
        : { kind: "user", userId: caller.id, ...origin };
      if (req.recordId) o.recordId = req.recordId;
      await ctx.emit({ kind: "workspace", id: workspace.id }, "dispatch.queued", {
        dispatchId,
        projectId: project.id,
        workerId: worker.id,
        taskId: req.taskId ?? null,
        input: req.input as ContentBlock[],
        notBefore: req.notBefore ?? null,
        origin: o,
      });
    }
    return dispatchId;
  }

  private async usableWorker(store: ProjectionStore, workerId: string, project: Project): Promise<Worker> {
    const w = await store.getWorker(workerId);
    if (!w || w.workspaceId !== project.workspaceId) throw new AppError("validation_failed", "worker not found in this workspace", { field: "workerId" });
    if (w.status === "retired") throw new AppError("worker_unavailable", "the worker is retired", { workerId: w.id, reason: "retired" });
    if (w.projectId && w.projectId !== project.id) throw new AppError("worker_unavailable", "the worker belongs to another project", { workerId: w.id, reason: "other_project" });
    const src = w.binding.agentSourceId ? await store.getAgentSource(w.binding.agentSourceId) : null;
    if (!src) throw new AppError("worker_unavailable", "the worker has no usable agent source", { workerId: w.id, reason: "no_agent_source" });
    return w;
  }

  /** F-07 AC-4: a task is worked by one worker at a time. */
  private async checkTask(store: ProjectionStore, project: Project, taskId: string, workerId: string, except?: string) {
    const task = await store.getTask(taskId);
    if (!task || task.projectId !== project.id) throw new AppError("validation_failed", "task not found in this project", { field: "taskId" });
    const open = (await store.listDispatches({ projectId: project.id, status: ["queued", "running"] }, { limit: 500 })).items;
    const other = open.find((d) => d.taskId === taskId && d.workerId !== workerId && d.id !== except);
    if (other) throw new AppError("task_already_assigned", "another worker already has a dispatch for this task", { dispatchId: other.id, workerId: other.workerId });
  }

  private async readable(caller: Caller, d: Dispatch | null): Promise<Dispatch> {
    if (!d) throw notFound("dispatch");
    try {
      await requireProjectFor(this.store, caller, d.projectId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("dispatch");
      throw err;
    }
    return d;
  }

  async getDispatch(caller: Caller, dispatchId: string): Promise<Dispatch> {
    return this.withPosition(await this.readable(caller, await this.store.getDispatch(dispatchId)));
  }

  async listDispatches(user: User, workspaceId: string, status: DispatchStatus[] | undefined, page: PageRequest): Promise<PageResult<Dispatch>> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    const res = await this.store.listDispatches({ workspaceId, status }, page);
    return { ...res, items: await Promise.all(res.items.map((d) => this.withPosition(d))) };
  }

  async listProjectDispatches(caller: Caller, projectId: string, status: DispatchStatus[] | undefined, page: PageRequest): Promise<PageResult<Dispatch>> {
    await requireProjectFor(this.store, caller, projectId, "read");
    const res = await this.store.listDispatches({ projectId, status }, page);
    return { ...res, items: await Promise.all(res.items.map((d) => this.withPosition(d))) };
  }

  async updateDispatch(caller: Caller, dispatchId: string, input: z.input<typeof UpdateDispatchRequest>): Promise<Dispatch> {
    await this.core.execute(actorOf(caller), (ctx) => this.updateIn(ctx, caller, dispatchId, input));
    this.kick();
    return this.withPosition((await this.store.getDispatch(dispatchId))!);
  }

  async updateIn(ctx: CommandContext, caller: Caller, dispatchId: string, input: z.input<typeof UpdateDispatchRequest>): Promise<void> {
    const req = UpdateDispatchRequest.parse(input);
    {
      const store = ctx.tx.projections;
      const d = await this.readable(caller, await store.getDispatch(dispatchId));
      const { project } = await requireProjectFor(store, caller, d.projectId, "write_task");
      if (d.status !== "queued") throw new AppError("dispatch_started", "only queued dispatches can be changed", { status: d.status });
      if (req.workerId && req.workerId !== d.workerId) {
        await this.usableWorker(store, req.workerId, project);
        if (d.taskId) await this.checkTask(store, project, d.taskId, req.workerId, d.id);
      }
      const changes: { workerId?: Worker["id"]; input?: ContentBlock[]; notBefore?: string | null } = {};
      if (req.workerId !== undefined) changes.workerId = req.workerId;
      if (req.input !== undefined) changes.input = req.input as ContentBlock[];
      if (req.notBefore !== undefined) changes.notBefore = req.notBefore;
      if (Object.keys(changes).length === 0) return;
      await ctx.emit({ kind: "workspace", id: d.workspaceId }, "dispatch.updated", { dispatchId: d.id, ...changes });
    }
  }

  async cancelDispatch(caller: Caller, dispatchId: string): Promise<Dispatch> {
    await this.core.execute(actorOf(caller), (ctx) => this.cancelIn(ctx, caller, dispatchId));
    return this.withPosition((await this.store.getDispatch(dispatchId))!);
  }

  async cancelIn(ctx: CommandContext, caller: Caller, dispatchId: string): Promise<void> {
    {
      const store = ctx.tx.projections;
      const d = await this.readable(caller, await store.getDispatch(dispatchId));
      await requireProjectFor(store, caller, d.projectId, "write_task");
      if (d.status === "running") throw new AppError("dispatch_started", "the dispatch has started; cancel its run first", { runId: d.runId });
      if (d.status !== "queued") throw conflict(`dispatch is already ${d.status}`, { status: d.status });
      await ctx.emit({ kind: "workspace", id: d.workspaceId }, "dispatch.cancelled", { dispatchId: d.id });
    }
  }

  private async withPosition(d: Dispatch): Promise<Dispatch> {
    if (d.status !== "queued") return { ...d, position: null };
    const q = await this.store.listQueue(d.workerId);
    return { ...d, position: q.findIndex((x) => x.id === d.id) + 1 || null };
  }

  /* ================= scheduler (W13-A) ================= */

  /** Re-checks every queue; serialized so two passes never start the same dispatch. */
  kick(): Promise<void> {
    if (this.closed) return this.chain;
    this.chain = this.chain.then(() => this.pass()).catch((err) => this.log.error({ err }, "dispatch scheduling failed"));
    return this.chain;
  }

  /** Waits for pending scheduling (tests). */
  idle(): Promise<void> {
    return this.chain;
  }

  private async pass() {
    if (this.closed) return;
    const now = Date.now();
    let nextWake: number | null = null;
    for (const ws of await this.store.listAllWorkspaces()) {
      if (ws.status !== "active") continue;
      for (const w of await this.store.listWorkers(ws.id)) {
        if (w.status !== "idle") continue;
        const queue = await this.store.listQueue(w.id);
        const running = (await this.store.listDispatches({ workspaceId: ws.id, status: ["running"] }, { limit: 500 })).items;
        for (const d of queue) {
          if (d.notBefore && Date.parse(d.notBefore) > now) {
            nextWake = Math.min(nextWake ?? Infinity, Date.parse(d.notBefore));
            continue;
          }
          // F-07 AC-4: wait while another worker is on the same task.
          if (d.taskId && running.some((r) => r.taskId === d.taskId)) continue;
          await this.start(w, d);
          break;
        }
      }
    }
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (nextWake !== null && !this.closed) {
      this.timer = setTimeout(() => void this.kick(), Math.max(10, nextWake - Date.now()));
      this.timer.unref?.();
    }
  }

  private async start(w: Worker, d: Dispatch) {
    let created: { runId: string; projectId: string } | null = null;
    try {
      await this.core.execute(DISPATCHER, async (ctx) => {
        const store = ctx.tx.projections;
        const cur = await store.getDispatch(d.id);
        const worker = await store.getWorker(w.id);
        if (cur?.status !== "queued" || worker?.status !== "idle" || cur.workerId !== worker.id) return;
        const project = (await store.getProject(cur.projectId))!;
        const scope = { kind: "workspace", id: cur.workspaceId } as const;
        try {
          const input: ContentBlock[] = worker.responsibility
            ? [{ type: "text", text: `[職責] ${worker.responsibility}` }, ...cur.input]
            : cur.input;
          const run = await this.engine.createRunIn(
            ctx,
            project,
            {
              harness: worker.binding.harnessId && worker.binding.harnessVersion ? { id: worker.binding.harnessId, version: worker.binding.harnessVersion } : null,
              agentSourceId: worker.binding.agentSourceId ?? "",
              ...(worker.binding.environmentId ? { environmentId: worker.binding.environmentId } : {}),
              workerId: worker.id,
              ...(cur.taskId ? { taskId: cur.taskId } : {}),
              input,
            },
            "api",
          );
          await ctx.emit(scope, "dispatch.started", { dispatchId: cur.id, runId: run.id });
          await ctx.emit(scope, "worker.status_changed", { workerId: worker.id, from: worker.status, to: "running" });
          created = { runId: run.id, projectId: project.id };
        } catch (err) {
          if (!(err instanceof AppError)) throw err;
          await failDispatch(ctx, cur.workspaceId, cur.id, err.code, err.message);
        }
      });
    } catch (err) {
      this.log.error({ err, dispatchId: d.id }, "starting a dispatch failed");
      return;
    }
    if (created) {
      const c = created as { runId: string; projectId: string };
      this.engine.markDispatchRun(c.runId);
      this.engine.afterCreate(c.runId, c.projectId);
    } else {
      // The dispatch failed to start; the next one in the queue may still go.
      queueMicrotask(() => void this.kick());
    }
  }

  private async runEnded(e: PactEvent) {
    const runId = (e.payload as { runId: string }).runId;
    const status = e.type === "run.completed" ? "completed" : e.type === "run.failed" ? "failed" : "cancelled";
    await this.finishFor(runId, status);
    this.kick();
  }

  private async finishFor(runId: string, status: string) {
    const d = await this.store.findDispatchByRun(runId);
    if (!d || d.status !== "running") return;
    await this.core
      .execute(DISPATCHER, async (ctx) => {
        const cur = await ctx.tx.projections.getDispatch(d.id);
        if (cur?.status !== "running") return;
        const scope = { kind: "workspace", id: cur.workspaceId } as const;
        if (status === "completed") await ctx.emit(scope, "dispatch.finished", { dispatchId: cur.id });
        else await ctx.emit(scope, "dispatch.failed", { dispatchId: cur.id, error: { code: `run_${status}`, message: `the run ${status}` } });
        const w = await ctx.tx.projections.getWorker(cur.workerId);
        if (w?.status === "running") await ctx.emit(scope, "worker.status_changed", { workerId: w.id, from: "running", to: "idle" });
      })
      .catch((err) => this.log.error({ err, runId }, "closing a dispatch failed"));
  }
}

async function failDispatch(ctx: CommandContext, workspaceId: string, dispatchId: Dispatch["id"], code: string, message: string) {
  await ctx.emit({ kind: "workspace", id: workspaceId as Dispatch["workspaceId"] }, "dispatch.failed", { dispatchId, error: { code, message } });
}

function withPositions(queue: Dispatch[]): Dispatch[] {
  return queue.map((d, i) => ({ ...d, position: i + 1 }));
}

export const isTerminal = (s: DispatchStatus) => DISPATCH_TERMINAL.includes(s);
