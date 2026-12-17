import { z } from "zod";
import { idSchema } from "./ids.js";
import { Edition, IsoDateTime, OrgRole, ProjectRole, TeamRole } from "./common.js";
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

export const TeamMember = z.object({ userId: idSchema("user"), role: TeamRole });
export type TeamMember = z.infer<typeof TeamMember>;

export const Team = z.object({
  id: idSchema("team"),
  orgId: idSchema("org"),
  name: z.string().min(1).max(80),
  members: z.array(TeamMember),
  settings: z.record(z.string(), z.unknown()).default({}),
  ...Meta,
});
export type Team = z.infer<typeof Team>;

export const ProjectStatus = z.enum(["active", "archived"]);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

export const Workspace = z.object({
  environmentId: z.string(),
  rootPath: z.string(),
  mode: z.enum(["directory", "worktree"]),
  branch: z.string().optional(),
  isolation: z.enum(["project", "run"]).default("project"),
});
export type Workspace = z.infer<typeof Workspace>;

export const Project = z.object({
  id: idSchema("project"),
  teamId: idSchema("team"),
  name: z.string().min(1).max(80),
  goal: z.string().default(""),
  status: ProjectStatus,
  workspace: Workspace.nullable(),
  members: z.array(z.object({ userId: idSchema("user"), role: ProjectRole })).default([]),
  /** Installed harness modules (D-0015). New projects start empty. */
  modules: z.array(z.object({ id: z.string(), version: z.number().int() })).default([]),
  ...Meta,
});
export type Project = z.infer<typeof Project>;

export const Assignee = z.object({ kind: z.enum(["user", "worker"]), id: z.string() });
export type Assignee = z.infer<typeof Assignee>;

export const AcceptanceCriterion = z.object({ id: z.string(), text: z.string().min(1), met: z.boolean() });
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
