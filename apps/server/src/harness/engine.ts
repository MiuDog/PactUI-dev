import { randomBytes } from "node:crypto";
import type { FastifyBaseLogger } from "fastify";
import {
  CreateRunRequest,
  RUN_TERMINAL,
  newId,
  type Actor,
  type ContentBlock,
  type Project,
  type Run,
  type RunOrigin,
  type RunStatus,
  type User,
} from "@pactui/protocol";
import type { z } from "zod";
import { hashToken } from "../auth/auth.js";
import { actorOf, requireProject, type RunPrincipal } from "../core/access.js";
import type { CommandContext, Core } from "../core/core.js";
import type { Services } from "../core/services.js";
import { AppError, conflict, notFound } from "../errors.js";
import type { RunnerHub } from "../runners/hub.js";
import { resolveHarness } from "./builtin.js";
import { RunExecution } from "./execution.js";

export interface EngineOptions {
  /** Server URL as reachable from runner hosts (PACTUI_PUBLIC_URL); the MCP endpoint is `<url>/mcp`. */
  publicUrl: () => string;
  /** Concurrent runs per project (F-11 AC-6). */
  concurrency: number;
  /** Time between session/cancel and agent.kill (F-11 AC-3). */
  cancelGraceMs: number;
  version: string;
}

const ACTIVE: readonly RunStatus[] = ["pending", "running", "waiting_decision"];

/**
 * Harness Engine (spec/05, in-process): run lifecycle, per-project queueing, and one RunExecution
 * (ACP client over the Runner Protocol) per started run.
 */
export class HarnessEngine {
  private readonly executions = new Map<string, RunExecution>();
  private readonly unlisten: (() => void)[] = [];
  private closed = false;

  constructor(
    readonly core: Core,
    readonly services: Services,
    readonly hub: RunnerHub,
    readonly log: FastifyBaseLogger,
    readonly opts: EngineOptions,
  ) {}

  get store() {
    return this.core.storage.projections;
  }

  /** Restart sweep (spec/07 §1) and event wiring. Call once after the storage is open. */
  async init(): Promise<void> {
    const stale = await this.store.listRunsByStatus(ACTIVE);
    for (const run of stale) {
      if (run.origin === "external_session") continue; // not driven by the engine
      await this.core
        .execute(this.harnessActor(run), async (ctx) => {
          await this.cancelOpenDecisions(ctx, run, "server_restart");
          await ctx.emit({ kind: "project", id: run.projectId }, "run.failed", {
            runId: run.id,
            stopReason: "server_restart",
            error: "the server restarted while the run was in progress",
          });
        })
        .catch((err) => this.log.error({ err, runId: run.id }, "restart sweep failed"));
      await this.core.storage.transaction((tx) => tx.auth.revokeRunTokens(run.id, new Date().toISOString()));
    }
    this.unlisten.push(
      this.core.bus.subscribeAll((e) => {
        if (e.type === "decision.resolved") {
          for (const ex of this.executions.values()) ex.decisionResolved(e.payload.decisionId, e.payload.optionId);
        } else if (e.type === "decision.cancelled" || e.type === "decision.expired") {
          for (const ex of this.executions.values()) ex.decisionResolved(e.payload.decisionId, null);
        }
      }),
      this.hub.onRunnerOffline((runnerId) => {
        for (const ex of [...this.executions.values()]) if (ex.runnerId === runnerId) void ex.fail("runner_offline", "runner went offline");
      }),
    );
  }

  close() {
    this.closed = true;
    for (const fn of this.unlisten) fn();
    for (const ex of this.executions.values()) ex.dispose();
    this.executions.clear();
  }

  harnessActor(run: Pick<Run, "id" | "harness">): Actor {
    return { kind: "harness", id: run.harness?.id ?? "passthrough", runId: run.id };
  }

  /** Run principal used when the harness itself changes tasks (actor kind harness). */
  harnessPrincipal(run: Run): RunPrincipal {
    return { kind: "run", runId: run.id, projectId: run.projectId, tokenKind: "run", actor: this.harnessActor(run) };
  }

  /* ---------------- commands ---------------- */

  async createRun(user: User, projectId: string, input: z.input<typeof CreateRunRequest>): Promise<Run> {
    const { result } = await this.core.execute(actorOf(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "run");
      return this.createRunIn(ctx, project, input, "web");
    });
    this.afterCreate(result.id, projectId);
    return result;
  }

  /** Queues the first input and lets the per-project scheduler start the run. */
  afterCreate(runId: string, projectId: string) {
    void this.schedule(projectId);
    void runId;
  }

  /**
   * Writes run.created + the first user message inside a command (REST runs and dispatches,
   * spec/09 §7.6b). Permission checks are the caller's.
   */
  async createRunIn(ctx: CommandContext, project: Project, input: z.input<typeof CreateRunRequest>, origin: RunOrigin): Promise<Run> {
    const req = CreateRunRequest.parse(input);
    const harness = resolveHarness(req.harness);
    const runId = newId("run");
    {
      if (project.status === "archived") throw new AppError("project_archived", "project is archived");
      const source = await ctx.tx.projections.getAgentSource(req.agentSourceId);
      if (!source || source.workspaceId !== project.workspaceId) throw new AppError("validation_failed", "agent source not found in this workspace", { field: "agentSourceId" });
      const environmentId = req.environmentId ?? project.workdir?.environmentId ?? null;
      if (environmentId) {
        const env = await ctx.tx.projections.getEnvironment(environmentId);
        if (!env || env.workspaceId !== project.workspaceId) throw new AppError("validation_failed", "environment not found in this workspace", { field: "environmentId" });
      } else if (source.kind === "acp") {
        throw new AppError("validation_failed", "no environment: bind a workspace to the project or pass environmentId", { field: "environmentId" });
      }
      let taskTitle: string | null = null;
      if (req.taskId) {
        const task = await ctx.tx.projections.getTask(req.taskId);
        if (!task || task.projectId !== project.id) throw new AppError("validation_failed", "task not found in this project", { field: "taskId" });
        taskTitle = `#${task.number} ${task.title}`;
      }
      const firstText = req.input.find((b) => b.type === "text");
      const title = req.title ?? taskTitle ?? (firstText && firstText.type === "text" ? firstText.text.slice(0, 80) : "Run");
      const scope = { kind: "project", id: project.id } as const;
      await ctx.emit(
        scope,
        "run.created",
        {
          runId,
          title,
          workerId: req.workerId ?? null,
          taskId: req.taskId ?? null,
          harness: harness.ref,
          agentSourceId: source.id,
          environmentId,
          origin,
          externalName: null,
        },
        { correlationId: runId },
      );
      await ctx.emit(
        scope,
        "message.posted",
        {
          messageId: newId("message"),
          runId,
          sessionId: null,
          channel: { kind: "session", id: runId },
          role: "user",
          kind: "message",
          content: req.input,
        },
        { correlationId: runId },
      );
      this.pendingInput.set(runId, req.input);
      return (await ctx.tx.projections.getRun(runId))!;
    }
  }

  /** Runs started by a dispatch: they complete when a turn ends instead of waiting for more input. */
  private readonly dispatchRuns = new Set<string>();
  markDispatchRun(runId: string) {
    this.dispatchRuns.add(runId);
  }
  isDispatchRun(runId: string) {
    return this.dispatchRuns.has(runId);
  }

  /** First-turn input of runs still waiting for a slot. */
  private readonly pendingInput = new Map<string, ContentBlock[]>();

  async postMessage(user: User, runId: string, content: ContentBlock[]): Promise<Run> {
    const run = await this.loadRunFor(user, runId, "run");
    if (RUN_TERMINAL.includes(run.status)) throw conflict(`run is ${run.status}`);
    if (run.origin === "external_session") throw new AppError("invalid_request", "external session runs do not take messages");
    const ex = this.executions.get(run.id);
    if (!ex || !ex.canTakeMessage()) throw conflict("the agent is still working on the previous message");
    await this.core.execute(actorOf(user), (ctx) =>
      ctx.emit(
        { kind: "project", id: run.projectId },
        "message.posted",
        { messageId: newId("message"), runId: run.id, sessionId: ex.sessionId, channel: { kind: "session", id: ex.sessionId ?? run.id }, role: "user", kind: "message", content },
        { correlationId: run.id },
      ),
    );
    void ex.prompt(content);
    return (await this.store.getRun(run.id))!;
  }

  async cancel(user: User, runId: string): Promise<Run> {
    const run = await this.loadRunFor(user, runId, "run");
    if (RUN_TERMINAL.includes(run.status)) return run;
    const ex = this.executions.get(run.id);
    if (ex) {
      await ex.cancel();
    } else {
      // Queued (pending) run or an external session: nothing is running, end it directly.
      this.pendingInput.delete(run.id);
      await this.core.execute(actorOf(user), async (ctx) => {
        await this.cancelOpenDecisions(ctx, run, "run cancelled");
        await ctx.emit({ kind: "project", id: run.projectId }, "run.cancelled", { runId: run.id });
      });
      await this.core.storage.transaction((tx) => tx.auth.revokeRunTokens(run.id, new Date().toISOString()));
    }
    return (await this.store.getRun(run.id))!;
  }

  /** D-0020: an external session (the user's own CLI / editor) gets a project-scoped MCP token and a run. */
  async createExternalSession(user: User, projectId: string, req: { name: string; expiresAt?: string | undefined }): Promise<{ token: string; runId: string }> {
    const runId = newId("run");
    const token = `pact_x_${randomBytes(32).toString("base64url")}`;
    if (req.expiresAt !== undefined && Number.isNaN(Date.parse(req.expiresAt))) throw new AppError("invalid_request", "expiresAt must be an ISO date-time");
    await this.core.execute(actorOf(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "run");
      if (project.status === "archived") throw new AppError("project_archived", "project is archived");
      const scope = { kind: "project", id: project.id } as const;
      await ctx.emit(scope, "run.created", {
        runId,
        title: req.name,
        workerId: null,
        taskId: null,
        harness: null,
        agentSourceId: null,
        environmentId: null,
        origin: "external_session",
        externalName: req.name,
      });
      await ctx.emit(scope, "run.started", { runId });
      await ctx.tx.auth.insertRunToken({
        tokenHash: hashToken(token),
        runId,
        projectId: project.id,
        kind: "external_session",
        name: req.name,
        userId: user.id,
        createdAt: ctx.now,
        expiresAt: req.expiresAt ?? null,
        revokedAt: null,
      });
    });
    return { token, runId };
  }

  /* ---------------- scheduling ---------------- */

  private scheduling = new Map<string, Promise<void>>();

  /** Start queued runs of a project while below the concurrency limit (F-11 AC-6). */
  schedule(projectId: string): Promise<void> {
    const prev = this.scheduling.get(projectId) ?? Promise.resolve();
    const next = prev.then(() => this.scheduleNow(projectId)).catch((err) => this.log.error({ err, projectId }, "scheduling failed"));
    this.scheduling.set(projectId, next);
    return next;
  }

  private async scheduleNow(projectId: string) {
    if (this.closed) return;
    const busy = [...this.executions.values()].filter((e) => e.projectId === projectId && e.isBusy()).length;
    let free = this.opts.concurrency - busy;
    if (free <= 0) return;
    const pending = (await this.store.listRuns(projectId, { status: ["pending"] }, { limit: 200 })).items.reverse();
    for (const run of pending) {
      if (free <= 0) break;
      if (this.executions.has(run.id)) continue;
      const input = this.pendingInput.get(run.id);
      this.pendingInput.delete(run.id);
      const ex = new RunExecution(this, run, resolveHarness(run.harness));
      this.executions.set(run.id, ex);
      free--;
      void ex.start(input ?? (await this.firstUserMessage(run.id)));
    }
  }

  private async firstUserMessage(runId: string): Promise<ContentBlock[]> {
    const entries = await this.store.listTranscript(runId);
    const m = entries.find((e) => e.kind === "message" && e.role === "user");
    return m && m.kind === "message" ? m.content : [{ type: "text", text: "" }];
  }

  /** Called by an execution when its run reached a terminal state or became idle. */
  executionIdle(ex: RunExecution) {
    void this.schedule(ex.projectId);
  }

  executionEnded(ex: RunExecution) {
    this.dispatchRuns.delete(ex.runId);
    if (this.executions.get(ex.runId) === ex) this.executions.delete(ex.runId);
    void this.schedule(ex.projectId);
  }

  getExecution(runId: string) {
    return this.executions.get(runId);
  }

  /* ---------------- helpers ---------------- */

  async cancelOpenDecisions(ctx: CommandContext, run: Pick<Run, "id" | "projectId">, reason: string) {
    const open = await ctx.tx.projections.listDecisions(run.projectId, { status: ["open"], runId: run.id }, { limit: 200 });
    for (const d of open.items) {
      await ctx.emit({ kind: "project", id: run.projectId }, "decision.cancelled", { decisionId: d.id, reason });
    }
  }

  private async loadRunFor(user: User, runId: string, action: "read" | "run"): Promise<Run> {
    const run = await this.store.getRun(runId);
    if (!run) throw notFound("run");
    try {
      await requireProject(this.store, user, run.projectId, action);
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("run");
      throw err;
    }
    return run;
  }

  async issueRunToken(run: Run): Promise<string> {
    const token = `pact_run_${randomBytes(32).toString("base64url")}`;
    await this.core.storage.transaction((tx) =>
      tx.auth.insertRunToken({
        tokenHash: hashToken(token),
        runId: run.id,
        projectId: run.projectId,
        kind: "run",
        name: null,
        userId: null,
        createdAt: new Date().toISOString(),
        expiresAt: null,
        revokedAt: null,
      }),
    );
    return token;
  }
}
