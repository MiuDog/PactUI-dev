import { z } from "zod";
import { idSchema } from "./ids.js";
import { Actor, IsoDateTime } from "./common.js";

/* M2: runs, sessions, decisions, agent sources, runners and execution environments (spec/02 §4.5–4.11a). */

const Meta = {
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  version: z.number().int().nonnegative(),
};

/** Content block, compatible with ACP content blocks (spec/02 §4.7). */
export const ContentBlock = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("image"), mimeType: z.string(), data: z.string() }),
  z.object({ type: z.literal("resource_link"), uri: z.string(), name: z.string().optional() }),
  z.object({
    type: z.literal("resource"),
    resource: z.object({ uri: z.string(), text: z.string().optional(), mimeType: z.string().optional() }),
  }),
]);
export type ContentBlock = z.infer<typeof ContentBlock>;

/* ---------- Run ---------- */

export const RunStatus = z.enum(["pending", "running", "waiting_decision", "completed", "failed", "cancelled"]);
export type RunStatus = z.infer<typeof RunStatus>;
export const RUN_TERMINAL: readonly RunStatus[] = ["completed", "failed", "cancelled"];

export const RunOrigin = z.enum(["web", "editor", "api", "external_session", "trigger"]);
export type RunOrigin = z.infer<typeof RunOrigin>;

export const HarnessRef = z.object({ id: z.string(), version: z.number().int().positive() });
export type HarnessRef = z.infer<typeof HarnessRef>;

export const Usage = z.object({
  inputTokens: z.number().int().nonnegative().default(0),
  outputTokens: z.number().int().nonnegative().default(0),
  costUsd: z.number().nonnegative().optional(),
  durationMs: z.number().int().nonnegative().default(0),
});
export type Usage = z.infer<typeof Usage>;

export const Run = z.object({
  id: idSchema("run"),
  projectId: idSchema("project"),
  workerId: z.string().nullable(),
  taskId: idSchema("task").nullable(),
  /** null harness = passthrough (no loop-layer module, D-0015). */
  harness: HarnessRef.nullable(),
  agentSourceId: z.string().nullable(),
  environmentId: z.string().nullable(),
  origin: RunOrigin,
  /** For origin=external_session: the session's display name (D-0020). */
  externalName: z.string().nullable().default(null),
  status: RunStatus,
  sessions: z.array(z.string()),
  usage: Usage,
  stopReason: z.string().nullable(),
  title: z.string(),
  createdBy: Actor,
  ...Meta,
});
export type Run = z.infer<typeof Run>;

export const AgentSession = z.object({
  id: idSchema("session"),
  runId: idSchema("run"),
  role: z.string().nullable(),
  agentSourceId: z.string().nullable(),
  externalSessionId: z.string().nullable(),
  status: z.enum(["open", "closed"]),
});
export type AgentSession = z.infer<typeof AgentSession>;

/* ---------- transcript (projection of message/thought/tool_call/plan events) ---------- */

export const ToolCallKind = z.enum(["read", "edit", "delete", "move", "search", "execute", "think", "fetch", "other"]);
export const ToolCallStatus = z.enum(["pending", "in_progress", "completed", "failed"]);

export const Diff = z.object({ path: z.string(), oldText: z.string().nullable(), newText: z.string() });
export type Diff = z.infer<typeof Diff>;

export const PlanEntry = z.object({
  content: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  status: z.enum(["pending", "in_progress", "completed"]),
});
export type PlanEntry = z.infer<typeof PlanEntry>;

export const TranscriptEntry = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("message"),
    id: z.string(),
    sessionId: z.string().nullable(),
    role: z.enum(["user", "agent", "system"]),
    author: Actor,
    content: z.array(ContentBlock),
    at: IsoDateTime,
  }),
  z.object({ kind: z.literal("thought"), id: z.string(), sessionId: z.string().nullable(), text: z.string(), at: IsoDateTime }),
  z.object({
    kind: z.literal("tool_call"),
    id: z.string(),
    sessionId: z.string().nullable(),
    toolCallId: z.string(),
    title: z.string(),
    toolKind: ToolCallKind,
    status: ToolCallStatus,
    rawInput: z.unknown().optional(),
    rawOutput: z.unknown().optional(),
    locations: z.array(z.object({ path: z.string(), line: z.number().int().optional() })).default([]),
    diffs: z.array(Diff).default([]),
    at: IsoDateTime,
  }),
  z.object({ kind: z.literal("plan"), id: z.string(), sessionId: z.string().nullable(), entries: z.array(PlanEntry), at: IsoDateTime }),
  z.object({
    kind: z.literal("status"),
    id: z.string(),
    sessionId: z.string().nullable(),
    status: RunStatus,
    stopReason: z.string().nullable(),
    at: IsoDateTime,
  }),
]);
export type TranscriptEntry = z.infer<typeof TranscriptEntry>;

export const Transcript = z.object({ runId: idSchema("run"), entries: z.array(TranscriptEntry) });
export type Transcript = z.infer<typeof Transcript>;

/* ---------- Decision (spec/02 §4.8) ---------- */

export const DecisionKind = z.enum(["permission", "choice", "approval", "input"]);
export type DecisionKind = z.infer<typeof DecisionKind>;
export const DecisionStatus = z.enum(["open", "resolved", "expired", "cancelled"]);
export type DecisionStatus = z.infer<typeof DecisionStatus>;

/** ACP permission option kinds; `permission` decisions use these as option ids' kinds. */
export const PermissionOptionKind = z.enum(["allow_once", "allow_always", "reject_once", "reject_always"]);
export type PermissionOptionKind = z.infer<typeof PermissionOptionKind>;

export const DecisionOption = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
  /** Set for permission decisions. */
  permissionKind: PermissionOptionKind.optional(),
});
export type DecisionOption = z.infer<typeof DecisionOption>;

export const Decision = z.object({
  id: idSchema("decision"),
  projectId: idSchema("project"),
  runId: idSchema("run").nullable(),
  taskId: idSchema("task").nullable(),
  kind: DecisionKind,
  question: z.string(),
  /** Tool details for permission decisions (title, kind, rawInput, locations). */
  context: z.record(z.string(), z.unknown()).default({}),
  options: z.array(DecisionOption),
  status: DecisionStatus,
  resolution: z
    .object({ optionId: z.string().nullable(), text: z.string().nullable(), by: Actor, at: IsoDateTime })
    .nullable(),
  expiresAt: IsoDateTime.nullable(),
  requestedBy: Actor,
  ...Meta,
});
export type Decision = z.infer<typeof Decision>;

/* ---------- AgentSource (spec/02 §4.11) ---------- */

export const AcpSourceConfig = z.object({
  command: z.string().min(1),
  args: z.array(z.string()).default([]),
  /** Values are plain strings or secret references `secret:<name>`; API reads mask values as "***". */
  env: z.record(z.string(), z.string()).default({}),
  registryId: z.string().optional(),
});
export const OllamaSourceConfig = z.object({
  baseUrl: z.string().optional(),
  environmentId: z.string().optional(),
  model: z.string(),
  options: z.record(z.string(), z.unknown()).default({}),
});

export const AgentSource = z.discriminatedUnion("kind", [
  z.object({ id: idSchema("agentSource"), workspaceId: idSchema("workspace"), kind: z.literal("acp"), name: z.string(), config: AcpSourceConfig, ...Meta }),
  z.object({ id: idSchema("agentSource"), workspaceId: idSchema("workspace"), kind: z.literal("ollama"), name: z.string(), config: OllamaSourceConfig, ...Meta }),
]);
export type AgentSource = z.infer<typeof AgentSource>;

export const AgentSourceAvailability = z.object({
  sourceId: z.string(),
  environmentId: z.string().nullable(),
  status: z.enum(["available", "unavailable", "unknown"]),
  reason: z.string().nullable(),
});
export type AgentSourceAvailability = z.infer<typeof AgentSourceAvailability>;

/** Built-in templates (F-18 AC-3) plus the scripted mock agent used for tests and demos. */
export const AGENT_SOURCE_TEMPLATES = [
  { registryId: "claude-agent-acp", name: "Claude Agent", kind: "acp", config: { command: "claude-agent-acp", args: [], env: {} } },
  { registryId: "codex-acp", name: "Codex CLI", kind: "acp", config: { command: "codex-acp", args: [], env: {} } },
  { registryId: "pactui-mock-agent", name: "模擬 agent", kind: "acp", config: { command: "pactui-mock-agent", args: [], env: {} } },
] as const;

/* ---------- Runner & ExecutionEnvironment (spec/02 §4.11a) ---------- */

export const RunnerStatus = z.enum(["online", "offline", "revoked"]);
export const Runner = z.object({
  id: idSchema("runner"),
  workspaceId: idSchema("workspace"),
  kind: z.enum(["host", "remote"]),
  name: z.string(),
  os: z.string().nullable(),
  arch: z.string().nullable(),
  runnerVersion: z.string().nullable(),
  status: RunnerStatus,
  ephemeral: z.boolean(),
  lastSeenAt: IsoDateTime.nullable(),
  ...Meta,
});
export type Runner = z.infer<typeof Runner>;

export const EnvironmentCapabilities = z.object({
  agentCommands: z.record(z.string(), z.boolean()).default({}),
  os: z.string().optional(),
  arch: z.string().optional(),
  gpu: z.string().nullable().optional(),
  ollama: z.object({ online: z.boolean(), models: z.array(z.string()) }).nullable().optional(),
});
export type EnvironmentCapabilities = z.infer<typeof EnvironmentCapabilities>;

export const ExecutionEnvironment = z.object({
  id: idSchema("environment"),
  workspaceId: idSchema("workspace"),
  name: z.string(),
  kind: z.enum(["local", "ssh", "runner"]),
  runnerId: idSchema("runner"),
  /** Runner-local key reported in hello (e.g. "local", "ssh:lab-gpu"). */
  envKey: z.string(),
  config: z.record(z.string(), z.unknown()).default({}),
  allowedRoots: z.array(z.string()),
  capabilities: EnvironmentCapabilities,
  status: z.enum(["available", "unavailable", "checking"]),
  ...Meta,
});
export type ExecutionEnvironment = z.infer<typeof ExecutionEnvironment>;

/* ---------- built-in harnesses (MVP registry; uploadable packages come with F-14 sandbox work) ---------- */

export const BUILTIN_HARNESSES = [
  { id: "builtin.focus", version: 1, name: "單 agent 高專注", form: "any", scopeLevel: "worker", layer: "loop" },
] as const;
