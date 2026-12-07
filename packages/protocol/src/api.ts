import { z } from "zod";
import { idSchema } from "./ids.js";
import { DeploymentProfile, Edition, TeamRole } from "./common.js";
import { AcceptanceCriterion, Assignee, Org, Project, Task, Team, User, Workspace } from "./entities.js";
import { TaskStatus } from "./task-transitions.js";

export const API_BASE = "/api/v1";
export const API_VERSION = "1";

/* ---------- errors (spec/03 §1) ---------- */

export const ErrorCode = z.enum([
  "invalid_request",
  "unauthenticated",
  "forbidden",
  "not_found",
  "conflict",
  "invalid_transition",
  "validation_failed",
  "project_archived",
  "rate_limited",
  "setup_required",
  "runner_offline",
  "environment_unavailable",
  "agent_unavailable",
  "internal",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ERROR_STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  invalid_transition: 422,
  validation_failed: 422,
  project_archived: 422,
  rate_limited: 429,
  setup_required: 503,
  runner_offline: 503,
  environment_unavailable: 503,
  agent_unavailable: 503,
  internal: 500,
};

export const ApiError = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
    requestId: z.string(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;

export function page<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}
export type Page<T> = { items: T[]; nextCursor: string | null };

/* ---------- setup & auth ---------- */

export const SystemStatus = z.object({
  version: z.string(),
  apiVersion: z.literal(API_VERSION),
  profile: DeploymentProfile,
  setupRequired: z.boolean(),
});
export type SystemStatus = z.infer<typeof SystemStatus>;

/** POST /setup — first launch only (F-03 AC-1): creates org, owner, first team. */
export const SetupRequest = z.object({
  orgName: z.string().min(1).max(80).default("Personal"),
  edition: Edition.default("personal"),
  email: z.email(),
  displayName: z.string().min(1).max(80),
  password: z.string().min(8).max(200),
  teamName: z.string().min(1).max(80),
});
export type SetupRequest = z.input<typeof SetupRequest>;

export const LoginRequest = z.object({ email: z.email(), password: z.string().min(1) });
export type LoginRequest = z.infer<typeof LoginRequest>;

export const SessionResponse = z.object({ token: z.string(), user: User });
export type SessionResponse = z.infer<typeof SessionResponse>;

export const MeResponse = z.object({ user: User, org: Org, teams: z.array(Team) });
export type MeResponse = z.infer<typeof MeResponse>;

/* ---------- teams ---------- */

export const CreateTeamRequest = z.object({ name: z.string().min(1).max(80) });
export const UpdateTeamRequest = z.object({
  name: z.string().min(1).max(80).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});
export const AddTeamMemberRequest = z.object({ userId: idSchema("user"), role: TeamRole });
export type CreateTeamRequest = z.infer<typeof CreateTeamRequest>;
export type UpdateTeamRequest = z.infer<typeof UpdateTeamRequest>;

/* ---------- projects ---------- */

export const CreateProjectRequest = z.object({
  name: z.string().min(1).max(80),
  goal: z.string().default(""),
  workspace: Workspace.optional(),
});
export const UpdateProjectRequest = z.object({
  name: z.string().min(1).max(80).optional(),
  goal: z.string().optional(),
});
export type CreateProjectRequest = z.input<typeof CreateProjectRequest>;
export type UpdateProjectRequest = z.infer<typeof UpdateProjectRequest>;

/* ---------- tasks ---------- */

export const CreateTaskRequest = z.object({
  title: z.string().min(1).max(200),
  description: z.string().default(""),
  acceptanceCriteria: z.array(z.object({ text: z.string().min(1) })).default([]),
  status: TaskStatus.default("todo"),
  parentId: idSchema("task").nullable().default(null),
  labels: z.array(z.string()).default([]),
  assignee: Assignee.nullable().default(null),
});
export type CreateTaskRequest = z.input<typeof CreateTaskRequest>;

/** PATCH /tasks/{id} — cannot change status (use /transition). */
export const UpdateTaskRequest = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  labels: z.array(z.string()).optional(),
  acceptanceCriteria: z.array(AcceptanceCriterion).optional(),
  /** Move within a column: place after/before another task. */
  rank: z.string().optional(),
});
export type UpdateTaskRequest = z.infer<typeof UpdateTaskRequest>;

export const TransitionTaskRequest = z.object({
  to: TaskStatus,
  reason: z.string().optional(),
  /** Optional new rank in the target column (board drag-and-drop). */
  rank: z.string().optional(),
});
export type TransitionTaskRequest = z.infer<typeof TransitionTaskRequest>;

export const AssignTaskRequest = Assignee;
export type AssignTaskRequest = z.infer<typeof AssignTaskRequest>;

export const ListTasksQuery = z.object({
  status: z.string().optional(), // comma-separated TaskStatus
  assignee: z.string().optional(),
  label: z.string().optional(),
  parentId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});

/* ---------- endpoint map (documentation + SDK generation) ---------- */

export const ENDPOINTS = {
  status: { method: "GET", path: "/status", res: SystemStatus },
  setup: { method: "POST", path: "/setup", req: SetupRequest, res: SessionResponse },
  login: { method: "POST", path: "/auth/login", req: LoginRequest, res: SessionResponse },
  logout: { method: "POST", path: "/auth/logout" },
  me: { method: "GET", path: "/me", res: MeResponse },
  listTeams: { method: "GET", path: "/teams", res: page(Team) },
  createTeam: { method: "POST", path: "/teams", req: CreateTeamRequest, res: Team },
  getTeam: { method: "GET", path: "/teams/{teamId}", res: Team },
  updateTeam: { method: "PATCH", path: "/teams/{teamId}", req: UpdateTeamRequest, res: Team },
  listProjects: { method: "GET", path: "/teams/{teamId}/projects", res: page(Project) },
  createProject: { method: "POST", path: "/teams/{teamId}/projects", req: CreateProjectRequest, res: Project },
  getProject: { method: "GET", path: "/projects/{projectId}", res: Project },
  updateProject: { method: "PATCH", path: "/projects/{projectId}", req: UpdateProjectRequest, res: Project },
  archiveProject: { method: "POST", path: "/projects/{projectId}/archive", res: Project },
  reopenProject: { method: "POST", path: "/projects/{projectId}/reopen", res: Project },
  listTasks: { method: "GET", path: "/projects/{projectId}/tasks", res: page(Task) },
  createTask: { method: "POST", path: "/projects/{projectId}/tasks", req: CreateTaskRequest, res: Task },
  getTask: { method: "GET", path: "/tasks/{taskId}", res: Task },
  updateTask: { method: "PATCH", path: "/tasks/{taskId}", req: UpdateTaskRequest, res: Task },
  transitionTask: { method: "POST", path: "/tasks/{taskId}/transition", req: TransitionTaskRequest, res: Task },
  assignTask: { method: "POST", path: "/tasks/{taskId}/assign", req: AssignTaskRequest, res: Task },
  unassignTask: { method: "POST", path: "/tasks/{taskId}/unassign", res: Task },
  listEvents: { method: "GET", path: "/events" }, // ?scope=project:prj_..&afterSeq=&limit=
} as const;
