import type { FastifyBaseLogger } from "fastify";
import type { WebSocket } from "ws";
import {
  RUNNER_HEARTBEAT_MS,
  RUNNER_OFFLINE_AFTER_MS,
  RUNNER_PROTOCOL_VERSION,
  RunnerHello,
  newId,
  type Actor,
  type RunnerRequest,
  type RunnerRequestType,
  type RunnerResultData,
} from "@pactui/protocol";
import type { Core } from "../core/core.js";
import { AppError } from "../errors.js";

export interface ProcessHandlers {
  onLine(stream: "stdout" | "stderr", data: string): void;
  onExit(code: number | null, signal: string | null): void;
}

export interface RunnerHubOptions {
  heartbeatMs?: number;
  offlineAfterMs?: number;
  requestTimeoutMs?: number;
}

/** Error returned by a runner for a request (`ok: false`). */
export class RunnerRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "RunnerRequestError";
  }
}

interface Pending {
  type: string;
  resolve: (data: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

class RunnerConn {
  lastSeen = Date.now();
  ready = false;
  readonly pending = new Map<string, Pending>();
  readonly processes = new Map<string, ProcessHandlers>();
  constructor(
    readonly runnerId: `rnr_${string}`,
    readonly workspaceId: `team_${string}`,
    readonly socket: WebSocket,
  ) {}
  send(msg: unknown) {
    if (this.socket.readyState === this.socket.OPEN) this.socket.send(JSON.stringify(msg));
  }
}

const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

/**
 * Server end of the Runner Protocol (spec/04 §4) at /ws/runner: one socket per paired runner,
 * request/response correlation with timeouts, agent stdio fan-out, heartbeat-based liveness
 * (offline after 45 s, F-22 AC-2), and the runner.* / environment.* events.
 */
export class RunnerHub {
  private readonly conns = new Map<string, RunnerConn>();
  private readonly offlineListeners = new Set<(runnerId: string) => void>();
  private readonly onlineListeners = new Set<(runnerId: string) => void>();
  private readonly timer: NodeJS.Timeout;
  private readonly heartbeatMs: number;
  private readonly offlineAfterMs: number;
  private readonly requestTimeoutMs: number;
  private closed = false;

  constructor(
    private readonly core: Core,
    private readonly log: FastifyBaseLogger,
    opts: RunnerHubOptions = {},
  ) {
    this.heartbeatMs = opts.heartbeatMs ?? RUNNER_HEARTBEAT_MS;
    this.offlineAfterMs = opts.offlineAfterMs ?? RUNNER_OFFLINE_AFTER_MS;
    this.requestTimeoutMs = opts.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.timer = setInterval(() => this.sweep(), Math.min(this.heartbeatMs, this.offlineAfterMs / 3));
    this.timer.unref();
  }

  isOnline(runnerId: string): boolean {
    return this.conns.get(runnerId)?.ready === true;
  }

  onRunnerOffline(fn: (runnerId: string) => void): () => void {
    this.offlineListeners.add(fn);
    return () => this.offlineListeners.delete(fn);
  }

  onRunnerOnline(fn: (runnerId: string) => void): () => void {
    this.onlineListeners.add(fn);
    return () => this.onlineListeners.delete(fn);
  }

  attach(socket: WebSocket, runnerId: string, workspaceId: string) {
    const prev = this.conns.get(runnerId);
    if (prev) {
      // A newer connection for the same runner wins.
      this.conns.delete(runnerId);
      this.dropConnection(prev, "replaced");
      prev.socket.close(4000, "replaced by a newer connection");
    }
    const conn = new RunnerConn(runnerId as `rnr_${string}`, workspaceId as `team_${string}`, socket);
    this.conns.set(runnerId, conn);
    socket.on("message", (raw) => {
      conn.lastSeen = Date.now();
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }
      this.handle(conn, msg).catch((err) => this.log.error({ err, runnerId }, "runner message handling failed"));
    });
    socket.on("pong", () => (conn.lastSeen = Date.now()));
    socket.on("close", () => {
      if (this.conns.get(runnerId) === conn) {
        this.conns.delete(runnerId);
        this.dropConnection(conn, "socket closed");
      }
    });
    socket.on("error", () => {});
  }

  /** Close a runner's socket (revocation closes immediately, F-22 AC-6). */
  disconnect(runnerId: string, code = 4001, reason = "disconnected") {
    const conn = this.conns.get(runnerId);
    if (!conn) return;
    this.conns.delete(runnerId);
    this.dropConnection(conn, reason);
    conn.socket.close(code, reason);
  }

  /** Send a request and await its `<type>.result`. Rejects with runner_offline / RunnerRequestError / timeout. */
  request<T extends RunnerRequestType>(
    runnerId: string,
    type: T,
    payload: Omit<Extract<RunnerRequest, { type: T }>, "type" | "id">,
    timeoutMs = this.requestTimeoutMs,
  ): Promise<RunnerResultData[T]> {
    const conn = this.conns.get(runnerId);
    if (!conn || !conn.ready) return Promise.reject(new AppError("runner_offline", "runner is offline"));
    const id = newId("request");
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        conn.pending.delete(id);
        reject(new RunnerRequestError("timeout", `runner did not answer ${type} within ${timeoutMs} ms`));
      }, timeoutMs);
      timer.unref();
      conn.pending.set(id, { type, resolve: resolve as (d: unknown) => void, reject, timer });
      conn.send({ ...payload, type, id });
    });
  }

  registerProcess(runnerId: string, processId: string, handlers: ProcessHandlers): () => void {
    const conn = this.conns.get(runnerId);
    if (!conn) throw new AppError("runner_offline", "runner is offline");
    conn.processes.set(processId, handlers);
    return () => {
      if (conn.processes.get(processId) === handlers) conn.processes.delete(processId);
    };
  }

  sendStdin(runnerId: string, processId: string, line: string): boolean {
    const conn = this.conns.get(runnerId);
    if (!conn || !conn.ready) return false;
    conn.send({ type: "agent.io", processId, stream: "stdin", data: line });
    return true;
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    for (const conn of [...this.conns.values()]) {
      this.conns.delete(conn.runnerId);
      this.failPending(conn, new AppError("runner_offline", "server shutting down"));
      conn.socket.close(1001, "server shutting down");
    }
  }

  /* ---------------- internals ---------------- */

  private sweep() {
    const now = Date.now();
    for (const conn of [...this.conns.values()]) {
      if (now - conn.lastSeen > this.offlineAfterMs) {
        this.log.warn({ runnerId: conn.runnerId }, "runner heartbeat timed out");
        this.conns.delete(conn.runnerId);
        this.dropConnection(conn, "heartbeat timeout");
        conn.socket.terminate();
        continue;
      }
      conn.send({ type: "heartbeat", at: new Date(now).toISOString() });
    }
  }

  private failPending(conn: RunnerConn, err: Error) {
    for (const p of conn.pending.values()) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    conn.pending.clear();
  }

  private dropConnection(conn: RunnerConn, reason: string) {
    this.failPending(conn, new AppError("runner_offline", `runner disconnected (${reason})`));
    const procs = [...conn.processes.values()];
    conn.processes.clear();
    const wasReady = conn.ready;
    conn.ready = false;
    if (!wasReady) return;
    for (const fn of [...this.offlineListeners]) {
      try {
        fn(conn.runnerId);
      } catch (err) {
        this.log.error({ err }, "runner offline listener failed");
      }
    }
    for (const p of procs) p.onExit(null, "runner_offline");
    if (this.closed) return;
    void this.emit(conn, (ctx) =>
      ctx.emit({ kind: "workspace", id: conn.workspaceId }, "runner.disconnected", { runnerId: conn.runnerId, reason }),
    );
  }

  private emit(conn: RunnerConn, fn: Parameters<Core["execute"]>[1]) {
    const actor: Actor = { kind: "system", id: conn.runnerId };
    return this.core.execute(actor, fn).catch((err) => this.log.error({ err, runnerId: conn.runnerId }, "runner event failed"));
  }

  private async handle(conn: RunnerConn, msg: Record<string, unknown>) {
    const type = typeof msg.type === "string" ? msg.type : "";
    if (type === "hello") return this.onHello(conn, msg);
    if (type === "heartbeat") return;
    if (type.endsWith(".result") && typeof msg.id === "string") {
      const p = conn.pending.get(msg.id);
      if (!p) return;
      conn.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.ok) p.resolve(msg.data ?? {});
      else {
        const e = (msg.error ?? {}) as { code?: string; message?: string };
        p.reject(new RunnerRequestError(e.code ?? "internal", e.message ?? `${p.type} failed`));
      }
      return;
    }
    if (type === "agent.io" && typeof msg.processId === "string") {
      const h = conn.processes.get(msg.processId);
      const stream = msg.stream === "stderr" ? "stderr" : "stdout";
      if (h && typeof msg.data === "string") h.onLine(stream, msg.data);
      return;
    }
    if (type === "agent.exit" && typeof msg.processId === "string") {
      const h = conn.processes.get(msg.processId);
      conn.processes.delete(msg.processId);
      h?.onExit(typeof msg.code === "number" ? msg.code : null, typeof msg.signal === "string" ? msg.signal : null);
      return;
    }
  }

  private async onHello(conn: RunnerConn, raw: Record<string, unknown>) {
    const parsed = RunnerHello.safeParse(raw);
    if (!parsed.success) {
      conn.socket.close(4400, "invalid hello");
      return;
    }
    const hello = parsed.data;
    if (hello.runnerId !== conn.runnerId) {
      conn.socket.close(4403, "runnerId does not match the token");
      return;
    }
    if (hello.protocolVersion !== RUNNER_PROTOCOL_VERSION) {
      conn.socket.close(4426, `runner protocol v${hello.protocolVersion} not supported (server speaks v${RUNNER_PROTOCOL_VERSION})`);
      return;
    }
    const teamScope = { kind: "workspace", id: conn.workspaceId } as const;
    await this.emit(conn, async (ctx) => {
      await ctx.emit(teamScope, "runner.connected", {
        runnerId: conn.runnerId,
        version: hello.version,
        os: hello.os,
        arch: hello.arch,
      });
      for (const rep of hello.environments) {
        let env = await ctx.tx.projections.findEnvironment(conn.runnerId, rep.envKey);
        if (!env) {
          const environmentId = newId("environment");
          await ctx.emit(teamScope, "environment.created", {
            environmentId,
            runnerId: conn.runnerId,
            kind: rep.kind,
            envKey: rep.envKey,
            name: rep.name,
            allowedRoots: rep.allowedRoots,
            config: {},
          });
          env = await ctx.tx.projections.getEnvironment(environmentId);
        }
        await ctx.emit(teamScope, "environment.checked", {
          environmentId: env!.id,
          status: "available",
          allowedRoots: rep.allowedRoots,
          capabilities: {
            agentCommands: rep.capabilities.agentCommands,
            ...(rep.capabilities.os ? { os: rep.capabilities.os } : { os: hello.os }),
            ...(rep.capabilities.arch ? { arch: rep.capabilities.arch } : { arch: hello.arch }),
          },
          reason: null,
        });
      }
    });
    if (this.conns.get(conn.runnerId) !== conn) return;
    conn.ready = true;
    conn.send({ type: "hello.result", id: "hello", ok: true, data: { serverTime: new Date().toISOString() } });
    for (const fn of [...this.onlineListeners]) fn(conn.runnerId);
  }
}
