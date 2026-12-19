import { z } from "zod";
import { idSchema } from "./ids.js";
import { Edition, IsoDateTime, OrgRole, ProjectRole, UserStatus, WorkspaceRole } from "./common.js";
import { TaskStatus } from "./task-transitions.js";

/** Fields every projection carries (spec/02 §4). `version` = seq of the entity's last event in its scope. */
const Meta = {
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  version: z.number().int().nonnegative(),
};

export const User = z.object({
  id: idSchema("user"),
  orgId: idSchema("org"),
  email: z.email(),
  displayName: z.string().min(1).max(80),
  orgRole: OrgRole,
  /** Disabled accounts cannot sign in and every token they hold stops working. Older rows lack it (= active). */
  status: UserStatus.default("active"),
  ...Meta,
});
export type User = z.infer<typeof User>;

export const Org = z.object({
  id: idSchema("org"),
  name: z.string().min(1).max(80),
  edition: Edition,
  settings: z.record(z.string(), z.unknown()).default({}),
  ...Meta,
});
export type Org = z.infer<typeof Org>;

export const WorkspaceMember = z.object({ userId: idSchema("user"), role: WorkspaceRole });
export type WorkspaceMember = z.infer<typeof WorkspaceMember>;
/** @deprecated */
export const TeamMember = WorkspaceMember;
export type TeamMember = WorkspaceMember;

/** Shared abilities of a workspace (spec/09 §7.3, D-0026). References only. */
export const CoreCapabilities = z.object({
  llmEndpointId: idSchema("llmEndpoint").nullable(),
  /** Agent sources work can be dispatched to; order = default priority. */
  agentSourceIds: z.array(idSchema("agentSource")),
  defaultEnvironmentId: idSchema("environment").nullable(),
  /** The default executor (W11-A): created with the workspace; cannot be retired. */
  defaultWorkerId: idSchema("worker").nullable(),
});
export type CoreCapabilities = z.infer<typeof CoreCapabilities>;
export const EMPTY_CORE: CoreCapabilities = { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null, defaultWorkerId: null };

export const WorkspaceStatus = z.enum(["active", "archived"]);
export type WorkspaceStatus = z.infer<typeof WorkspaceStatus>;

/** Top-level scope (spec/09 §7.2, W1-A): replaces Team. */
export const Workspace = z.object({
  id: idSchema("workspace"),
  orgId: idSchema("org"),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  /** Emoji or 1–2 characters shown on the switcher. */
  icon: z.string().max(8).nullable().default(null),
  status: WorkspaceStatus,
  members: z.array(WorkspaceMember),
  core: CoreCapabilities,
  settings: z.record(z.string(), z.unknown()).default({}),
  templateRef: z.object({ templateId: z.string(), version: z.number().int() }).nullable().default(null),
  ...Meta,
});
export type Workspace = z.infer<typeof Workspace>;

/**
 * @deprecated The pre-M2.5 Team shape, still served by `/teams/...` for one version (spec/09 §9.1).
 */
export const Team = z.object({
  id: idSchema("workspace"),
  orgId: idSchema("org"),
  name: z.string().min(1).max(80),
  members: z.array(WorkspaceMember),
  settings: z.record(z.string(), z.unknown()).default({}),
  ...Meta,
});
export type Team = z.infer<typeof Team>;

export function teamView(w: Workspace): Team {
  return { id: w.id, orgId: w.orgId, name: w.name, members: w.members, settings: w.settings, createdAt: w.createdAt, updatedAt: w.updatedAt, version: w.version };
}

export const ProjectStatus = z.enum(["active", "archived"]);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

/** Where a project's runs execute (W4-A: formerly the project's `workspace` field). */
export const Workdir = z.object({
  environmentId: z.string(),
  rootPath: z.string(),
  mode: z.enum(["directory", "worktree"]),
  branch: z.string().optional(),
  isolation: z.enum(["project", "run"]).default("project"),
});
export type Workdir = z.infer<typeof Workdir>;

export const Project = z.object({
  id: idSchema("project"),
  workspaceId: idSchema("workspace"),
  name: z.string().min(1).max(80),
  goal: z.string().default(""),
  status: ProjectStatus,
  workdir: Workdir.nullable(),
  members: z.array(z.object({ userId: idSchema("user"), role: ProjectRole })).default([]),
  /** Attached modules (read-only projection of ModuleAttachment, spec/09 §7.6). */
  modules: z.array(z.object({ id: z.string(), version: z.number().int() })).default([]),
  ...Meta,
});
export type Project = z.infer<typeof Project>;

export const Assignee = z.object({ kind: z.enum(["user", "worker"]), id: z.string() });
export type Assignee = z.infer<typeof Assignee>;

/** How a criterion is verified (spec/09 §7.10). Core semantics, not a module field. */
export const CriterionLevel = z.enum(["deterministic", "statistical", "judgement", "manual"]);
export type CriterionLevel = z.infer<typeof CriterionLevel>;

export const AcceptanceCriterion = z.object({
  id: z.string(),
  text: z.string().min(1),
  met: z.boolean(),
  level: CriterionLevel.default("manual"),
  /** Link or summary of the verification result. */
  evidence: z.string().nullable().default(null),
});
export type AcceptanceCriterion = z.infer<typeof AcceptanceCriterion>;

/** Something a task waits on (F-07 AC-5): resolving it puts a `blocked` task back to `in_progress`. */
export const BlockerRef = z.object({ kind: z.enum(["task", "decision"]), id: z.string() });
export type BlockerRef = z.infer<typeof BlockerRef>;

export const Task = z.object({
  id: idSchema("task"),
  projectId: idSchema("project"),
  /** Human-friendly per-project number shown on cards (#12). */
  number: z.number().int().positive(),
  title: z.string().min(1).max(200),
  description: z.string().default(""),
  acceptanceCriteria: z.array(AcceptanceCriterion).default([]),
  status: TaskStatus,
  assignee: Assignee.nullable(),
  parentId: idSchema("task").nullable(),
  labels: z.array(z.string()).default([]),
  /** Fractional ordering key within a board column. */
  rank: z.string(),
  blockedBy: z.array(BlockerRef).default([]),
  /** Subtask progress (F-07 AC-3): children not cancelled, and those done. Derived; does not bump `version`. */
  subtasks: z.object({ done: z.number().int().nonnegative(), total: z.number().int().nonnegative() }).default({ done: 0, total: 0 }),
  ...Meta,
});
export type Task = z.infer<typeof Task>;
