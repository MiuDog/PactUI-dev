import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  CreateAgentSourceRequest,
  PAIRING_CODE_TTL_MS,
  PairRunnerRequest,
  Workdir,
  newId,
  type AgentSource,
  type AgentSourceAvailability,
  type AgentSourceWithStatus,
  type Decision,
  type DecisionOption,
  type ExecutionEnvironment,
  type Project,
  type ResolveDecisionRequest,
  type Runner,
  type User,
} from "@pactui/protocol";
import type { z } from "zod";
import { hashToken } from "../auth/auth.js";
import { AppError, conflict, notFound } from "../errors.js";
import { STRINGS } from "../harness/strings.js";
import type { RunnerHub } from "../runners/hub.js";
import { validateWorkdir } from "./validate.js";
import { releaseBlockers } from "./blockers.js";
import { actorOf, requireProject, requireProjectFor, requireWorkspace, type Caller } from "./access.js";
import type { Core } from "./core.js";

/** GET <baseUrl>/api/tags with a short timeout; offline on any failure. */
export async function probeOllama(baseUrl: string, timeoutMs = 3000): Promise<{ online: boolean; models: string[] }> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/api/tags`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { online: false, models: [] };
    const body = (await res.json()) as { models?: { name?: string; model?: string }[] };
    return { online: true, models: (body.models ?? []).map((m) => m.name ?? m.model ?? "").filter(Boolean) };
  } catch {
    return { online: false, models: [] };
  }
}

const PAIRING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
const hashCode = (code: string) => createHash("sha256").update(`pairing:${normalizeCode(code)}`).digest("hex");

/** Values of agent source env are never returned (F-18 AC-4). */
export function maskSource(src: AgentSource): AgentSource {
  if (src.kind !== "acp") return src;
  return { ...src, config: { ...src.config, env: Object.fromEntries(Object.keys(src.config.env).map((k) => [k, "***"])) } };
}

/**
 * M2 services: decisions, agent sources, runners, environments, workspace binding.
 * Runs themselves are driven by the HarnessEngine.
 */
export class AgentServices {
  constructor(
    readonly core: Core,
    readonly hub: RunnerHub,
  ) {}

  private get store() {
    return this.core.storage.projections;
  }

  private expiryTimer: NodeJS.Timeout | null = null;

  /** F-09 AC-5: expire open decisions past their expiresAt (checked every `intervalMs`). */
  startExpirySweep(intervalMs = 1000): void {
    if (this.expiryTimer) return;
    this.expiryTimer = setInterval(() => void this.expireDue().catch(() => undefined), intervalMs);
    this.expiryTimer.unref();
  }

  stop(): void {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
    this.expiryTimer = null;
  }

  /** Writes decision.expired for every open decision whose time is up; returns how many expired. */
  async expireDue(now = new Date()): Promise<number> {
    const due = await this.store.listExpiredDecisions(now.toISOString());
    let n = 0;
    for (const d of due) {
      await this.core
        .execute({ kind: "system", id: "decision-expiry" }, async (ctx) => {
          const cur = await ctx.tx.projections.getDecision(d.id);
          if (cur?.status !== "open") return;
          await ctx.emit({ kind: "project", id: d.projectId }, "decision.expired", { decisionId: d.id });
          n++;
        })
        .catch(() => undefined);
    }
    return n;
  }

  /* ---------------- decisions (F-09) ---------------- */

  async getDecision(caller: Caller, decisionId: string): Promise<Decision> {
    const d = await this.store.getDecision(decisionId);
    if (!d) throw notFound("decision");
    try {
      await requireProjectFor(this.store, caller, d.projectId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("decision");
      throw err;
    }
    return d;
  }

  /** First answer wins; answering a resolved / expired / cancelled decision → 409 (F-09 AC-3). */
  async resolveDecision(user: User, decisionId: string, req: ResolveDecisionRequest): Promise<Decision> {
    const { result } = await this.core.execute(actorOf(user), async (ctx) => {
      const d = await ctx.tx.projections.getDecision(decisionId);
      if (!d) throw notFound("decision");
      try {
        await requireProject(ctx.tx.projections, user, d.projectId, "run");
      } catch (err) {
        if (err instanceof AppError && err.code === "not_found") throw notFound("decision");
        throw err;
      }
      if (d.status !== "open") throw conflict(`decision is already ${d.status}`, { status: d.status });
      if (d.options.length > 0) {
        if (!req.optionId) throw new AppError("validation_failed", "optionId is required", { field: "optionId" });
        if (!d.options.some((o) => o.id === req.optionId)) throw new AppError("validation_failed", "unknown option", { field: "optionId" });
      } else if (!req.text?.trim() && !req.optionId) {
        throw new AppError("validation_failed", "text is required", { field: "text" });
      }
      await ctx.emit({ kind: "project", id: d.projectId }, "decision.resolved", {
        decisionId: d.id,
        optionId: req.optionId ?? null,
        text: req.text ?? null,
      });
      await releaseBlockers(ctx, d.projectId, { kind: "decision", id: d.id });
      return (await ctx.tx.projections.getDecision(d.id))!;
    });
    return result;
  }

  /** pactui_request_decision (non-blocking). */
  async requestDecision(
    caller: Caller,
    projectId: string,
    req: {
      question: string;
      kind: Decision["kind"];
      options?: { id?: string; label: string; description?: string }[];
      taskId?: string | null;
      /** F-09 AC-5: the decision expires after this many seconds (default: never). */
      timeoutSeconds?: number | null;
      /** Server-set details shown with the decision (e.g. a module waiting to be published). */
      context?: Record<string, unknown>;
    },
  ): Promise<Decision> {
    const decisionId = newId("decision");
    if (req.timeoutSeconds != null && (!Number.isFinite(req.timeoutSeconds) || req.timeoutSeconds <= 0)) {
      throw new AppError("validation_failed", "timeoutSeconds must be positive", { field: "timeoutSeconds" });
    }
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { project } = await requireProjectFor(ctx.tx.projections, caller, projectId, "write_task");
      if (project.status === "archived") throw new AppError("project_archived", "project is archived");
      if (req.taskId) {
        const t = await ctx.tx.projections.getTask(req.taskId);
        if (!t || t.projectId !== project.id) throw notFound("task");
      }
      // An approval without explicit options gets approve / send back.
      const given = req.options?.length ? req.options : req.kind === "approval" ? [{ id: "approve", label: STRINGS.approve }, { id: "reject", label: STRINGS.sendBack }] : [];
      const options: DecisionOption[] = given.map((o, i) => ({
        id: o.id ?? `opt${i + 1}`,
        label: o.label,
        ...(o.description ? { description: o.description } : {}),
      }));
      if (req.kind === "choice" && options.length === 0) {
        throw new AppError("validation_failed", `${req.kind} decisions need options`, { field: "options" });
      }
      const runId = "kind" in caller && caller.kind === "run" ? (caller.runId as Decision["runId"]) : null;
      let taskId = (req.taskId ?? null) as Decision["taskId"];
      if (!taskId && runId) taskId = (await ctx.tx.projections.getRun(runId))?.taskId ?? null;
      await ctx.emit({ kind: "project", id: project.id }, "decision.requested", {
        decisionId,
        runId,
        taskId,
        kind: req.kind,
        question: req.question,
        context: req.context ?? {},
        options,
        expiresAt: req.timeoutSeconds ? new Date(Date.parse(ctx.now) + req.timeoutSeconds * 1000).toISOString() : null,
      });
      return (await ctx.tx.projections.getDecision(decisionId))!;
    });
    return result;
  }

  /* ---------------- agent sources (F-18) ---------------- */

  async createAgentSource(user: User, workspaceId: string, input: z.input<typeof CreateAgentSourceRequest>): Promise<AgentSource> {
    const req = CreateAgentSourceRequest.parse(input);
    const sourceId = newId("agentSource");
    const { result } = await this.core.execute(actorOf(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_agents");
      await ctx.emit({ kind: "workspace", id: workspace.id }, "agent_source.created", { sourceId, ...req } as never);
      // The default executor gets the first agent source when it has none yet (W11-A).
      const def = workspace.core.defaultWorkerId ? await ctx.tx.projections.getWorker(workspace.core.defaultWorkerId) : null;
      if (def && def.status !== "retired" && !def.binding.agentSourceId) {
        await ctx.emit({ kind: "workspace", id: workspace.id }, "worker.rebound", { workerId: def.id, binding: { ...def.binding, agentSourceId: sourceId } });
      }
      return (await ctx.tx.projections.getAgentSource(sourceId))!;
    });
    return maskSource(result);
  }

  async deleteAgentSource(user: User, sourceId: string): Promise<void> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const src = await ctx.tx.projections.getAgentSource(sourceId);
      if (!src) throw notFound("agent source");
      try {
        await requireWorkspace(ctx.tx.projections, user, src.workspaceId, "manage_agents");
      } catch (err) {
        if (err instanceof AppError && err.code === "not_found") throw notFound("agent source");
        throw err;
      }
      // spec/09 §7.12: a source the core capabilities or a worker still uses cannot be removed.
      const ws = await ctx.tx.projections.getWorkspace(src.workspaceId);
      const workers = (await ctx.tx.projections.listWorkers(src.workspaceId)).filter((w) => w.status !== "retired" && w.binding.agentSourceId === src.id);
      if (ws?.core.agentSourceIds.includes(src.id) || workers.length) {
        throw new AppError("in_use", "agent source is used by the core capabilities or a worker", {
          core: !!ws?.core.agentSourceIds.includes(src.id),
          workers: workers.map((w) => w.id),
        });
      }
      await ctx.emit({ kind: "workspace", id: src.workspaceId }, "agent_source.removed", { sourceId: src.id });
    });
  }

  async listAgentSources(user: User, workspaceId: string): Promise<{ items: AgentSourceWithStatus[] }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    const [sources, envs] = await Promise.all([this.store.listAgentSources(workspaceId), this.store.listEnvironments(workspaceId)]);
    return { items: sources.map((s) => ({ source: maskSource(s), availability: this.availability(s, envs) })) };
  }

  /** Availability per environment: runner online + command detected (F-18 AC-2). */
  availability(src: AgentSource, envs: ExecutionEnvironment[]): AgentSourceAvailability[] {
    if (src.kind === "ollama") return [this.ollamaAvailability(src, envs)];
    if (envs.length === 0) return [{ sourceId: src.id, environmentId: null, status: "unavailable", reason: "no_environment" }];
    return envs.map((env) => {
      if (!this.hub.isOnline(env.runnerId)) return { sourceId: src.id, environmentId: env.id, status: "unavailable", reason: "runner_offline" };
      const found = env.capabilities.agentCommands[src.config.command];
      if (found === true) return { sourceId: src.id, environmentId: env.id, status: "available", reason: null };
      if (found === false) return { sourceId: src.id, environmentId: env.id, status: "unavailable", reason: "command_not_found" };
      return { sourceId: src.id, environmentId: env.id, status: "unknown", reason: "not_checked" };
    });
  }

  /** Results of probing Ollama servers named by a source's baseUrl (server-side), keyed by base URL. */
  private readonly ollamaProbes = new Map<string, { online: boolean; models: string[] }>();

  /**
   * F-18 AC-2 for Ollama sources: the model must exist on the Ollama server. A source with `baseUrl`
   * is probed from the server; one bound to an environment uses the runner's last env.check probe.
   */
  private ollamaAvailability(src: Extract<AgentSource, { kind: "ollama" }>, envs: ExecutionEnvironment[]): AgentSourceAvailability {
    const environmentId = src.config.environmentId ?? null;
    let probe: { online: boolean; models: string[] } | null | undefined;
    if (src.config.baseUrl) {
      probe = this.ollamaProbes.get(src.config.baseUrl);
    } else {
      const env = envs.find((e) => e.id === environmentId) ?? (environmentId ? undefined : envs[0]);
      if (!env) return { sourceId: src.id, environmentId, status: "unavailable", reason: "no_environment" };
      if (!this.hub.isOnline(env.runnerId)) return { sourceId: src.id, environmentId: env.id, status: "unavailable", reason: "runner_offline" };
      probe = env.capabilities.ollama;
    }
    if (!probe) return { sourceId: src.id, environmentId, status: "unknown", reason: "not_checked" };
    if (!probe.online) return { sourceId: src.id, environmentId, status: "unavailable", reason: "ollama_offline" };
    const want = src.config.model;
    const found = probe.models.some((m) => m === want || m === `${want}:latest` || m.split(":")[0] === want);
    return found ? { sourceId: src.id, environmentId, status: "available", reason: null } : { sourceId: src.id, environmentId, status: "unavailable", reason: "model_not_found" };
  }

  async checkAgentSource(user: User, sourceId: string): Promise<AgentSourceWithStatus> {
    const src = await this.store.getAgentSource(sourceId);
    if (!src) throw notFound("agent source");
    try {
      await requireWorkspace(this.store, user, src.workspaceId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("agent source");
      throw err;
    }
    const envs = await this.store.listEnvironments(src.workspaceId);
    if (src.kind === "acp") {
      for (const env of envs) {
        if (this.hub.isOnline(env.runnerId)) await this.runEnvCheck(env, [src.config.command]).catch(() => undefined);
      }
    } else if (src.config.baseUrl) {
      this.ollamaProbes.set(src.config.baseUrl, await probeOllama(src.config.baseUrl));
    } else {
      for (const env of envs) {
        if ((!src.config.environmentId || env.id === src.config.environmentId) && this.hub.isOnline(env.runnerId)) {
          await this.runEnvCheck(env, [], true).catch(() => undefined);
        }
      }
    }
    return { source: maskSource(src), availability: this.availability(src, await this.store.listEnvironments(src.workspaceId)) };
  }

  /* ---------------- runners (F-22) ---------------- */

  async createPairingCode(user: User, workspaceId: string, kind: "host" | "remote"): Promise<{ code: string; expiresAt: string }> {
    const { workspace } = await requireWorkspace(this.store, user, workspaceId, "manage_agents");
    let raw = "";
    for (let i = 0; i < 8; i++) raw += PAIRING_ALPHABET[randomInt(PAIRING_ALPHABET.length)];
    const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    const expiresAt = new Date(Date.now() + PAIRING_CODE_TTL_MS).toISOString();
    await this.core.storage.transaction((tx) =>
      tx.auth.insertPairingCode({ codeHash: hashCode(code), workspaceId: workspace.id, kind, createdBy: user.id, expiresAt, usedAt: null }),
    );
    return { code, expiresAt };
  }

  /** POST /runners/pair: the code is the credential (single use, 10 min). Returns the runner token once. */
  async pairRunner(input: z.input<typeof PairRunnerRequest>): Promise<{ runnerId: Runner["id"]; workspaceId: Runner["workspaceId"]; token: string }> {
    const req = PairRunnerRequest.parse(input);
    const runnerId = newId("runner");
    const token = `pact_r_${randomBytes(32).toString("base64url")}`;
    const now = new Date().toISOString();
    // The pairing code (created by a workspace owner/maintainer) is the credential; the event's actor is the runner itself.
    const { result } = await this.core.execute({ kind: "system", id: runnerId }, async (ctx) => {
      const rec = await ctx.tx.auth.consumePairingCode(hashCode(req.code), now);
      if (!rec) throw new AppError("unauthenticated", "pairing code is invalid, expired or already used");
      const workspaceId = rec.workspaceId as Runner["workspaceId"];
      await ctx.emit({ kind: "workspace", id: workspaceId }, "runner.paired", { runnerId, kind: rec.kind, name: req.name, ephemeral: req.ephemeral });
      await ctx.tx.auth.insertRunnerCredential({ runnerId, tokenHash: hashToken(token), workspaceId, createdAt: now, revokedAt: null });
      return { runnerId, workspaceId, teamId: workspaceId, token };
    });
    return result;
  }

  async listRunners(user: User, workspaceId: string): Promise<{ items: Runner[] }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    const runners = await this.store.listRunners(workspaceId);
    // Liveness is the hub's (heartbeat-based); the projection follows via runner.* events.
    return { items: runners.map((r) => (r.status === "online" && !this.hub.isOnline(r.id) ? { ...r, status: "offline" } : r)) };
  }

  async revokeRunner(user: User, runnerId: string): Promise<Runner> {
    const { result } = await this.core.execute(actorOf(user), async (ctx) => {
      const r = await ctx.tx.projections.getRunner(runnerId);
      if (!r) throw notFound("runner");
      try {
        await requireWorkspace(ctx.tx.projections, user, r.workspaceId, "manage_agents");
      } catch (err) {
        if (err instanceof AppError && err.code === "not_found") throw notFound("runner");
        throw err;
      }
      if (r.status !== "revoked") {
        await ctx.tx.auth.revokeRunnerCredential(r.id, ctx.now);
        await ctx.emit({ kind: "workspace", id: r.workspaceId }, "runner.revoked", { runnerId: r.id });
      }
      return (await ctx.tx.projections.getRunner(r.id))!;
    });
    this.hub.disconnect(runnerId, 4401, "runner token revoked");
    return result;
  }

  /* ---------------- environments ---------------- */

  private withLiveStatus(env: ExecutionEnvironment): ExecutionEnvironment {
    return this.hub.isOnline(env.runnerId) ? env : { ...env, status: "unavailable" };
  }

  async listEnvironments(user: User, workspaceId: string): Promise<{ items: ExecutionEnvironment[] }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return { items: (await this.store.listEnvironments(workspaceId)).map((e) => this.withLiveStatus(e)) };
  }

  async getEnvironment(user: User, environmentId: string): Promise<ExecutionEnvironment> {
    const env = await this.store.getEnvironment(environmentId);
    if (!env) throw notFound("environment");
    try {
      await requireWorkspace(this.store, user, env.workspaceId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("environment");
      throw err;
    }
    return this.withLiveStatus(env);
  }

  async checkEnvironment(user: User, environmentId: string): Promise<ExecutionEnvironment> {
    const env = await this.getEnvironment(user, environmentId);
    if (!this.hub.isOnline(env.runnerId)) throw new AppError("runner_offline", "the runner for this environment is offline");
    const sources = await this.store.listAgentSources(env.workspaceId);
    const commands = sources.flatMap((s) => (s.kind === "acp" ? [s.config.command] : []));
    const ollama = sources.some((s) => s.kind === "ollama" && !s.config.baseUrl && (!s.config.environmentId || s.config.environmentId === env.id));
    await this.runEnvCheck(env, commands, ollama);
    return this.withLiveStatus((await this.store.getEnvironment(env.id))!);
  }

  private async runEnvCheck(env: ExecutionEnvironment, commands: string[], ollama = false) {
    const r = await this.hub.request(env.runnerId, "env.check", { envKey: env.envKey, commands, ...(ollama ? { ollama: {} } : {}) });
    await this.core.execute({ kind: "system", id: env.runnerId }, (ctx) =>
      ctx.emit({ kind: "workspace", id: env.workspaceId }, "environment.checked", {
        environmentId: env.id,
        status: r.status,
        capabilities: {
          ...env.capabilities,
          agentCommands: { ...env.capabilities.agentCommands, ...r.agentCommands },
          os: r.os,
          arch: r.arch,
          ...(r.ollama ? { ollama: r.ollama } : {}),
        },
        reason: r.reason ?? null,
      }),
    );
  }

  /* ---------------- project workdir (F-05, W4-A) ---------------- */

  async bindWorkdir(user: User, projectId: string, input: unknown): Promise<Project> {
    const ws = Workdir.parse(input);
    const { result } = await this.core.execute(actorOf(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "manage_project");
      if (project.status === "archived") throw new AppError("project_archived", "project is archived");
      const checked = await validateWorkdir(ctx.tx.projections, project.workspaceId, ws);
      await ctx.emit({ kind: "project", id: project.id }, "project.workdir_bound", { workdir: checked });
      return (await ctx.tx.projections.getProject(project.id))!;
    });
    return result;
  }
}
