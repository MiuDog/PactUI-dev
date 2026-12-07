import { z } from "zod";
import { idSchema } from "./ids.js";
import { Actor, Edition, IsoDateTime, OrgRole, Scope, TeamRole } from "./common.js";
import { AcceptanceCriterion, Assignee, Workspace } from "./entities.js";
import { TaskStatus } from "./task-transitions.js";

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
  }),
  "task.updated": z.object({
    taskId: idSchema("task"),
    title: z.string().optional(),
    description: z.string().optional(),
    labels: z.array(z.string()).optional(),
    acceptanceCriteria: z.array(AcceptanceCriterion).optional(),
    rank: z.string().optional(),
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
