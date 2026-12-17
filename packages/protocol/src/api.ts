import { z } from "zod";
import { idSchema } from "./ids.js";
import { DeploymentProfile, Edition, TeamRole } from "./common.js";
import { AcceptanceCriterion, Assignee, BlockerRef, Org, Project, Task, Team, User, Workspace } from "./entities.js";
import { TaskStatus } from "./task-transitions.js";
import {
  AcpSourceConfig,
  AgentSource,
  AgentSourceAvailability,
  ContentBlock,
  Decision,
  ExecutionEnvironment,
  HarnessRef,
  OllamaSourceConfig,
  Run,
  Runner,
  Transcript,
} from "./agents.js";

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

/** POST /tokens (spec/03 §2.1, F-03 AC-6): personal access token for CLI / SDK; the value is returned once. */
export const CreateTokenRequest = z.object({
  name: z.string().min(1).max(80),
  expiresAt: z.iso.datetime().nullable().optional(),
});
export type CreateTokenRequest = z.infer<typeof CreateTokenRequest>;
export const TokenInfo = z.object({
  id: z.string(),
  name: z.string().nullable(),
  kind: z.enum(["session", "personal"]),
  createdAt: z.string(),
  expiresAt: z.string().nullable(),
  lastUsedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
});
export type TokenInfo = z.infer<typeof TokenInfo>;
export const CreateTokenResponse = z.object({ token: z.string(), info: TokenInfo });
export type CreateTokenResponse = z.infer<typeof CreateTokenResponse>;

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
  blockedBy: z.array(BlockerRef).default([]),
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
  /** Replace the list of blockers (F-07 AC-5). Each must be a task or decision of the same project. */
  blockedBy: z.array(BlockerRef).optional(),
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

/* ---------- runs (spec/03 §2.6) ---------- */

export const CreateRunRequest = z.object({
  /** Omit for passthrough (no loop-layer module, D-0015). */
  harness: HarnessRef.nullable().default(null),
  agentSourceId: z.string(),
  environmentId: z.string().optional(),
  workerId: z.string().optional(),
  taskId: idSchema("task").optional(),
  title: z.string().max(200).optional(),
  input: z.array(ContentBlock).min(1),
});
export type CreateRunRequest = z.input<typeof CreateRunRequest>;

export const PostRunMessageRequest = z.object({ content: z.array(ContentBlock).min(1) });
export type PostRunMessageRequest = z.infer<typeof PostRunMessageRequest>;

export const ListRunsQuery = z.object({
  status: z.string().optional(), // comma-separated RunStatus
  taskId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});

/** D-0020: exchange a personal token for a project-scoped external session token. */
export const CreateSessionTokenRequest = z.object({ name: z.string().min(1).max(80), expiresAt: z.string().optional() });
export const SessionTokenResponse = z.object({ token: z.string(), runId: idSchema("run") });
export type SessionTokenResponse = z.infer<typeof SessionTokenResponse>;

/* ---------- decisions (spec/03 §2.7) ---------- */

export const ResolveDecisionRequest = z.object({ optionId: z.string().optional(), text: z.string().optional() });
export type ResolveDecisionRequest = z.infer<typeof ResolveDecisionRequest>;

/* ---------- agent sources (spec/03 §2.12) ---------- */

export const CreateAgentSourceRequest = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("acp"), name: z.string().min(1).max(80), config: AcpSourceConfig }),
  z.object({ kind: z.literal("ollama"), name: z.string().min(1).max(80), config: OllamaSourceConfig }),
]);
export type CreateAgentSourceRequest = z.input<typeof CreateAgentSourceRequest>;
export const AgentSourceWithStatus = z.object({ source: AgentSource, availability: z.array(AgentSourceAvailability) });
export type AgentSourceWithStatus = z.infer<typeof AgentSourceWithStatus>;

/* ---------- runners & environments (spec/03 §2.14) ---------- */

export const CreatePairingCodeRequest = z.object({ kind: z.enum(["host", "remote"]).default("host") });
export const PairingCodeResponse = z.object({ code: z.string(), expiresAt: z.string() });
export type PairingCodeResponse = z.infer<typeof PairingCodeResponse>;
/** Sent by `pactui runner pair` (no user token; the code is the credential). */
export const PairRunnerRequest = z.object({
  code: z.string(),
  name: z.string().min(1).max(80),
  kind: z.enum(["host", "remote"]).default("host"),
  ephemeral: z.boolean().default(false),
});
export const PairRunnerResponse = z.object({ runnerId: idSchema("runner"), teamId: idSchema("team"), token: z.string() });
export type PairRunnerResponse = z.infer<typeof PairRunnerResponse>;

/* ---------- endpoint map (documentation + SDK generation) ---------- */

export const ENDPOINTS = {
  status: { method: "GET", path: "/status", res: SystemStatus },
  setup: { method: "POST", path: "/setup", req: SetupRequest, res: SessionResponse },
  login: { method: "POST", path: "/auth/login", req: LoginRequest, res: SessionResponse },
  logout: { method: "POST", path: "/auth/logout" },
  me: { method: "GET", path: "/me", res: MeResponse },
  createToken: { method: "POST", path: "/tokens", req: CreateTokenRequest, res: CreateTokenResponse },
  listTokens: { method: "GET", path: "/tokens", res: z.object({ items: z.array(TokenInfo) }) },
  revokeToken: { method: "DELETE", path: "/tokens/{tokenId}" },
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

  // M2 — runs & sessions
  listRuns: { method: "GET", path: "/projects/{projectId}/runs", res: page(Run) },
  createRun: { method: "POST", path: "/projects/{projectId}/runs", req: CreateRunRequest, res: Run },
  getRun: { method: "GET", path: "/runs/{runId}", res: Run },
  postRunMessage: { method: "POST", path: "/runs/{runId}/messages", req: PostRunMessageRequest, res: Run },
  cancelRun: { method: "POST", path: "/runs/{runId}/cancel", res: Run },
  getTranscript: { method: "GET", path: "/runs/{runId}/transcript", res: Transcript },
  createSessionToken: { method: "POST", path: "/projects/{projectId}/session-tokens", req: CreateSessionTokenRequest, res: SessionTokenResponse },
  // M2 — decisions
  listDecisions: { method: "GET", path: "/projects/{projectId}/decisions", res: page(Decision) }, // ?status=open
  getDecision: { method: "GET", path: "/decisions/{decisionId}", res: Decision },
  resolveDecision: { method: "POST", path: "/decisions/{decisionId}/resolve", req: ResolveDecisionRequest, res: Decision },
  // M2 — agent sources
  listAgentSources: { method: "GET", path: "/teams/{teamId}/agent-sources", res: z.object({ items: z.array(AgentSourceWithStatus) }) },
  createAgentSource: { method: "POST", path: "/teams/{teamId}/agent-sources", req: CreateAgentSourceRequest, res: AgentSource },
  deleteAgentSource: { method: "DELETE", path: "/agent-sources/{sourceId}" },
  checkAgentSource: { method: "POST", path: "/agent-sources/{sourceId}/check", res: AgentSourceWithStatus },
  // M2 — runners & environments
  createPairingCode: { method: "POST", path: "/teams/{teamId}/runners/pairing-codes", req: CreatePairingCodeRequest, res: PairingCodeResponse },
  pairRunner: { method: "POST", path: "/runners/pair", req: PairRunnerRequest, res: PairRunnerResponse },
  listRunners: { method: "GET", path: "/teams/{teamId}/runners", res: z.object({ items: z.array(Runner) }) },
  revokeRunner: { method: "POST", path: "/runners/{runnerId}/revoke", res: Runner },
  listEnvironments: { method: "GET", path: "/teams/{teamId}/environments", res: z.object({ items: z.array(ExecutionEnvironment) }) },
  getEnvironment: { method: "GET", path: "/environments/{environmentId}", res: ExecutionEnvironment },
  checkEnvironment: { method: "POST", path: "/environments/{environmentId}/check", res: ExecutionEnvironment },
  bindWorkspace: { method: "PUT", path: "/projects/{projectId}/workspace", req: Workspace, res: Project },
  listHarnesses: { method: "GET", path: "/teams/{teamId}/harnesses" },
} as const;
