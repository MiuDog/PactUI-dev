import { z } from "zod";
import { idSchema } from "./ids.js";
import { Actor, Edition, IsoDateTime, OrgRole, Scope, TeamRole } from "./common.js";
import { AcceptanceCriterion, Assignee, BlockerRef, Workspace } from "./entities.js";
import { TaskStatus } from "./task-transitions.js";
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
 * M0/M1 covers org, user, team, project, task. Later milestones add their types here;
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

  // Team scope
  "team.created": z.object({ orgId: idSchema("org"), name: z.string() }),
  "team.renamed": z.object({ name: z.string() }),
  "team.member_added": z.object({ userId: idSchema("user"), role: TeamRole }),
  "team.member_role_changed": z.object({ userId: idSchema("user"), from: TeamRole, to: TeamRole }),
  "team.member_removed": z.object({ userId: idSchema("user") }),
  "team.settings_changed": z.object({ settings: z.record(z.string(), z.unknown()) }),
  /** Projects are created in the team scope's catalogue and in their own scope; this is the team-side pointer. */
  "team.project_listed": z.object({ projectId: idSchema("project"), name: z.string() }),

  // Project scope
  "project.created": z.object({ teamId: idSchema("team"), name: z.string(), goal: z.string() }),
  "project.updated": z.object({ name: z.string().optional(), goal: z.string().optional() }),
  "project.archived": z.object({}),
  "project.reopened": z.object({}),
  "project.workspace_bound": z.object({ workspace: Workspace }),
  "project.module_installed": z.object({ moduleId: z.string(), version: z.number().int() }),
  "project.module_removed": z.object({ moduleId: z.string() }),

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

  // Team scope — runners, environments, agent sources (F-18, F-22)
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
  const env = EventEnvelopeBase.parse(input);
  const schema = (EventSchemas as Record<string, z.ZodType>)[env.type];
  if (!schema) throw new Error(`unknown event type: ${env.type}`);
  return { ...env, payload: schema.parse(env.payload) } as PactEvent;
}

/** Match an event type against a subscription filter such as "task.*". */
export function matchesType(type: string, patterns: readonly string[] | undefined): boolean {
  if (!patterns || patterns.length === 0) return true;
  return patterns.some((p) => (p.endsWith(".*") ? type.startsWith(p.slice(0, -1)) : p === type));
}
