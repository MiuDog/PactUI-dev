import {
  PROTOCOL_VERSION,
  RequestError,
  client,
  type AnyMessage,
  type ClientConnection,
  type ContentBlock as AcpContentBlock,
  type CreateTerminalRequest,
  type ReadTextFileRequest,
  type RequestPermissionRequest,
  type RequestPermissionResponse,
  type SessionNotification,
  type ToolCallContent,
  type ToolKind,
  type WriteTextFileRequest,
} from "@agentclientprotocol/sdk";
import {
  newId,
  type Actor,
  type AgentSource,
  type ContentBlock,
  type Diff,
  type ExecutionEnvironment,
  type EventPayload,
  type EventType,
  type PlanEntry,
  type Project,
  type Run,
  type Task,
  type Usage,
} from "@pactui/protocol";
import type { CommandContext } from "../core/core.js";
import { AppError } from "../errors.js";
import { RunnerRequestError } from "../runners/hub.js";
import { isWithin, isWithinAny, normalizeAbsolute, resolveAgainst } from "../util/paths.js";
import type { HarnessEngine } from "./engine.js";
import { STRINGS } from "./strings.js";
import type { Harness, HarnessContext, PermissionVerdict, TurnEndAction } from "./types.js";

type PactToolKind = "read" | "edit" | "delete" | "move" | "search" | "execute" | "think" | "fetch" | "other";
const TOOL_KINDS = new Set<string>(["read", "edit", "delete", "move", "search", "execute", "think", "fetch", "other"]);
/** ACP kinds PactUI does not model (e.g. switch_mode) become "other". */
const toolKind = (k: ToolKind | string | null | undefined): PactToolKind => (k && TOOL_KINDS.has(k) ? (k as PactToolKind) : "other");

const HOOK_TIMEOUT_MS = 10_000;
const TERMINAL_WAIT_TIMEOUT_MS = 6 * 60 * 60_000;
const STDERR_TAIL_LINES = 20;

interface TrackedToolCall {
  title: string;
  kind: string;
  status: string;
  name: string | null;
}

/** Diff list of an ACP tool call content array. */
function diffsOf(content: ToolCallContent[] | null | undefined): Diff[] {
  return (content ?? []).filter((c) => c.type === "diff").map((d) => {
    const diff = d as Extract<ToolCallContent, { type: "diff" }>;
    return { path: diff.path, oldText: diff.oldText ?? null, newText: diff.newText };
  });
}

/** Non-diff tool content (text output, terminals) kept as raw output when the agent sent no rawOutput. */
function otherContent(content: ToolCallContent[] | null | undefined): unknown[] {
  return (content ?? []).filter((c) => c.type !== "diff");
}

function toPactBlock(b: AcpContentBlock): ContentBlock | null {
  switch (b.type) {
    case "text":
      return { type: "text", text: b.text };
    case "image":
      return { type: "image", mimeType: b.mimeType, data: b.data };
    case "resource_link":
      return { type: "resource_link", uri: b.uri, name: b.name };
    case "resource": {
      const r = b.resource as { uri: string; text?: string; mimeType?: string | null };
      return { type: "resource", resource: { uri: r.uri, ...(r.text !== undefined ? { text: r.text } : {}), ...(r.mimeType ? { mimeType: r.mimeType } : {}) } };
    }
    default:
      return null;
  }
}

function toAcpBlocks(blocks: ContentBlock[]): AcpContentBlock[] {
  return blocks.map((b) => {
    switch (b.type) {
      case "text":
        return { type: "text", text: b.text };
      case "image":
        return { type: "image", mimeType: b.mimeType, data: b.data };
      case "resource_link":
        return { type: "resource_link", uri: b.uri, name: b.name ?? b.uri };
      case "resource":
        return {
          type: "resource",
          resource: b.resource.text !== undefined ? { uri: b.resource.uri, text: b.resource.text, mimeType: b.resource.mimeType ?? null } : { uri: b.resource.uri, blob: "", mimeType: b.resource.mimeType ?? null },
        } as AcpContentBlock;
    }
  });
}

/** Resolve `secret:<NAME>` env references from the server environment (`PACTUI_SECRET_<NAME>`). */
function resolveEnv(env: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) {
    if (v.startsWith("secret:")) {
      const name = v.slice("secret:".length).replace(/[^A-Za-z0-9_]/g, "_").toUpperCase();
      const val = process.env[`PACTUI_SECRET_${name}`];
      if (val !== undefined) out[k] = val;
    } else {
      out[k] = v;
    }
  }
  return out;
}

function withTimeout<T>(p: Promise<T> | T, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new AppError("internal", `harness hook ${what} timed out after ${ms} ms`)), ms);
    Promise.resolve(p).then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e instanceof Error ? new Error(`harness hook ${what} failed: ${e.message}`) : e)),
    );
  });
}

/**
 * One started run: the ACP client side (spec/04 §2) talking to an agent process on a Runner,
 * translating session/update into events and agent requests into Runner Protocol calls.
 */
export class RunExecution {
  readonly runId: Run["id"];
  readonly projectId: Run["projectId"];
  runnerId: string | null = null;
  sessionId: `ses_${string}` | null = null;

  private envKey = "";
  private processId = newId("request").replace("req_", "proc_");
  private conn: ClientConnection | null = null;
  private acpSessionId: string | null = null;
  private incoming: ReadableStreamDefaultController<AnyMessage> | null = null;
  private unregisterProcess: (() => void) | null = null;
  private workspaceRoot = "";
  private project!: Project;

  private busy = true; // starting counts as busy
  private turns = 0;
  private cancelled = false;
  private finished = false;
  private readonly startedAt = Date.now();
  private usage: Usage = { inputTokens: 0, outputTokens: 0, durationMs: 0 };

  private buffers = { message: "", thought: "", blocks: [] as ContentBlock[] };
  private lastMessageText = "";
  private readonly toolCalls = new Map<string, TrackedToolCall>();
  private readonly toolOrder: string[] = [];
  private syntheticWrites = 0;
  private terminals = 0;
  private readonly waiters = new Map<string, (optionId: string | null) => void>();
  private updateChain: Promise<void> = Promise.resolve();
  private readonly stderrTail: string[] = [];
  private killTimer: NodeJS.Timeout | null = null;
  private readonly hctx: HarnessContext;

  constructor(
    private readonly engine: HarnessEngine,
    private run: Run,
    private readonly harness: Harness,
  ) {
    this.runId = run.id;
    this.projectId = run.projectId;
    const store = () => engine.store;
    const self = this;
    this.hctx = {
      get run() {
        return self.run;
      },
      get project() {
        return self.project;
      },
      task: async () => (self.run.taskId ? store().getTask(self.run.taskId) : null),
      tasks: {
        get: async (taskId: string) => {
          const t = await store().getTask(taskId);
          return t && t.projectId === self.projectId ? t : null;
        },
        transition: (taskId: string, to: Task["status"], reason?: string) =>
          engine.services.transitionTask(engine.harnessPrincipal(self.run), taskId, { to, ...(reason ? { reason } : {}) }),
      },
      log: (level, msg) => engine.log[level]({ runId: self.runId }, msg),
    };
  }

  isBusy() {
    return !this.finished && this.busy;
  }

  canTakeMessage() {
    return !this.finished && !this.busy && !this.cancelled && this.conn !== null;
  }

  private get harnessActor(): Actor {
    return this.engine.harnessActor(this.run);
  }

  private get agentActor(): Actor {
    return { kind: "agent", id: this.run.agentSourceId ?? "agent", runId: this.runId };
  }

  private emit<T>(actor: Actor, fn: (ctx: CommandContext) => Promise<T>): Promise<T> {
    return this.engine.core.execute(actor, fn).then((r) => r.result);
  }

  private emitOne<T extends EventType>(actor: Actor, type: T, payload: EventPayload<T>) {
    return this.emit(actor, (ctx) => ctx.emit({ kind: "project", id: this.projectId }, type, payload, { correlationId: this.runId }));
  }

  /* ---------------- lifecycle ---------------- */

  async start(input: ContentBlock[]): Promise<void> {
    try {
      const store = this.engine.store;
      this.project = (await store.getProject(this.projectId))!;
      await this.emitOne(this.harnessActor, "run.started", { runId: this.runId });
      this.run = (await store.getRun(this.runId))!;

      // A task run moves its task into progress.
      const task = this.run.taskId ? await store.getTask(this.run.taskId) : null;
      if (task && task.status === "todo") await this.hctx.tasks.transition(task.id, "in_progress").catch(() => undefined);

      if (this.harness.onRunStart) await withTimeout(this.harness.onRunStart(this.hctx), HOOK_TIMEOUT_MS, "onRunStart");
      if (this.cancelled) return;

      const source = this.run.agentSourceId ? await store.getAgentSource(this.run.agentSourceId) : null;
      if (!source) return void (await this.fail("agent_unavailable", "agent source was removed"));
      if (source.kind !== "acp") return void (await this.fail("agent_unavailable", "ollama sources need the loop runtime (F-17), not available yet"));
      const env = this.run.environmentId ? await store.getEnvironment(this.run.environmentId) : null;
      if (!env) return void (await this.fail("environment_unavailable", "execution environment not found"));
      this.runnerId = env.runnerId;
      this.envKey = env.envKey;
      if (!this.engine.hub.isOnline(env.runnerId)) return void (await this.fail("runner_offline", "the runner for this environment is offline"));

      const cwd = await this.prepareWorkspace(env);
      if (!cwd) return;
      this.workspaceRoot = cwd;
      if (this.cancelled) return;

      await this.spawn(source, env, cwd);
      if (this.cancelled) return;
      await this.firstTurn(input);
    } catch (err) {
      if (this.finished) return;
      this.engine.log.warn({ err, runId: this.runId }, "run failed");
      await this.fail(err instanceof AppError ? err.code : err instanceof RunnerRequestError ? err.code : "internal", (err as Error).message);
    }
  }

  private async prepareWorkspace(env: ExecutionEnvironment): Promise<string | null> {
    const ws = this.project.workdir;
    let root: string;
    let mode: "directory" | "worktree" = "directory";
    let branch: string | undefined;
    if (ws && ws.environmentId === env.id) {
      root = ws.rootPath;
      mode = ws.mode;
      branch = ws.branch;
    } else {
      const first = env.allowedRoots[0];
      if (!first) return void (await this.fail("environment_unavailable", "environment has no allowed roots")), null;
      root = first;
    }
    const norm = normalizeAbsolute(root);
    if (!norm || !isWithinAny(norm, env.allowedRoots)) {
      await this.fail("path_outside_roots", `workspace ${root} is outside the environment's allowed roots`);
      return null;
    }
    const prepared = await this.engine.hub.request(this.runnerId!, "workdir.prepare", {
      envKey: env.envKey,
      rootPath: norm,
      mode,
      ...(branch ? { branch } : {}),
      ...(ws?.isolation === "run" ? { runId: this.runId } : {}),
    });
    const p = normalizeAbsolute(prepared.path);
    if (!p || !isWithinAny(p, env.allowedRoots)) {
      await this.fail("path_outside_roots", `runner prepared ${prepared.path}, outside the allowed roots`);
      return null;
    }
    return p;
  }

  private async spawn(source: Extract<AgentSource, { kind: "acp" }>, env: ExecutionEnvironment, cwd: string) {
    const runnerId = this.runnerId!;
    const hub = this.engine.hub;
    const readable = new ReadableStream<AnyMessage>({ start: (c) => void (this.incoming = c) });
    const writable = new WritableStream<AnyMessage>({
      write: (msg) => {
        if (!hub.sendStdin(runnerId, this.processId, JSON.stringify(msg))) throw new Error("runner offline");
      },
    });
    this.unregisterProcess = hub.registerProcess(runnerId, this.processId, {
      onLine: (stream, data) => {
        if (stream === "stderr") {
          this.stderrTail.push(data);
          if (this.stderrTail.length > STDERR_TAIL_LINES) this.stderrTail.shift();
          return;
        }
        const line = data.trim();
        if (!line.startsWith("{")) return;
        try {
          this.incoming?.enqueue(JSON.parse(line) as AnyMessage);
        } catch {
          // not JSON-RPC; ignore
        }
      },
      onExit: (code, signal) => void this.onProcessExit(code, signal),
    });

    const token = await this.engine.issueRunToken(this.run);
    await hub.request(runnerId, "agent.spawn", {
      processId: this.processId,
      envKey: env.envKey,
      command: source.config.command,
      args: source.config.args,
      env: resolveEnv(source.config.env),
      cwd,
    });

    const app = client({ name: "pactui" })
      .onNotification("session/update", ({ params }) => {
        this.updateChain = this.updateChain
          .then(() => this.onUpdate(params))
          .catch((err) => this.engine.log.error({ err, runId: this.runId }, "session/update handling failed"));
      })
      .onRequest("session/request_permission", ({ params, signal }) => this.onPermission(params, signal))
      .onRequest("fs/read_text_file", ({ params }) => this.fsRead(params))
      .onRequest("fs/write_text_file", async ({ params }) => {
        await this.fsWrite(params);
        return {};
      })
      .onRequest("terminal/create", ({ params }) => this.terminalCreate(params))
      .onRequest("terminal/output", async ({ params }) => {
        const r = await hub.request(runnerId, "terminal.output", { terminalId: params.terminalId });
        return { output: r.output, truncated: r.truncated, exitStatus: r.exitStatus };
      })
      .onRequest("terminal/wait_for_exit", async ({ params }) => {
        const r = await hub.request(runnerId, "terminal.wait", { terminalId: params.terminalId }, TERMINAL_WAIT_TIMEOUT_MS);
        return { exitCode: r.exitCode, signal: r.signal };
      })
      .onRequest("terminal/kill", async ({ params }) => {
        await hub.request(runnerId, "terminal.kill", { terminalId: params.terminalId });
        return {};
      })
      .onRequest("terminal/release", async ({ params }) => {
        await hub.request(runnerId, "terminal.release", { terminalId: params.terminalId });
        return {};
      });
    this.conn = app.connect({ readable, writable });

    await this.conn.agent.request("initialize", {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: { fs: { readTextFile: true, writeTextFile: true }, terminal: true },
      clientInfo: { name: "pactui", version: this.engine.opts.version },
    });
    const mcpUrl = `${this.engine.opts.publicUrl().replace(/\/+$/, "")}/mcp`;
    const ses = await this.conn.agent.request("session/new", {
      cwd,
      mcpServers: [{ type: "http", name: "pactui", url: mcpUrl, headers: [{ name: "Authorization", value: `Bearer ${token}` }] }],
    });
    this.acpSessionId = ses.sessionId;
    this.sessionId = newId("session");
    await this.emitOne(this.harnessActor, "session.opened", {
      runId: this.runId,
      sessionId: this.sessionId,
      role: this.harness.ref ? "dev" : null,
      agentSourceId: source.id,
      externalSessionId: ses.sessionId,
    });
  }

  private async firstTurn(input: ContentBlock[]) {
    await this.turn(input, true);
  }

  /** A follow-up user message (POST /runs/{id}/messages). */
  async prompt(content: ContentBlock[]) {
    if (!this.canTakeMessage()) return;
    try {
      await this.turn(content, false);
    } catch (err) {
      if (!this.finished) await this.fail("internal", (err as Error).message);
    }
  }

  private async turn(input: ContentBlock[], first: boolean): Promise<void> {
    this.busy = true;
    this.turns++;
    const blocks = this.harness.buildPrompt
      ? await withTimeout(this.harness.buildPrompt(this.harness.ref ? "dev" : null, input, this.hctx, { first }), HOOK_TIMEOUT_MS, "buildPrompt")
      : input;
    this.lastMessageText = "";
    let stopReason: string;
    try {
      const res = await this.conn!.agent.request("session/prompt", { sessionId: this.acpSessionId!, prompt: toAcpBlocks(blocks) });
      stopReason = res.stopReason;
      this.recordUsage(res as unknown as Record<string, unknown>);
    } catch (err) {
      if (this.finished) return;
      if (this.cancelled) return void (await this.finish("cancelled", "cancelled"));
      throw err;
    }
    await this.updateChain;
    await this.flush();
    if (this.finished) return;
    if (this.cancelled || stopReason === "cancelled") return void (await this.finish("cancelled", "cancelled"));

    const action: TurnEndAction = this.harness.onTurnEnd
      ? await withTimeout(this.harness.onTurnEnd(this.sessionId!, { stopReason, lastMessage: this.lastMessageText }, this.hctx), HOOK_TIMEOUT_MS, "onTurnEnd")
      : { action: "complete" };
    if (this.finished) return;
    switch (action.action) {
      case "prompt":
        return this.turn(action.content, false);
      case "wait_input":
        // A dispatch is one job: its run ends when the agent's turn ends (spec/09 §7.6b).
        if (this.engine.isDispatchRun(this.runId)) return void (await this.finish("completed", stopReason));
        this.busy = false;
        this.engine.executionIdle(this);
        return;
      case "wait_decision":
        this.busy = false;
        this.engine.executionIdle(this);
        return;
      case "complete":
        return void (await this.finish("completed", stopReason));
    }
  }

  /** Tokens if the agent reports them (`usage` / `_meta.usage` on the prompt response). */
  private recordUsage(res: Record<string, unknown>) {
    const u = (res.usage ?? (res._meta as Record<string, unknown> | undefined)?.usage) as Record<string, unknown> | undefined;
    if (!u || typeof u !== "object") return;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
    this.usage.inputTokens += num(u.inputTokens ?? u.input_tokens);
    this.usage.outputTokens += num(u.outputTokens ?? u.output_tokens);
  }

  async cancel(): Promise<void> {
    if (this.finished || this.cancelled) return;
    this.cancelled = true;
    for (const [id, w] of this.waiters) (this.waiters.delete(id), w(null));
    if (!this.busy || !this.conn || !this.acpSessionId) {
      await this.finish("cancelled", "cancelled");
      return;
    }
    void this.conn.agent.notify("session/cancel", { sessionId: this.acpSessionId }).catch(() => undefined);
    this.killTimer = setTimeout(() => {
      if (this.finished) return;
      this.killAgent();
      void this.finish("cancelled", "cancelled");
    }, this.engine.opts.cancelGraceMs);
    this.killTimer.unref();
  }

  async fail(stopReason: string, error: string) {
    await this.finish("failed", stopReason, error);
  }

  private async onProcessExit(code: number | null, signal: string | null) {
    try {
      this.incoming?.close();
    } catch {
      // already closed
    }
    if (this.finished) return;
    if (signal === "runner_offline") return void (await this.fail("runner_offline", "runner went offline"));
    if (this.cancelled) return void (await this.finish("cancelled", "cancelled"));
    await this.fail("agent_exited", STRINGS.agentExited(code, this.stderrTail.slice(-3).join(" | ").slice(0, 500)));
  }

  private killAgent() {
    if (!this.runnerId || !this.engine.hub.isOnline(this.runnerId)) return;
    void this.engine.hub.request(this.runnerId, "agent.kill", { processId: this.processId }, 10_000).catch(() => undefined);
  }

  /** Ends the run once (completed / failed / cancelled), releasing the agent, token and slot. */
  private async finish(kind: "completed" | "failed" | "cancelled", stopReason: string, error?: string) {
    if (this.finished) return;
    this.finished = true;
    if (this.killTimer) clearTimeout(this.killTimer);
    for (const [id, w] of this.waiters) (this.waiters.delete(id), w(null));
    try {
      await this.flush();
    } catch {
      // best effort
    }
    this.usage.durationMs = Date.now() - this.startedAt;
    const usage = { ...this.usage };
    try {
      await this.emit(this.harnessActor, async (ctx) => {
        const scope = { kind: "project", id: this.projectId } as const;
        const current = await ctx.tx.projections.getRun(this.runId);
        if (!current || ["completed", "failed", "cancelled"].includes(current.status)) return;
        await this.engine.cancelOpenDecisions(ctx, current, kind === "completed" ? "run completed" : stopReason);
        if (this.sessionId) await ctx.emit(scope, "session.closed", { runId: this.runId, sessionId: this.sessionId });
        if (kind === "completed") await ctx.emit(scope, "run.completed", { runId: this.runId, stopReason, usage });
        else if (kind === "cancelled") await ctx.emit(scope, "run.cancelled", { runId: this.runId, usage });
        else await ctx.emit(scope, "run.failed", { runId: this.runId, stopReason, ...(error ? { error: error.slice(0, 2000) } : {}), usage });
      });
    } catch (err) {
      this.engine.log.error({ err, runId: this.runId }, "could not record run end");
    }
    try {
      if (this.harness.onRunEnd) {
        await withTimeout(this.harness.onRunEnd({ status: kind, stopReason, usage }, this.hctx), HOOK_TIMEOUT_MS, "onRunEnd");
      }
    } catch (err) {
      this.engine.log.warn({ err, runId: this.runId }, "onRunEnd failed");
    }
    await this.engine.core.storage.transaction((tx) => tx.auth.revokeRunTokens(this.runId, new Date().toISOString())).catch(() => undefined);
    this.killAgent();
    this.dispose();
    this.engine.executionEnded(this);
  }

  /** Drop connections without recording anything (server shutdown). */
  dispose() {
    if (this.killTimer) clearTimeout(this.killTimer);
    this.unregisterProcess?.();
    this.unregisterProcess = null;
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    this.busy = false;
  }

  /* ---------------- session/update ---------------- */

  private async onUpdate(n: SessionNotification) {
    if (this.finished || !this.sessionId) return;
    let u: SessionNotification["update"] | null = n.update;
    if (this.harness.onAgentUpdate) u = this.harness.onAgentUpdate(this.sessionId, u, this.hctx);
    if (!u) return;
    const sessionId = this.sessionId;
    switch (u.sessionUpdate) {
      case "agent_message_chunk":
      case "agent_thought_chunk": {
        const kind = u.sessionUpdate === "agent_message_chunk" ? "message" : "thought";
        if (u.content.type === "text") {
          if (kind === "message") this.buffers.message += u.content.text;
          else this.buffers.thought += u.content.text;
          this.engine.core.chunks.publish({ projectId: this.projectId, runId: this.runId, sessionId: this.sessionId, kind, text: u.content.text });
        } else if (kind === "message") {
          const b = toPactBlock(u.content);
          if (b) this.buffers.blocks.push(b);
        }
        return;
      }
      case "tool_call": {
        await this.flush();
        this.toolCalls.set(u.toolCallId, { title: u.title, kind: toolKind(u.kind), status: u.status ?? "pending", name: u.name ?? null });
        this.toolOrder.push(u.toolCallId);
        const other = otherContent(u.content);
        await this.emitOne(this.agentActor, "tool_call.started", {
          runId: this.runId,
          sessionId,
          toolCallId: u.toolCallId,
          title: u.title,
          kind: toolKind(u.kind),
          status: u.status ?? "pending",
          ...(u.rawInput !== undefined ? { rawInput: u.rawInput } : {}),
          locations: (u.locations ?? []).map((l) => ({ path: l.path, ...(typeof l.line === "number" ? { line: l.line } : {}) })),
          diffs: diffsOf(u.content),
        });
        if (u.rawOutput !== undefined || other.length) {
          await this.emitOne(this.agentActor, "tool_call.updated", {
            runId: this.runId,
            sessionId,
            toolCallId: u.toolCallId,
            rawOutput: u.rawOutput !== undefined ? u.rawOutput : { content: other },
          });
        }
        return;
      }
      case "tool_call_update": {
        await this.flush();
        const tracked = this.toolCalls.get(u.toolCallId);
        if (!tracked) {
          this.toolCalls.set(u.toolCallId, { title: u.title ?? u.toolCallId, kind: toolKind(u.kind), status: u.status ?? "pending", name: u.name ?? null });
          this.toolOrder.push(u.toolCallId);
        } else {
          if (u.title) tracked.title = u.title;
          if (u.kind) tracked.kind = toolKind(u.kind);
          if (u.status) tracked.status = u.status;
        }
        const diffs = diffsOf(u.content);
        const other = otherContent(u.content);
        const rawOutput = u.rawOutput !== undefined ? u.rawOutput : other.length ? { content: other } : undefined;
        const terminal = u.status === "completed" || u.status === "failed";
        const changes = {
          ...(u.title ? { title: u.title } : {}),
          ...(u.kind ? { kind: toolKind(u.kind) } : {}),
          ...(u.status && !terminal ? { status: u.status } : {}),
          ...(u.rawInput !== undefined ? { rawInput: u.rawInput } : {}),
          ...(rawOutput !== undefined && !terminal ? { rawOutput } : {}),
          ...(u.locations ? { locations: u.locations.map((l) => ({ path: l.path, ...(typeof l.line === "number" ? { line: l.line } : {}) })) } : {}),
          ...(diffs.length ? { diffs } : {}),
        };
        await this.emit(this.agentActor, async (ctx) => {
          const scope = { kind: "project", id: this.projectId } as const;
          if (Object.keys(changes).length || !tracked) {
            await ctx.emit(scope, "tool_call.updated", { runId: this.runId, sessionId, toolCallId: u.toolCallId, ...changes }, { correlationId: this.runId });
          }
          if (terminal) {
            await ctx.emit(
              scope,
              "tool_call.completed",
              { runId: this.runId, sessionId, toolCallId: u.toolCallId, status: u.status as "completed" | "failed", ...(rawOutput !== undefined ? { rawOutput } : {}) },
              { correlationId: this.runId },
            );
          }
        });
        return;
      }
      case "plan": {
        await this.flush();
        const entries: PlanEntry[] = u.entries.map((e) => ({ content: e.content, priority: e.priority, status: e.status }));
        await this.emitOne(this.agentActor, "plan.updated", { runId: this.runId, sessionId, entries });
        return;
      }
      default:
        return; // other update types (modes, commands, usage, …) are not recorded in M2
    }
  }

  /** Merge buffered chunks into message.posted (one per contiguous segment of the turn). */
  private async flush() {
    const { message, thought, blocks } = this.buffers;
    if (!message && !thought && blocks.length === 0) return;
    this.buffers = { message: "", thought: "", blocks: [] };
    if (message) this.lastMessageText = message;
    const sessionId = this.sessionId;
    await this.emit(this.agentActor, async (ctx) => {
      const scope = { kind: "project", id: this.projectId } as const;
      const base = { runId: this.runId, sessionId, channel: { kind: "session" as const, id: this.sessionId ?? this.runId }, role: "agent" as const };
      if (thought) {
        await ctx.emit(scope, "message.posted", { ...base, messageId: newId("message"), kind: "thought", content: [{ type: "text", text: thought }] }, { correlationId: this.runId });
      }
      if (message || blocks.length) {
        const content: ContentBlock[] = [...(message ? [{ type: "text" as const, text: message }] : []), ...blocks];
        await ctx.emit(scope, "message.posted", { ...base, messageId: newId("message"), kind: "message", content }, { correlationId: this.runId });
      }
    });
  }

  /* ---------------- permissions (F-09) ---------------- */

  decisionResolved(decisionId: string, optionId: string | null) {
    const w = this.waiters.get(decisionId);
    if (!w) return;
    this.waiters.delete(decisionId);
    w(optionId);
  }

  private async onPermission(params: RequestPermissionRequest, signal: AbortSignal): Promise<RequestPermissionResponse> {
    await this.updateChain;
    const cancelled: RequestPermissionResponse = { outcome: { outcome: "cancelled" } };
    if (this.cancelled || this.finished) return cancelled;
    const tc = params.toolCall;
    const tracked = this.toolCalls.get(tc.toolCallId);
    const kind = toolKind(tc.kind ?? (tracked?.kind as ToolKind | undefined));
    const name = tc.name ?? tracked?.name ?? tc.title ?? tracked?.title ?? tc.toolCallId;
    const toolKey = `${kind}:${name}`;
    const allowOnce = params.options.find((o) => o.kind === "allow_once") ?? params.options.find((o) => o.kind === "allow_always");
    const reject = params.options.find((o) => o.kind === "reject_once") ?? params.options.find((o) => o.kind === "reject_always");

    let verdict: PermissionVerdict = "ask_human";
    if (this.harness.onPermissionRequest) {
      verdict = await withTimeout(
        this.harness.onPermissionRequest(this.sessionId!, { toolKey, toolCall: tc, options: params.options }, this.hctx),
        HOOK_TIMEOUT_MS,
        "onPermissionRequest",
      );
    }
    if ((verdict === "allow_once" || verdict === "allow_always") && allowOnce) return { outcome: { outcome: "selected", optionId: allowOnce.optionId } };
    if (verdict === "reject" && reject) return { outcome: { outcome: "selected", optionId: reject.optionId } };
    if (allowOnce && (await this.engine.store.isToolAllowed(this.projectId, toolKey, this.run.workerId))) {
      return { outcome: { outcome: "selected", optionId: allowOnce.optionId } };
    }

    const decisionId = newId("decision");
    const title = tc.title ?? tracked?.title ?? name;
    const result = new Promise<string | null>((resolve) => {
      this.waiters.set(decisionId, resolve);
      signal.addEventListener("abort", () => this.decisionResolved(decisionId, null), { once: true });
    });
    await this.emit(this.agentActor, async (ctx) => {
      const scope = { kind: "project", id: this.projectId } as const;
      await ctx.emit(
        scope,
        "decision.requested",
        {
          decisionId,
          runId: this.runId,
          taskId: this.run.taskId,
          kind: "permission",
          question: title,
          context: {
            toolKey,
            toolCallId: tc.toolCallId,
            sessionId: this.sessionId,
            title,
            toolKind: kind,
            ...(tc.rawInput !== undefined ? { rawInput: tc.rawInput } : {}),
            ...(tc.locations ? { locations: tc.locations } : {}),
          },
          options: params.options.map((o) => ({ id: o.optionId, label: o.name, permissionKind: o.kind })),
          expiresAt: null,
        },
        { correlationId: this.runId },
      );
      const run = await ctx.tx.projections.getRun(this.runId);
      if (run?.status === "running") {
        await ctx.emit(scope, "run.status_changed", { runId: this.runId, from: "running", to: "waiting_decision" }, { correlationId: this.runId });
      }
    });

    const optionId = await result;
    const chosen = optionId ? params.options.find((o) => o.optionId === optionId) : undefined;
    if (!this.finished) {
      await this.emit(this.harnessActor, async (ctx) => {
        const scope = { kind: "project", id: this.projectId } as const;
        if (chosen?.kind === "allow_always") await ctx.emit(scope, "project.tool_allowed", { toolKey, workerId: this.run.workerId });
        const run = await ctx.tx.projections.getRun(this.runId);
        if (run?.status === "waiting_decision" && this.waiters.size === 0) {
          await ctx.emit(scope, "run.status_changed", { runId: this.runId, from: "waiting_decision", to: "running" }, { correlationId: this.runId });
        }
      }).catch((err) => this.engine.log.error({ err, runId: this.runId }, "could not record decision outcome"));
    }
    if (!chosen) return cancelled;
    return { outcome: { outcome: "selected", optionId: chosen.optionId } };
  }

  /* ---------------- fs / terminal (F-19 AC-3) ---------------- */

  private async checkPath(p: string, op: string): Promise<string> {
    const resolved = resolveAgainst(this.workspaceRoot, p);
    if (!isWithin(resolved, this.workspaceRoot)) {
      await this.emitOne(this.harnessActor, "message.posted", {
        messageId: newId("message"),
        runId: this.runId,
        sessionId: this.sessionId,
        channel: { kind: "session", id: this.sessionId ?? this.runId },
        role: "system",
        kind: "message",
        content: [{ type: "text", text: STRINGS.pathRefused(p, op) }],
      }).catch(() => undefined);
      throw RequestError.invalidParams({ path: p }, `path is outside the workspace (${this.workspaceRoot})`);
    }
    return resolved;
  }

  private runnerError(err: unknown): never {
    if (err instanceof RunnerRequestError) {
      if (err.code === "not_found") throw RequestError.resourceNotFound(err.message);
      throw RequestError.internalError({ code: err.code }, err.message);
    }
    throw err;
  }

  private async fsRead(params: ReadTextFileRequest) {
    const path = await this.checkPath(params.path, "讀取");
    try {
      const r = await this.engine.hub.request(this.runnerId!, "fs.read", {
        envKey: this.envKey,
        path,
        ...(typeof params.line === "number" ? { line: params.line } : {}),
        ...(typeof params.limit === "number" ? { limit: params.limit } : {}),
      });
      return { content: r.content };
    } catch (err) {
      return this.runnerError(err);
    }
  }

  private async fsWrite(params: WriteTextFileRequest) {
    await this.updateChain;
    const path = await this.checkPath(params.path, "寫入");
    let r;
    try {
      r = await this.engine.hub.request(this.runnerId!, "fs.write", { envKey: this.envKey, path, content: params.content });
    } catch (err) {
      return this.runnerError(err);
    }
    const diff: Diff = { path, oldText: r.oldText, newText: r.newText };
    const sessionId = this.sessionId!;
    const open = [...this.toolOrder].reverse().find((id) => {
      const t = this.toolCalls.get(id);
      return t && (t.status === "pending" || t.status === "in_progress");
    });
    if (open) {
      await this.emitOne(this.agentActor, "tool_call.updated", { runId: this.runId, sessionId, toolCallId: open, diffs: [diff] });
    } else {
      const toolCallId = `pactui-write-${++this.syntheticWrites}`;
      this.toolCalls.set(toolCallId, { title: STRINGS.writeTitle(path), kind: "edit", status: "completed", name: null });
      this.toolOrder.push(toolCallId);
      await this.emitOne(this.agentActor, "tool_call.started", {
        runId: this.runId,
        sessionId,
        toolCallId,
        title: STRINGS.writeTitle(path),
        kind: "edit",
        status: "completed",
        locations: [{ path }],
        diffs: [diff],
      });
    }
  }

  private async terminalCreate(params: CreateTerminalRequest) {
    const cwd = params.cwd ? await this.checkPath(params.cwd, "執行指令於") : this.workspaceRoot;
    const terminalId = `term_${this.runId.slice(4, 14)}_${++this.terminals}`;
    try {
      await this.engine.hub.request(this.runnerId!, "terminal.create", {
        envKey: this.envKey,
        terminalId,
        command: params.command,
        args: params.args ?? [],
        cwd,
        env: Object.fromEntries((params.env ?? []).map((e) => [e.name, e.value])),
        ...(typeof params.outputByteLimit === "number" ? { outputByteLimit: params.outputByteLimit } : {}),
      });
    } catch (err) {
      return this.runnerError(err);
    }
    return { terminalId };
  }
}
