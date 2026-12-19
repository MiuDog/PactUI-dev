import { z } from "zod";
import { idSchema } from "./ids.js";
import { Actor, Edition, IsoDateTime, OrgRole, Scope, WorkspaceRole } from "./common.js";
import { AcceptanceCriterion, Assignee, BlockerRef, CoreCapabilities, Workdir } from "./entities.js";
import {
  Capability,
  DispatchOrigin,
  FieldRead,
  LlmProvider,
  KeyRef,
  ModuleManifest,
  WorkerBinding,
  WorkerStatus,
} from "./workspace.js";
import { TaskStatus } from "./task-transitions.js";
import { upcastEvent } from "./upcast.js";
import {
  AcpSourceConfig,
  ContentBlock,
  DecisionKind,
  DecisionOption,
  Diff,
  EnvironmentCapabilities,
  HarnessRef,
  OllamaSourceConfig,
  PlanEntry,
  RunOrigin,
  RunStatus,
  ToolCallKind,
  ToolCallStatus,
  Usage,
} from "./agents.js";

const RunId = idSchema("run");
const SessionId = idSchema("session");
const Location = z.object({ path: z.string(), line: z.number().int().optional() });

/**
 * Event payload schemas, keyed by event type (spec/02 §5).
 * * Org, workspace, project and their entities. Later milestones add their types here;
 * the server rejects any type not listed.
 */
export const EventSchemas = {
  // Org scope
  "org.created": z.object({ name: z.string(), edition: Edition }),
  "org.edition_changed": z.object({ from: Edition, to: Edition }),
  "user.registered": z.object({
    userId: idSchema("user"),
    email: z.email(),
    displayName: z.string(),
    orgRole: OrgRole,
  }),
  "user.theme_changed": z.object({ userId: idSchema("user"), themeId: z.string().nullable() }),
  // Admin console (root): account management and server controls.
  "user.role_changed": z.object({ userId: idSchema("user"), from: OrgRole, to: OrgRole }),
  "user.disabled": z.object({ userId: idSchema("user") }),
  "user.enabled": z.object({ userId: idSchema("user") }),
  /** The hash lives in credentials, never in the log. */
  "user.password_reset": z.object({ userId: idSchema("user") }),
  "user.profile_changed": z.object({ userId: idSchema("user"), displayName: z.string() }),
  "org.settings_changed": z.object({ settings: z.record(z.string(), z.unknown()) }),

  // Workspace scope (spec/09 §7.13; pre-M2.5 `team.*` events are upcast, see upcastEvent)
  "workspace.created": z.object({
    orgId: idSchema("org"),
    name: z.string(),
    description: z.string().default(""),
    icon: z.string().nullable().default(null),
    templateRef: z.object({ templateId: z.string(), version: z.number().int() }).nullable().default(null),
  }),
  "workspace.updated": z.object({ name: z.string().optional(), description: z.string().optional(), icon: z.string().nullable().optional() }),
  "workspace.archived": z.object({}),
  "workspace.reopened": z.object({}),
  "workspace.member_added": z.object({ userId: idSchema("user"), role: WorkspaceRole }),
  "workspace.member_role_changed": z.object({ userId: idSchema("user"), from: WorkspaceRole, to: WorkspaceRole }),
  "workspace.member_removed": z.object({ userId: idSchema("user") }),
  "workspace.settings_changed": z.object({ settings: z.record(z.string(), z.unknown()) }),
  /** Projects are created in the workspace scope's catalogue and in their own scope; this is the workspace-side pointer. */
  "workspace.project_listed": z.object({ projectId: idSchema("project"), name: z.string() }),
  /** References only (no key values). */
  "workspace.core_changed": z.object({ from: CoreCapabilities, to: CoreCapabilities }),
  "workspace.exported": z.object({ lastSeq: z.number().int().nonnegative(), sha256: z.string() }),
  "workspace.imported": z.object({
    sourceServer: z.string().nullable(),
    lastSeq: z.number().int().nonnegative(),
    /** Org of the importing server; the workspace moves into it. */
    orgId: idSchema("org").optional(),
  }),

  "llm_endpoint.created": z.object({
    endpointId: idSchema("llmEndpoint"),
    name: z.string(),
    provider: LlmProvider,
    model: z.string(),
    baseUrl: z.string().nullable(),
    keyRef: KeyRef.nullable(),
    options: z.object({ temperature: z.number().optional(), maxTokens: z.number().int().optional() }).default({}),
    environmentId: idSchema("environment").nullable(),
  }),
  "llm_endpoint.updated": z.object({
    endpointId: idSchema("llmEndpoint"),
    name: z.string().optional(),
    model: z.string().optional(),
    baseUrl: z.string().nullable().optional(),
    keyRef: KeyRef.nullable().optional(),
    options: z.object({ temperature: z.number().optional(), maxTokens: z.number().int().optional() }).optional(),
    environmentId: idSchema("environment").nullable().optional(),
  }),
  "llm_endpoint.removed": z.object({ endpointId: idSchema("llmEndpoint") }),
  "llm_endpoint.checked": z.object({
    endpointId: idSchema("llmEndpoint"),
    status: z.enum(["ok", "error"]),
    error: z.string().nullable(),
    keyPresent: z.boolean(),
  }),

  // Modules (org scope: catalogue; workspace scope: installation; project scope: attachment)
  "module.published": z.object({
    moduleId: z.string(),
    version: z.number().int().positive(),
    origin: z.enum(["builtin", "uploaded"]),
    manifest: ModuleManifest,
    sha256: z.string().nullable(),
    packageRef: z.string().nullable(),
  }),
  "module.installed": z.object({
    installationId: idSchema("moduleInstallation"),
    moduleId: z.string(),
    version: z.number().int().positive(),
    grantedCapabilities: z.array(Capability),
    grantedReads: z.array(FieldRead),
    config: z.record(z.string(), z.unknown()).default({}),
  }),
  "module.upgraded": z.object({
    moduleId: z.string(),
    from: z.number().int(),
    to: z.number().int(),
    grantedCapabilities: z.array(Capability),
    grantedReads: z.array(FieldRead),
  }),
  "module.enabled": z.object({ moduleId: z.string() }),
  "module.disabled": z.object({ moduleId: z.string() }),
  "module.config_changed": z.object({ moduleId: z.string(), config: z.record(z.string(), z.unknown()) }),
  "module.uninstalled": z.object({ moduleId: z.string() }),
  "module.attached": z.object({
    moduleId: z.string(),
    version: z.number().int(),
    attachmentId: idSchema("moduleAttachment").nullable().default(null),
    installationId: idSchema("moduleInstallation").nullable().default(null),
    config: z.record(z.string(), z.unknown()).default({}),
  }),
  "module.detached": z.object({ moduleId: z.string() }),
  "module.attachment_config_changed": z.object({ moduleId: z.string(), config: z.record(z.string(), z.unknown()) }),

  // rail
  "interface.added": z.object({
    interfaceItemId: idSchema("workspaceInterface"),
    moduleId: z.string(),
    interfaceId: z.string(),
    rank: z.string(),
    label: z.string().nullable().default(null),
  }),
  "interface.moved": z.object({ interfaceItemId: idSchema("workspaceInterface"), rank: z.string() }),
  "interface.renamed": z.object({ interfaceItemId: idSchema("workspaceInterface"), label: z.string().nullable() }),
  "interface.removed": z.object({ interfaceItemId: idSchema("workspaceInterface") }),

  // Workers (core capability, D-0026)
  "worker.created": z.object({
    workerId: idSchema("worker"),
    projectId: idSchema("project").nullable(),
    name: z.string(),
    responsibility: z.string().default(""),
    binding: WorkerBinding,
    isDefault: z.boolean(),
  }),
  "worker.updated": z.object({ workerId: idSchema("worker"), name: z.string().optional(), responsibility: z.string().optional() }),
  "worker.rebound": z.object({ workerId: idSchema("worker"), binding: WorkerBinding }),
  "worker.status_changed": z.object({ workerId: idSchema("worker"), from: WorkerStatus, to: WorkerStatus }),
  "worker.retired": z.object({ workerId: idSchema("worker") }),

  // Dispatches (workspace scope: one queue per worker)
  "dispatch.queued": z.object({
    dispatchId: idSchema("dispatch"),
    projectId: idSchema("project"),
    workerId: idSchema("worker"),
    taskId: idSchema("task").nullable(),
    input: z.array(ContentBlock),
    notBefore: IsoDateTime.nullable(),
    origin: DispatchOrigin,
  }),
  "dispatch.updated": z.object({
    dispatchId: idSchema("dispatch"),
    workerId: idSchema("worker").optional(),
    input: z.array(ContentBlock).optional(),
    notBefore: IsoDateTime.nullable().optional(),
  }),
  "dispatch.started": z.object({ dispatchId: idSchema("dispatch"), runId: RunId }),
  "dispatch.finished": z.object({ dispatchId: idSchema("dispatch") }),
  "dispatch.failed": z.object({ dispatchId: idSchema("dispatch"), error: z.object({ code: z.string(), message: z.string() }) }),
  "dispatch.cancelled": z.object({ dispatchId: idSchema("dispatch"), reason: z.string().optional() }),

  // Shared collections (spec/02 §4.11b, minimal)
  "collection.registered": z.object({
    collectionId: z.string(),
    moduleId: z.string(),
    name: z.string(),
    scope: z.enum(["workspace", "project"]),
    contract: z.string().nullable(),
    schema: z.record(z.string(), z.unknown()),
    states: z.array(z.string()).nullable(),
    uniqueBy: z.string().nullable().default(null),
  }),
  "record.created": z.object({
    recordId: idSchema("record"),
    collectionId: z.string(),
    state: z.string().nullable(),
    data: z.record(z.string(), z.unknown()),
  }),
  "record.updated": z.object({ recordId: idSchema("record"), collectionId: z.string(), data: z.record(z.string(), z.unknown()) }),
  "record.state_changed": z.object({ recordId: idSchema("record"), collectionId: z.string(), from: z.string().nullable(), to: z.string() }),
  "record.archived": z.object({ recordId: idSchema("record"), collectionId: z.string() }),
  "action.invoked": z.object({ actionId: z.string(), input: z.unknown(), result: z.unknown().optional() }),
  "action.failed": z.object({ actionId: z.string(), error: z.object({ code: z.string(), message: z.string() }) }),

  // Project scope
  "project.created": z.object({ workspaceId: idSchema("workspace"), name: z.string(), goal: z.string() }),
  "project.updated": z.object({ name: z.string().optional(), goal: z.string().optional() }),
  "project.archived": z.object({}),
  "project.reopened": z.object({}),
  "project.workdir_bound": z.object({ workdir: Workdir }),

  "task.created": z.object({
    taskId: idSchema("task"),
    number: z.number().int().positive(),
    title: z.string(),
    description: z.string(),
    acceptanceCriteria: z.array(AcceptanceCriterion),
    status: TaskStatus,
    parentId: idSchema("task").nullable(),
    labels: z.array(z.string()),
    rank: z.string(),
    blockedBy: z.array(BlockerRef).optional(),
  }),
  "task.updated": z.object({
    taskId: idSchema("task"),
    title: z.string().optional(),
    description: z.string().optional(),
    labels: z.array(z.string()).optional(),
    acceptanceCriteria: z.array(AcceptanceCriterion).optional(),
    rank: z.string().optional(),
    blockedBy: z.array(BlockerRef).optional(),
  }),
  "task.assigned": z.object({ taskId: idSchema("task"), assignee: Assignee }),
  "task.unassigned": z.object({ taskId: idSchema("task") }),
  "task.status_changed": z.object({
    taskId: idSchema("task"),
    from: TaskStatus,
    to: TaskStatus,
    reason: z.string().optional(),
  }),
  "task.criterion_met": z.object({ taskId: idSchema("task"), criterionId: z.string() }),

  // Project scope — runs and transcripts (M2). message.chunk / thought.chunk are stream-only (WS "chunk" op), never stored.
  "run.created": z.object({
    runId: RunId,
    title: z.string(),
    workerId: z.string().nullable(),
    taskId: idSchema("task").nullable(),
    harness: HarnessRef.nullable(),
    agentSourceId: z.string().nullable(),
    environmentId: z.string().nullable(),
    origin: RunOrigin,
    externalName: z.string().nullable(),
  }),
  "run.started": z.object({ runId: RunId }),
  "run.status_changed": z.object({ runId: RunId, from: RunStatus, to: RunStatus, stopReason: z.string().nullable().optional() }),
  "run.completed": z.object({ runId: RunId, stopReason: z.string(), usage: Usage }),
  "run.failed": z.object({ runId: RunId, stopReason: z.string(), error: z.string().optional(), usage: Usage.optional() }),
  "run.cancelled": z.object({ runId: RunId, usage: Usage.optional() }),
  "session.opened": z.object({
    runId: RunId,
    sessionId: SessionId,
    role: z.string().nullable(),
    agentSourceId: z.string().nullable(),
    externalSessionId: z.string().nullable(),
  }),
  "session.closed": z.object({ runId: RunId, sessionId: SessionId }),
  /** A whole message (user prompt, or an agent turn's merged chunks). kind=thought keeps merged thoughts. */
  "message.posted": z.object({
    messageId: idSchema("message"),
    runId: RunId.nullable(),
    sessionId: SessionId.nullable(),
    channel: z.object({ kind: z.enum(["project", "task", "session"]), id: z.string() }),
    role: z.enum(["user", "agent", "system"]),
    kind: z.enum(["message", "thought"]).default("message"),
    content: z.array(ContentBlock),
  }),
  "tool_call.started": z.object({
    runId: RunId,
    sessionId: SessionId,
    toolCallId: z.string(),
    title: z.string(),
    kind: ToolCallKind,
    status: ToolCallStatus,
    rawInput: z.unknown().optional(),
    locations: z.array(Location).default([]),
    diffs: z.array(Diff).default([]),
  }),
  "tool_call.updated": z.object({
    runId: RunId,
    sessionId: SessionId,
    toolCallId: z.string(),
    title: z.string().optional(),
    kind: ToolCallKind.optional(),
    status: ToolCallStatus.optional(),
    rawInput: z.unknown().optional(),
    rawOutput: z.unknown().optional(),
    locations: z.array(Location).optional(),
    diffs: z.array(Diff).optional(),
  }),
  "tool_call.completed": z.object({
    runId: RunId,
    sessionId: SessionId,
    toolCallId: z.string(),
    status: z.enum(["completed", "failed"]),
    rawOutput: z.unknown().optional(),
  }),
  "plan.updated": z.object({ runId: RunId, sessionId: SessionId, entries: z.array(PlanEntry) }),

  // Project scope — decisions (F-09)
  "decision.requested": z.object({
    decisionId: idSchema("decision"),
    runId: RunId.nullable(),
    taskId: idSchema("task").nullable(),
    kind: DecisionKind,
    question: z.string(),
    context: z.record(z.string(), z.unknown()).default({}),
    options: z.array(DecisionOption),
    expiresAt: z.string().nullable(),
  }),
  "decision.resolved": z.object({ decisionId: idSchema("decision"), optionId: z.string().nullable(), text: z.string().nullable() }),
  "decision.expired": z.object({ decisionId: idSchema("decision") }),
  "decision.cancelled": z.object({ decisionId: idSchema("decision"), reason: z.string().optional() }),
  /** "Always allow" chosen on a permission decision (F-09 AC-4). workerId null = whole project. */
  "project.tool_allowed": z.object({ toolKey: z.string(), workerId: z.string().nullable() }),

  // Workspace scope — runners, environments, agent sources (F-18, F-22)
  "runner.paired": z.object({ runnerId: idSchema("runner"), kind: z.enum(["host", "remote"]), name: z.string(), ephemeral: z.boolean() }),
  "runner.connected": z.object({ runnerId: idSchema("runner"), version: z.string(), os: z.string(), arch: z.string() }),
  "runner.disconnected": z.object({ runnerId: idSchema("runner"), reason: z.string() }),
  "runner.revoked": z.object({ runnerId: idSchema("runner") }),
  "environment.created": z.object({
    environmentId: idSchema("environment"),
    runnerId: idSchema("runner"),
    kind: z.enum(["local", "ssh", "runner"]),
    envKey: z.string(),
    name: z.string(),
    allowedRoots: z.array(z.string()),
    config: z.record(z.string(), z.unknown()).default({}),
  }),
  "environment.checked": z.object({
    environmentId: idSchema("environment"),
    status: z.enum(["available", "unavailable"]),
    allowedRoots: z.array(z.string()).optional(),
    capabilities: EnvironmentCapabilities,
    reason: z.string().nullable().optional(),
  }),
  "environment.removed": z.object({ environmentId: idSchema("environment") }),
  "agent_source.created": z.discriminatedUnion("kind", [
    z.object({ sourceId: idSchema("agentSource"), kind: z.literal("acp"), name: z.string(), config: AcpSourceConfig }),
    z.object({ sourceId: idSchema("agentSource"), kind: z.literal("ollama"), name: z.string(), config: OllamaSourceConfig }),
  ]),
  "agent_source.updated": z.object({ sourceId: idSchema("agentSource"), name: z.string().optional(), config: z.record(z.string(), z.unknown()).optional() }),
  "agent_source.removed": z.object({ sourceId: idSchema("agentSource") }),

  "access.denied": z.object({ action: z.string(), target: z.string(), reason: z.string() }),
} as const;

export type EventType = keyof typeof EventSchemas;
export type EventPayload<T extends EventType> = z.infer<(typeof EventSchemas)[T]>;

export const EVENT_TYPES = Object.keys(EventSchemas) as EventType[];

/** Event envelope (spec/02 §3). */
export const EventEnvelopeBase = z.object({
  id: idSchema("event"),
  type: z.string(),
  schemaVersion: z.number().int().positive(),
  scope: Scope,
  seq: z.number().int().positive(),
  occurredAt: IsoDateTime,
  actor: Actor,
  causationId: z.string().nullable().optional(),
  correlationId: z.string().nullable().optional(),
  payload: z.unknown(),
});

export type PactEvent<T extends EventType = EventType> = {
  [K in T]: Omit<z.infer<typeof EventEnvelopeBase>, "type" | "payload"> & { type: K; payload: EventPayload<K> };
}[T];

/** Validate an envelope and its payload against the registered schema. */
export function parseEvent(input: unknown): PactEvent {
  const raw = input as Parameters<typeof upcastEvent>[0];
  const env = EventEnvelopeBase.parse(raw && typeof raw === "object" && raw.scope ? upcastEvent(raw) : input);
  const schema = (EventSchemas as Record<string, z.ZodType>)[env.type];
  if (!schema) throw new Error(`unknown event type: ${env.type}`);
  return { ...env, payload: schema.parse(env.payload) } as PactEvent;
}

/** Match an event type against a subscription filter such as "task.*". */
export function matchesType(type: string, patterns: readonly string[] | undefined): boolean {
  if (!patterns || patterns.length === 0) return true;
  return patterns.map(currentTypeName).some((p) => (p.endsWith(".*") ? type.startsWith(p.slice(0, -1)) : p === type));
}

/** A filter written with a pre-M2.5 name (`team.*`, `team.renamed`) means today's `workspace.*` types. */
export function currentTypeName(p: string): string {
  if (p === "team.renamed") return "workspace.updated";
  return p.startsWith("team.") ? `workspace.${p.slice(5)}` : p;
}
