import { execFile, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import WebSocket from "ws";
import {
  RUNNER_HEARTBEAT_MS,
  RUNNER_OFFLINE_AFTER_MS,
  RUNNER_PROTOCOL_VERSION,
  RUNNER_WS_PATH,
  type RunnerEnvironmentReport,
} from "@pactui/protocol";
import { PathGuard, RunnerError } from "./paths.js";
import { commandAvailable, killTree, resolveCommand, spawnProcess } from "./spawn.js";

const execFileP = promisify(execFile);

/** Agent commands reported in hello (F-22 AC-2). */
export const KNOWN_AGENT_COMMANDS = ["claude-agent-acp", "codex-acp", "pactui-mock-agent"];

const DEFAULT_TERMINAL_OUTPUT_LIMIT = 1024 * 1024;
const BACKOFF_MIN_MS = 1000;
const BACKOFF_MAX_MS = 30_000;

export type RunnerState = "connecting" | "online" | "offline" | "stopped";

export interface RunnerOptions {
  url: string;
  runnerId: string;
  token: string;
  allowedRoots: string[];
  version?: string;
  name?: string;
  log?: (level: "info" | "warn" | "error", msg: string) => void;
  heartbeatMs?: number;
  /** Server silence after which the connection is considered dead. */
  deadAfterMs?: number;
  backoffMinMs?: number;
  backoffMaxMs?: number;
  /** Commands probed for the capability report (defaults to KNOWN_AGENT_COMMANDS). */
  agentCommands?: string[];
}

export interface RunnerHandle {
  readonly state: RunnerState;
  /** Resolves when the server acknowledged hello (the runner is online). */
  whenOnline(): Promise<void>;
  onState(cb: (s: RunnerState) => void): () => void;
  /** Close the socket and kill every child process. */
  stop(): Promise<void>;
  /** Test hook: drop the connection without stopping (simulates a network failure). */
  dropConnection(): void;
}

interface Terminal {
  proc: ChildProcess;
  chunks: Buffer[];
  size: number;
  limit: number;
  truncated: boolean;
  exit: { exitCode: number | null; signal: string | null } | null;
  exited: Promise<{ exitCode: number | null; signal: string | null }>;
}

const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";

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

function wsUrl(base: string): string {
  const u = new URL(RUNNER_WS_PATH, base.replace(/^http/, "ws"));
  return u.toString();
}

/** Text slice by 1-based line and line count (ACP fs/read_text_file). */
function sliceLines(text: string, line?: number, limit?: number): string {
  if (line === undefined && limit === undefined) return text;
  const lines = text.split("\n");
  const start = Math.max(0, (line ?? 1) - 1);
  return lines.slice(start, limit !== undefined ? start + limit : undefined).join("\n");
}

/**
 * Host Runner (spec/04 §4): connects to /ws/runner, reports the `local` environment, and executes
 * agent processes, file and terminal operations strictly inside allowedRoots.
 */
export function startRunner(opts: RunnerOptions): RunnerHandle {
  const log = opts.log ?? ((level, msg) => (level === "error" ? console.error(msg) : console.log(msg)));
  const guard = new PathGuard(opts.allowedRoots);
  const heartbeatMs = opts.heartbeatMs ?? RUNNER_HEARTBEAT_MS;
  const deadAfterMs = opts.deadAfterMs ?? RUNNER_OFFLINE_AFTER_MS;
  const backoffMin = opts.backoffMinMs ?? BACKOFF_MIN_MS;
  const backoffMax = opts.backoffMaxMs ?? BACKOFF_MAX_MS;
  const commands = opts.agentCommands ?? KNOWN_AGENT_COMMANDS;

  let state: RunnerState = "connecting";
  const listeners = new Set<(s: RunnerState) => void>();
  let onlineWaiters: (() => void)[] = [];
  let socket: WebSocket | null = null;
  let attempts = 0;
  let stopped = false;
  let reconnectTimer: NodeJS.Timeout | null = null;
  let heartbeatTimer: NodeJS.Timeout | null = null;
  let lastServerMessage = Date.now();
  const processes = new Map<string, ChildProcess>();
  const terminals = new Map<string, Terminal>();

  const setState = (s: RunnerState) => {
    if (s === state) return;
    state = s;
    if (s === "online") {
      for (const w of onlineWaiters) w();
      onlineWaiters = [];
    }
    for (const l of [...listeners]) l(s);
  };

  const send = (msg: unknown) => {
    if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
  };

  const envReport = (): RunnerEnvironmentReport => ({
    envKey: "local",
    kind: "local",
    name: `本機（${os.hostname()}）`,
    allowedRoots: guard.allowedRoots,
    capabilities: {
      agentCommands: Object.fromEntries(commands.map((c) => [c, commandAvailable(c)])),
      os: process.platform,
      arch: process.arch,
    },
  });

  const killAll = () => {
    for (const [id, p] of processes) {
      killTree(p);
      processes.delete(id);
    }
    for (const [id, t] of terminals) {
      killTree(t.proc);
      terminals.delete(id);
    }
  };

  /* ---------------- request handlers ---------------- */

  const checkEnv = (envKey: unknown) => {
    if (envKey !== "local") throw new RunnerError("unknown_env", `unknown environment ${String(envKey)}`);
  };

  const handlers: Record<string, (m: Record<string, any>) => Promise<unknown> | unknown> = {
    "agent.spawn": (m) => {
      checkEnv(m.envKey);
      const cwd = guard.resolve(m.cwd, { dir: true });
      if (processes.has(m.processId)) throw new RunnerError("invalid_request", "processId already in use");
      const resolved = resolveCommand(m.command, m.args ?? []);
      if (!resolved) throw new RunnerError("spawn_failed", `command not found: ${m.command}`);
      const child = spawnProcess(resolved.file, resolved.args, {
        cwd,
        env: { ...process.env, ...(m.env ?? {}) },
        stdio: ["pipe", "pipe", "pipe"],
      });
      const processId: string = m.processId;
      processes.set(processId, child);
      let spawnError: Error | null = null;
      child.on("error", (err) => {
        spawnError = err;
        log("warn", `agent ${processId} error: ${err.message}`);
      });
      createInterface({ input: child.stdout! }).on("line", (data) => send({ type: "agent.io", processId, stream: "stdout", data }));
      createInterface({ input: child.stderr! }).on("line", (data) => send({ type: "agent.io", processId, stream: "stderr", data }));
      child.on("close", (code, signal) => {
        processes.delete(processId);
        send({ type: "agent.exit", processId, code, signal: signal ?? (spawnError ? "spawn_failed" : null) });
      });
      child.stdin!.on("error", () => {});
      log("info", `spawned ${m.command} (pid ${child.pid ?? "?"}) in ${cwd}`);
      return { pid: child.pid ?? null };
    },
    "agent.kill": (m) => {
      const p = processes.get(m.processId);
      if (p) killTree(p);
      return {};
    },
    "fs.read": (m) => {
      checkEnv(m.envKey);
      const p = guard.resolve(m.path, { mustExist: true });
      return { content: sliceLines(readFileSync(p, "utf8"), m.line, m.limit) };
    },
    "fs.write": (m) => {
      checkEnv(m.envKey);
      if (typeof m.content !== "string") throw new RunnerError("invalid_request", "content must be a string");
      const p = guard.resolve(m.path);
      const oldText = existsSync(p) ? readFileSync(p, "utf8") : null;
      mkdirSync(path.dirname(p), { recursive: true });
      writeFileSync(p, m.content, "utf8");
      return { oldText, newText: m.content };
    },
    "fs.list": (m) => {
      checkEnv(m.envKey);
      const root = guard.resolve(m.path, { dir: true });
      const depth = Math.max(1, Math.min(Number(m.depth ?? 1), 5));
      const entries: { path: string; type: "file" | "dir" }[] = [];
      const walk = (dir: string, d: number) => {
        for (const e of readdirSync(dir, { withFileTypes: true })) {
          if (entries.length >= 5000) return;
          const full = path.join(dir, e.name);
          if (e.isDirectory()) {
            entries.push({ path: full, type: "dir" });
            if (d < depth) walk(full, d + 1);
          } else if (e.isFile()) entries.push({ path: full, type: "file" });
        }
      };
      walk(root, 1);
      return { entries };
    },
    "terminal.create": (m) => {
      checkEnv(m.envKey);
      const cwd = guard.resolve(m.cwd, { dir: true });
      if (terminals.has(m.terminalId)) throw new RunnerError("invalid_request", "terminalId already in use");
      const resolved = resolveCommand(m.command, m.args ?? []) ?? { file: m.command, args: m.args ?? [] };
      const proc = spawnProcess(resolved.file, resolved.args, { cwd, env: { ...process.env, ...(m.env ?? {}) }, stdio: ["ignore", "pipe", "pipe"] });
      let resolveExit!: (v: { exitCode: number | null; signal: string | null }) => void;
      const t: Terminal = {
        proc,
        chunks: [],
        size: 0,
        limit: typeof m.outputByteLimit === "number" && m.outputByteLimit > 0 ? m.outputByteLimit : DEFAULT_TERMINAL_OUTPUT_LIMIT,
        truncated: false,
        exit: null,
        exited: new Promise((r) => (resolveExit = r)),
      };
      const onData = (b: Buffer) => {
        t.chunks.push(b);
        t.size += b.length;
        // Keep the tail within the byte limit (ACP: output is truncated from the beginning).
        while (t.size > t.limit && t.chunks.length) {
          const first = t.chunks[0]!;
          const over = t.size - t.limit;
          if (first.length <= over) {
            t.chunks.shift();
            t.size -= first.length;
          } else {
            t.chunks[0] = first.subarray(over);
            t.size -= over;
          }
          t.truncated = true;
        }
      };
      proc.stdout!.on("data", onData);
      proc.stderr!.on("data", onData);
      proc.on("error", (err) => onData(Buffer.from(`\n[pactui runner] ${err.message}\n`)));
      proc.on("close", (code, signal) => {
        t.exit = { exitCode: code, signal: signal ?? null };
        resolveExit(t.exit);
      });
      terminals.set(m.terminalId, t);
      return {};
    },
    "terminal.output": (m) => {
      const t = terminals.get(m.terminalId);
      if (!t) throw new RunnerError("not_found", "unknown terminal");
      return { output: Buffer.concat(t.chunks).toString("utf8"), truncated: t.truncated, exitStatus: t.exit };
    },
    "terminal.wait": async (m) => {
      const t = terminals.get(m.terminalId);
      if (!t) throw new RunnerError("not_found", "unknown terminal");
      return t.exited;
    },
    "terminal.kill": (m) => {
      const t = terminals.get(m.terminalId);
      if (t) killTree(t.proc);
      return {};
    },
    "terminal.release": (m) => {
      const t = terminals.get(m.terminalId);
      if (t) {
        if (!t.exit) killTree(t.proc);
        terminals.delete(m.terminalId);
      }
      return {};
    },
    "workdir.prepare": async (m) => {
      checkEnv(m.envKey);
      const root = guard.resolve(m.rootPath);
      if (m.mode !== "worktree") {
        mkdirSync(root, { recursive: true });
        return { path: guard.resolve(root, { dir: true }) };
      }
      // Worktree mode: <repo>/.pactui-worktrees/<runId|project> on <branch>.
      guard.resolve(root, { dir: true });
      const name = typeof m.runId === "string" ? m.runId : "project";
      const target = guard.resolve(path.join(root, ".pactui-worktrees", name));
      if (!existsSync(target)) {
        const args = ["-C", root, "worktree", "add"];
        if (typeof m.branch === "string" && m.branch) {
          const exists = await execFileP("git", ["-C", root, "rev-parse", "--verify", "--quiet", `refs/heads/${m.branch}`]).then(
            () => true,
            () => false,
          );
          args.push(...(exists ? [target, m.branch] : ["-b", m.branch, target]));
        } else {
          args.push("--detach", target);
        }
        try {
          await execFileP("git", args, { windowsHide: true });
        } catch (err) {
          throw new RunnerError("internal", `git worktree add failed: ${(err as Error).message}`);
        }
      }
      return { path: guard.resolve(target, { dir: true }) };
    },
    "env.check": async (m) => {
      checkEnv(m.envKey);
      // F-18 AC-2: Ollama on this host (models are checked by name on the server).
      const ollama = m.ollama ? await probeOllama(typeof m.ollama.baseUrl === "string" ? m.ollama.baseUrl : DEFAULT_OLLAMA_URL) : undefined;
      const list = [...new Set([...commands, ...((m.commands as string[]) ?? [])])];
      const agentCommands = Object.fromEntries(list.map((c) => [c, commandAvailable(c)]));
      const missing = guard.allowedRoots.filter((r) => {
        try {
          return !statSync(r).isDirectory();
        } catch {
          return true;
        }
      });
      return {
        status: missing.length === guard.allowedRoots.length ? "unavailable" : "available",
        agentCommands,
        os: process.platform,
        arch: process.arch,
        ...(ollama ? { ollama } : {}),
        ...(missing.length ? { reason: `missing roots: ${missing.join(", ")}` } : {}),
      };
    },
  };

  const onMessage = async (raw: WebSocket.RawData) => {
    lastServerMessage = Date.now();
    let m: Record<string, any>;
    try {
      m = JSON.parse(String(raw));
    } catch {
      return;
    }
    const type = String(m.type ?? "");
    if (type === "hello.result") {
      if (m.ok) {
        attempts = 0;
        setState("online");
        log("info", `online as ${opts.runnerId}`);
      }
      return;
    }
    if (type === "heartbeat") return;
    if (type === "agent.io") {
      if (m.stream === "stdin") {
        const p = processes.get(m.processId);
        if (p?.stdin?.writable) p.stdin.write(`${m.data}\n`);
      }
      return;
    }
    // W4-A: `workspace.prepare` is the pre-M2.5 name of `workdir.prepare`, accepted for one version.
    const handler = handlers[type === "workspace.prepare" ? "workdir.prepare" : type];
    if (!handler || typeof m.id !== "string") return;
    try {
      const data = await handler(m);
      send({ type: `${type}.result`, id: m.id, ok: true, data });
    } catch (err) {
      const code = err instanceof RunnerError ? err.code : (err as NodeJS.ErrnoException).code === "ENOENT" ? "not_found" : "internal";
      if (code === "path_outside_roots") log("warn", `refused ${type}: ${(err as Error).message}`);
      send({ type: `${type}.result`, id: m.id, ok: false, error: { code, message: (err as Error).message } });
    }
  };

  const scheduleReconnect = () => {
    if (stopped || reconnectTimer) return;
    const delay = Math.min(backoffMax, backoffMin * 2 ** attempts);
    attempts++;
    setState("connecting");
    log("info", `reconnecting in ${Math.round(delay / 100) / 10}s`);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
    reconnectTimer.unref?.();
  };

  const connect = () => {
    if (stopped) return;
    setState("connecting");
    const ws = new WebSocket(wsUrl(opts.url), { headers: { authorization: `Bearer ${opts.token}` }, handshakeTimeout: 10_000 });
    socket = ws;
    ws.on("open", () => {
      lastServerMessage = Date.now();
      send({
        type: "hello",
        protocolVersion: RUNNER_PROTOCOL_VERSION,
        runnerId: opts.runnerId,
        kind: "host",
        version: opts.version ?? "0.0.0",
        os: process.platform,
        arch: process.arch,
        environments: [envReport()],
      });
      heartbeatTimer = setInterval(() => {
        if (Date.now() - lastServerMessage > deadAfterMs) {
          log("warn", "server silent; reconnecting");
          ws.terminate();
          return;
        }
        send({ type: "heartbeat", at: new Date().toISOString() });
      }, heartbeatMs);
      heartbeatTimer.unref?.();
    });
    ws.on("message", (raw) => void onMessage(raw));
    ws.on("unexpected-response", (_req, res) => {
      if (res.statusCode === 401) {
        log("error", "the server refused the runner token (revoked or unknown); pair again with `pactui runner pair`");
        stopped = true;
        setState("stopped");
      } else {
        log("warn", `server answered ${res.statusCode}`);
      }
      ws.terminate();
    });
    ws.on("error", (err) => log("warn", `connection error: ${err.message}`));
    ws.on("close", (code, reason) => {
      if (socket === ws) socket = null;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      killAll();
      if (code === 4401) {
        log("error", `runner revoked by the server (${reason.toString() || "revoked"})`);
        stopped = true;
        setState("stopped");
        return;
      }
      if (stopped) return setState("stopped");
      setState("offline");
      scheduleReconnect();
    });
  };

  connect();

  return {
    get state() {
      return state;
    },
    whenOnline() {
      if (state === "online") return Promise.resolve();
      return new Promise((resolve) => onlineWaiters.push(resolve));
    },
    onState(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async stop() {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      killAll();
      const ws = socket;
      socket = null;
      if (ws && ws.readyState !== WebSocket.CLOSED) {
        await new Promise<void>((resolve) => {
          ws.once("close", () => resolve());
          ws.close(1000, "runner stopping");
          setTimeout(() => (ws.terminate(), resolve()), 1000).unref?.();
        });
      }
      setState("stopped");
    },
    dropConnection() {
      socket?.terminate();
    },
  };
}
