import { z } from "zod";

/**
 * PactUI Runner Protocol (spec/04 §4): JSON over WebSocket at /ws/runner.
 * Requests flow server → runner and are answered with `{ type: "<type>.result", id, ok, data?, error? }`.
 * Runner → server notifications (hello, heartbeat, agent.io, agent.exit, terminal.exit) carry no reply.
 */
export const RUNNER_WS_PATH = "/ws/runner";
export const RUNNER_HEARTBEAT_MS = 15_000;
export const RUNNER_OFFLINE_AFTER_MS = 45_000;
export const RUNNER_PROTOCOL_VERSION = 1;
export const PAIRING_CODE_TTL_MS = 10 * 60_000;

export const RunnerEnvironmentReport = z.object({
  envKey: z.string(),
  kind: z.enum(["local", "ssh", "runner"]),
  name: z.string(),
  allowedRoots: z.array(z.string()),
  capabilities: z.object({
    agentCommands: z.record(z.string(), z.boolean()).default({}),
    os: z.string().optional(),
    arch: z.string().optional(),
  }).default({ agentCommands: {} }),
});
export type RunnerEnvironmentReport = z.infer<typeof RunnerEnvironmentReport>;

/* ----- runner → server ----- */

export const RunnerHello = z.object({
  type: z.literal("hello"),
  protocolVersion: z.number().int(),
  runnerId: z.string(),
  kind: z.enum(["host", "remote"]),
  version: z.string(),
  os: z.string(),
  arch: z.string(),
  environments: z.array(RunnerEnvironmentReport),
});
export const RunnerHeartbeat = z.object({ type: z.literal("heartbeat"), at: z.string() });
export const AgentIo = z.object({
  type: z.literal("agent.io"),
  processId: z.string(),
  stream: z.enum(["stdin", "stdout", "stderr"]),
  /** One UTF-8 line without the trailing newline (stdout/stdin are newline-delimited JSON-RPC for ACP). */
  data: z.string(),
});
export const AgentExit = z.object({ type: z.literal("agent.exit"), processId: z.string(), code: z.number().int().nullable(), signal: z.string().nullable().optional() });
export const RunnerResult = z.object({
  type: z.string().regex(/\.result$/),
  id: z.string(),
  ok: z.boolean(),
  data: z.unknown().optional(),
  error: z.object({ code: z.string(), message: z.string() }).optional(),
});
export type RunnerResult = z.infer<typeof RunnerResult>;

export const RunnerToServer = z.union([RunnerHello, RunnerHeartbeat, AgentIo, AgentExit, RunnerResult]);
export type RunnerToServer = z.infer<typeof RunnerToServer>;

/* ----- server → runner requests ----- */

export const RunnerRequestSchemas = {
  "agent.spawn": z.object({
    processId: z.string(),
    envKey: z.string(),
    command: z.string(),
    args: z.array(z.string()),
    env: z.record(z.string(), z.string()),
    cwd: z.string(),
  }),
  "agent.kill": z.object({ processId: z.string() }),
  "fs.read": z.object({ envKey: z.string(), path: z.string(), line: z.number().int().optional(), limit: z.number().int().optional() }),
  "fs.write": z.object({ envKey: z.string(), path: z.string(), content: z.string() }),
  "fs.list": z.object({ envKey: z.string(), path: z.string(), depth: z.number().int().optional() }),
  "terminal.create": z.object({
    envKey: z.string(),
    terminalId: z.string(),
    command: z.string(),
    args: z.array(z.string()).default([]),
    cwd: z.string(),
    env: z.record(z.string(), z.string()).default({}),
    outputByteLimit: z.number().int().optional(),
  }),
  "terminal.output": z.object({ terminalId: z.string() }),
  "terminal.wait": z.object({ terminalId: z.string() }),
  "terminal.kill": z.object({ terminalId: z.string() }),
  "terminal.release": z.object({ terminalId: z.string() }),
  /** Prepare a project's working directory (W4-A; formerly `workspace.prepare`, still accepted by runners for one version). */
  "workdir.prepare": z.object({
    envKey: z.string(),
    rootPath: z.string(),
    mode: z.enum(["directory", "worktree"]),
    branch: z.string().optional(),
    runId: z.string().optional(),
  }),
  /** @deprecated pre-M2.5 name of `workdir.prepare`. */
  "workspace.prepare": z.object({
    envKey: z.string(),
    rootPath: z.string(),
    mode: z.enum(["directory", "worktree"]),
    branch: z.string().optional(),
    runId: z.string().optional(),
  }),
  "env.check": z.object({
    envKey: z.string(),
    commands: z.array(z.string()).default([]),
    /** Probe an Ollama server reachable from this host (F-18 AC-2); default http://127.0.0.1:11434. */
    ollama: z.object({ baseUrl: z.string().optional() }).optional(),
  }),
} as const;
export type RunnerRequestType = keyof typeof RunnerRequestSchemas;
export type RunnerRequest<T extends RunnerRequestType = RunnerRequestType> = {
  [K in T]: { type: K; id: string } & z.infer<(typeof RunnerRequestSchemas)[K]>;
}[T];

/** Result payloads (data field of `<type>.result`). */
export interface RunnerResultData {
  "agent.spawn": { pid: number | null };
  "agent.kill": Record<string, never>;
  "fs.read": { content: string };
  "fs.write": { oldText: string | null; newText: string };
  "fs.list": { entries: { path: string; type: "file" | "dir" }[] };
  "terminal.create": Record<string, never>;
  "terminal.output": { output: string; truncated: boolean; exitStatus: { exitCode: number | null; signal: string | null } | null };
  "terminal.wait": { exitCode: number | null; signal: string | null };
  "terminal.kill": Record<string, never>;
  "terminal.release": Record<string, never>;
  "workdir.prepare": { path: string };
  "workspace.prepare": { path: string };
  "env.check": {
    status: "available" | "unavailable";
    agentCommands: Record<string, boolean>;
    os: string;
    arch: string;
    ollama?: { online: boolean; models: string[] };
    reason?: string;
  };
}

/** Error codes a runner may return. */
export const RunnerErrorCode = z.enum(["path_outside_roots", "not_found", "spawn_failed", "unknown_env", "unknown_process", "invalid_request", "internal"]);
