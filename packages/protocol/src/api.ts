import { z } from "zod";
import { idSchema } from "./ids.js";
import { AssignableOrgRole, DeploymentProfile, Edition, UserStatus, WorkspaceRole } from "./common.js";
import { AcceptanceCriterion, Assignee, BlockerRef, CriterionLevel, Org, Project, Task, Team, User, Workdir, Workspace } from "./entities.js";
import {
  Capability,
  Collection,
  CoreView,
  Dispatch,
  FieldRead,
  KeyRef,
  LlmEndpoint,
  LlmProvider,
  Module,
  ModuleAttachment,
  ModuleInstallation,
  PactRecord,
  Worker,
  WorkerBinding,
  WorkerStatus,
  WorkspaceInterface,
} from "./workspace.js";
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
  // M2.5 (spec/09 §8.8)
  "capability_not_granted",
  "field_not_readable",
  "module_not_attached",
  "core_missing",
  "module_dependency_missing",
  "module_disabled",
  "dispatch_started",
  "task_already_assigned",
  "worker_unavailable",
  "workspace_exists",
  "in_use",
  // W5-B
  "llm_failed",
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
  capability_not_granted: 403,
  field_not_readable: 422,
  module_not_attached: 409,
  core_missing: 422,
  module_dependency_missing: 422,
  module_disabled: 422,
  dispatch_started: 409,
  task_already_assigned: 409,
  worker_unavailable: 422,
  workspace_exists: 409,
  in_use: 422,
  llm_failed: 502,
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
  /** Whether POST /auth/register accepts new accounts (root turns it on or off). */
  registrationOpen: z.boolean().default(true),
});
export type SystemStatus = z.infer<typeof SystemStatus>;

/** POST /setup — first launch only (F-03 AC-1): creates org, owner, first team. */
export const SetupRequest = z.object({
  orgName: z.string().min(1).max(80).default("Personal"),
  edition: Edition.default("personal"),
  email: z.email(),
  displayName: z.string().min(1).max(80),
  password: z.string().min(8).max(200),
  /** First workspace's name. `teamName` is the pre-M2.5 spelling, still accepted. */
  workspaceName: z.string().min(1).max(80).optional(),
  teamName: z.string().min(1).max(80).optional(),
});
export type SetupRequest = z.input<typeof SetupRequest>;

export const LoginRequest = z.object({ email: z.email(), password: z.string().min(1) });
export type LoginRequest = z.infer<typeof LoginRequest>;

export const SessionResponse = z.object({ token: z.string(), user: User });
export type SessionResponse = z.infer<typeof SessionResponse>;

/** POST /auth/register — self sign-up while registration is open; joins the org as `member` with a personal workspace. */
export const RegisterRequest = z.object({
  email: z.email(),
  displayName: z.string().trim().min(1).max(80),
  password: z.string().min(8).max(200),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

/* ---------- admin console (root only) ---------- */

/** Server controls kept in org settings. */
export const AdminSettings = z.object({
  registrationOpen: z.boolean(),
  /** Create a personal workspace for every self-registered account. */
  registrationCreatesWorkspace: z.boolean(),
});
export type AdminSettings = z.infer<typeof AdminSettings>;
export const UpdateAdminSettingsRequest = AdminSettings.partial();
export type UpdateAdminSettingsRequest = z.infer<typeof UpdateAdminSettingsRequest>;

export const AdminUser = User.extend({
  workspaceCount: z.number().int().nonnegative(),
  activeSessions: z.number().int().nonnegative(),
  lastSeenAt: z.string().nullable(),
});
export type AdminUser = z.infer<typeof AdminUser>;

export const AdminWorkspace = z.object({
  id: idSchema("workspace"),
  name: z.string(),
  status: z.string(),
  memberCount: z.number().int().nonnegative(),
  projectCount: z.number().int().nonnegative(),
  owners: z.array(z.object({ id: idSchema("user"), displayName: z.string(), email: z.string() })),
  createdAt: z.string(),
});
export type AdminWorkspace = z.infer<typeof AdminWorkspace>;

export const AdminOverview = z.object({
  org: Org,
  server: z.object({ version: z.string(), profile: DeploymentProfile, startedAt: z.string() }),
  counts: z.object({
    users: z.number().int(),
    activeUsers: z.number().int(),
    disabledUsers: z.number().int(),
    workspaces: z.number().int(),
    projects: z.number().int(),
  }),
  settings: AdminSettings,
});
export type AdminOverview = z.infer<typeof AdminOverview>;

export const AdminCreateUserRequest = RegisterRequest.extend({
  orgRole: AssignableOrgRole.default("member"),
  createWorkspace: z.boolean().default(true),
});
export type AdminCreateUserRequest = z.input<typeof AdminCreateUserRequest>;

export const AdminUpdateUserRequest = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    orgRole: AssignableOrgRole.optional(),
    status: UserStatus.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "nothing to update" });
export type AdminUpdateUserRequest = z.infer<typeof AdminUpdateUserRequest>;

export const AdminResetPasswordRequest = z.object({ password: z.string().min(8).max(200) });
export type AdminResetPasswordRequest = z.infer<typeof AdminResetPasswordRequest>;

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

/** `teams` is the pre-M2.5 shape of `workspaces`, kept for one version. */
export const MeResponse = z.object({ user: User, org: Org, workspaces: z.array(Workspace), teams: z.array(Team) });
export type MeResponse = z.infer<typeof MeResponse>;

/* ---------- workspaces (spec/09 §8.1) ---------- */

export const CreateWorkspaceRequest = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  icon: z.string().max(8).nullable().default(null),
  templateId: z.string().optional(),
});
export type CreateWorkspaceRequest = z.input<typeof CreateWorkspaceRequest>;
export const UpdateWorkspaceRequest = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(500).optional(),
  icon: z.string().max(8).nullable().optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});
export type UpdateWorkspaceRequest = z.infer<typeof UpdateWorkspaceRequest>;
export const AddMemberRequest = z.object({ userId: idSchema("user"), role: WorkspaceRole });
export type AddMemberRequest = z.infer<typeof AddMemberRequest>;
export const UpdateMemberRequest = z.object({ role: WorkspaceRole });

/** PUT /workspaces/{W}/core — references only. The default worker is changed by rebinding it. */
export const PutCoreRequest = z.object({
  llmEndpointId: idSchema("llmEndpoint").nullable(),
  agentSourceIds: z.array(idSchema("agentSource")),
  defaultEnvironmentId: idSchema("environment").nullable(),
});
export type PutCoreRequest = z.infer<typeof PutCoreRequest>;

export const CreateLlmEndpointRequest = z.object({
  name: z.string().min(1).max(80),
  provider: LlmProvider,
  model: z.string().min(1).max(120),
  baseUrl: z.string().nullable().default(null),
  keyRef: KeyRef.nullable().default(null),
  options: z.object({ temperature: z.number().optional(), maxTokens: z.number().int().positive().optional() }).default({}),
  environmentId: idSchema("environment").nullable().default(null),
});
export type CreateLlmEndpointRequest = z.input<typeof CreateLlmEndpointRequest>;
export const UpdateLlmEndpointRequest = CreateLlmEndpointRequest.partial().omit({ provider: true });
export type UpdateLlmEndpointRequest = z.input<typeof UpdateLlmEndpointRequest>;
export const LlmCheckResponse = z.object({
  status: z.enum(["ok", "error"]),
  latencyMs: z.number().nullable(),
  error: z.string().nullable(),
  keyPresent: z.boolean(),
});
export type LlmCheckResponse = z.infer<typeof LlmCheckResponse>;

/* ---------- LLM completion (W5-B) ---------- */

export const LlmMessage = z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(200_000) });
export type LlmMessage = z.infer<typeof LlmMessage>;
/** POST /llm-endpoints/{id}/complete, POST /workspaces/{W}/llm/complete, and `ctx.llm.complete` in module code. */
export const LlmCompleteRequest = z.object({
  system: z.string().max(200_000).optional(),
  messages: z.array(LlmMessage).min(1).max(200),
  /** Defaults to the endpoint's `options.maxTokens`, else 1024. */
  maxTokens: z.number().int().min(1).max(32_000).optional(),
  /** Defaults to the endpoint's `options.temperature`. */
  temperature: z.number().min(0).max(2).optional(),
});
export type LlmCompleteRequest = z.input<typeof LlmCompleteRequest>;
export const LlmCompleteResponse = z.object({
  text: z.string(),
  stopReason: z.string().nullable(),
  usage: z.object({ inputTokens: z.number().int().nullable(), outputTokens: z.number().int().nullable() }),
  endpointId: idSchema("llmEndpoint"),
  provider: LlmProvider,
  model: z.string(),
  latencyMs: z.number().int().nonnegative(),
});
export type LlmCompleteResponse = z.infer<typeof LlmCompleteResponse>;

/** GET /workspaces/{W}/context — same shape as MCP pactui_get_context (§8.5). */
export const WorkspaceContext = z.object({
  workspace: z.object({ id: idSchema("workspace"), name: z.string() }),
  core: CoreView,
  project: Project.nullable(),
  modules: z.array(z.object({ id: z.string(), version: z.number().int() })),
  workdir: Workdir.nullable(),
  task: Task.nullable(),
  decisions: z.array(z.record(z.string(), z.unknown())),
});
export type WorkspaceContext = z.infer<typeof WorkspaceContext>;

/* ---------- workers & dispatches (§7.6a, §7.6b) ---------- */

export const CreateWorkerRequest = z.object({
  name: z.string().min(1).max(40),
  responsibility: z.string().max(4000).default(""),
  binding: WorkerBinding,
  projectId: idSchema("project").nullable().default(null),
});
export type CreateWorkerRequest = z.input<typeof CreateWorkerRequest>;
export const UpdateWorkerRequest = z.object({ name: z.string().min(1).max(40).optional(), responsibility: z.string().max(4000).optional() });
export type UpdateWorkerRequest = z.infer<typeof UpdateWorkerRequest>;
export const ListWorkersQuery = z.object({ projectId: z.string().optional(), status: z.string().optional() });

export const CreateDispatchRequest = z.object({
  projectId: idSchema("project"),
  workerId: idSchema("worker").optional(),
  taskId: idSchema("task").optional(),
  input: z.array(z.any()).min(1),
  notBefore: z.iso.datetime().nullable().optional(),
  /** A module may attach its own record id; the server fills the rest of `origin`. */
  recordId: z.string().optional(),
});
export type CreateDispatchRequest = z.input<typeof CreateDispatchRequest>;
export const UpdateDispatchRequest = z.object({
  workerId: idSchema("worker").optional(),
  input: z.array(z.any()).min(1).optional(),
  notBefore: z.iso.datetime().nullable().optional(),
});
export type UpdateDispatchRequest = z.input<typeof UpdateDispatchRequest>;

/* ---------- modules (§6.4, §8.1) ---------- */

export const InstallModuleRequest = z.object({
  moduleId: z.string(),
  version: z.number().int().positive().optional(),
  grantedCapabilities: z.array(Capability).default([]),
  grantedReads: z.array(FieldRead).default([]),
  config: z.record(z.string(), z.unknown()).default({}),
});
export type InstallModuleRequest = z.input<typeof InstallModuleRequest>;
export const UpdateInstallationRequest = z.object({
  version: z.number().int().positive().optional(),
  status: z.enum(["enabled", "disabled"]).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  grantedCapabilities: z.array(Capability).optional(),
  grantedReads: z.array(FieldRead).optional(),
});
export type UpdateInstallationRequest = z.infer<typeof UpdateInstallationRequest>;
export const AttachModuleRequest = z.object({ moduleId: z.string(), config: z.record(z.string(), z.unknown()).default({}) });
export type AttachModuleRequest = z.input<typeof AttachModuleRequest>;
export const AddInterfaceRequest = z.object({ moduleId: z.string(), interfaceId: z.string(), after: z.string().optional() });
export type AddInterfaceRequest = z.infer<typeof AddInterfaceRequest>;
export const UpdateInterfaceRequest = z.object({
  label: z.string().max(12).nullable().optional(),
  before: z.string().optional(),
  after: z.string().optional(),
});
export type UpdateInterfaceRequest = z.infer<typeof UpdateInterfaceRequest>;
export const InvokeActionRequest = z.object({
  scope: z.object({ kind: z.enum(["workspace", "project"]), id: z.string() }),
  input: z.unknown(),
});
export type InvokeActionRequest = z.infer<typeof InvokeActionRequest>;
export const InvokeActionResponse = z.object({ result: z.unknown(), events: z.array(z.string()) });
export type InvokeActionResponse = z.infer<typeof InvokeActionResponse>;
export const ListRecordsQuery = z.object({
  scopeId: z.string().optional(),
  state: z.string().optional(),
  sinceSeq: z.coerce.number().int().nonnegative().optional(),
  includeArchived: z.coerce.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  cursor: z.string().optional(),
});
/** `GET /modules/{moduleId}/versions/{version}/files?path=` (UI layer apps, D-0031). */
export const ModuleFileQuery = z.object({ path: z.string().min(1).max(200) });
export type ModuleFileQuery = z.infer<typeof ModuleFileQuery>;
/** One file of a module package: text files as UTF-8, anything else as base64. */
export const ModuleFile = z.object({
  moduleId: z.string(),
  version: z.number().int().positive(),
  path: z.string(),
  contentType: z.string(),
  encoding: z.enum(["utf8", "base64"]),
  size: z.number().int().nonnegative(),
  content: z.string(),
});
export type ModuleFile = z.infer<typeof ModuleFile>;

export const ModuleDataQuery = z.object({
  projectId: z.string().optional(),
  sinceSeq: z.coerce.number().int().nonnegative().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  cursor: z.string().optional(),
});

/* ---------- teams (pre-M2.5 aliases, one version) ---------- */

export const CreateTeamRequest = z.object({ name: z.string().min(1).max(80) });
export const UpdateTeamRequest = z.object({
  name: z.string().min(1).max(80).optional(),
  settings: z.record(z.string(), z.unknown()).optional(),
});
export const AddTeamMemberRequest = AddMemberRequest;
export type CreateTeamRequest = z.infer<typeof CreateTeamRequest>;
export type UpdateTeamRequest = z.infer<typeof UpdateTeamRequest>;

/* ---------- projects ---------- */

export const CreateProjectRequest = z.object({
  name: z.string().min(1).max(80),
  goal: z.string().default(""),
  workdir: Workdir.optional(),
  /** @deprecated pre-M2.5 name of `workdir` */
  workspace: Workdir.optional(),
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
  acceptanceCriteria: z.array(z.object({ text: z.string().min(1), level: CriterionLevel.optional() })).default([]),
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
export const PairRunnerResponse = z.object({
  runnerId: idSchema("runner"),
  workspaceId: idSchema("workspace"),
  /** @deprecated same as workspaceId */
  teamId: idSchema("workspace"),
  token: z.string(),
});
export type PairRunnerResponse = z.infer<typeof PairRunnerResponse>;

/* ---------- endpoint map (documentation + SDK generation) ---------- */

export const ENDPOINTS = {
  status: { method: "GET", path: "/status", res: SystemStatus },
  setup: { method: "POST", path: "/setup", req: SetupRequest, res: SessionResponse },
  login: { method: "POST", path: "/auth/login", req: LoginRequest, res: SessionResponse },
  register: { method: "POST", path: "/auth/register", req: RegisterRequest, res: SessionResponse },
  // Admin console (root only)
  adminOverview: { method: "GET", path: "/admin/overview", res: AdminOverview },
  adminListUsers: { method: "GET", path: "/admin/users", res: z.object({ items: z.array(AdminUser) }) },
  adminCreateUser: { method: "POST", path: "/admin/users", req: AdminCreateUserRequest, res: AdminUser },
  adminUpdateUser: { method: "PATCH", path: "/admin/users/{userId}", req: AdminUpdateUserRequest, res: AdminUser },
  adminResetPassword: { method: "POST", path: "/admin/users/{userId}/password", req: AdminResetPasswordRequest, res: AdminUser },
  adminRevokeSessions: { method: "POST", path: "/admin/users/{userId}/revoke-sessions", res: AdminUser },
  adminListWorkspaces: { method: "GET", path: "/admin/workspaces", res: z.object({ items: z.array(AdminWorkspace) }) },
  adminGetSettings: { method: "GET", path: "/admin/settings", res: AdminSettings },
  adminUpdateSettings: { method: "PATCH", path: "/admin/settings", req: UpdateAdminSettingsRequest, res: AdminSettings },
  logout: { method: "POST", path: "/auth/logout" },
  me: { method: "GET", path: "/me", res: MeResponse },
  createToken: { method: "POST", path: "/tokens", req: CreateTokenRequest, res: CreateTokenResponse },
  listTokens: { method: "GET", path: "/tokens", res: z.object({ items: z.array(TokenInfo) }) },
  revokeToken: { method: "DELETE", path: "/tokens/{tokenId}" },
  // M2.5 — workspaces & core
  listWorkspaces: { method: "GET", path: "/workspaces", res: page(Workspace) },
  createWorkspace: { method: "POST", path: "/workspaces", req: CreateWorkspaceRequest, res: Workspace },
  getWorkspace: { method: "GET", path: "/workspaces/{workspaceId}", res: Workspace },
  updateWorkspace: { method: "PATCH", path: "/workspaces/{workspaceId}", req: UpdateWorkspaceRequest, res: Workspace },
  archiveWorkspace: { method: "POST", path: "/workspaces/{workspaceId}/archive", res: Workspace },
  reopenWorkspace: { method: "POST", path: "/workspaces/{workspaceId}/reopen", res: Workspace },
  addMember: { method: "POST", path: "/workspaces/{workspaceId}/members", req: AddMemberRequest, res: Workspace },
  updateMember: { method: "PATCH", path: "/workspaces/{workspaceId}/members/{userId}", req: UpdateMemberRequest, res: Workspace },
  removeMember: { method: "DELETE", path: "/workspaces/{workspaceId}/members/{userId}", res: Workspace },
  getCore: { method: "GET", path: "/workspaces/{workspaceId}/core", res: CoreView },
  putCore: { method: "PUT", path: "/workspaces/{workspaceId}/core", req: PutCoreRequest, res: CoreView },
  getContext: { method: "GET", path: "/workspaces/{workspaceId}/context", res: WorkspaceContext },
  listLlmEndpoints: { method: "GET", path: "/workspaces/{workspaceId}/llm-endpoints", res: page(LlmEndpoint) },
  createLlmEndpoint: { method: "POST", path: "/workspaces/{workspaceId}/llm-endpoints", req: CreateLlmEndpointRequest, res: LlmEndpoint },
  getLlmEndpoint: { method: "GET", path: "/llm-endpoints/{endpointId}", res: LlmEndpoint },
  updateLlmEndpoint: { method: "PATCH", path: "/llm-endpoints/{endpointId}", req: UpdateLlmEndpointRequest, res: LlmEndpoint },
  deleteLlmEndpoint: { method: "DELETE", path: "/llm-endpoints/{endpointId}" },
  checkLlmEndpoint: { method: "POST", path: "/llm-endpoints/{endpointId}/check", res: LlmCheckResponse },
  completeLlm: { method: "POST", path: "/llm-endpoints/{endpointId}/complete", req: LlmCompleteRequest, res: LlmCompleteResponse },
  completeWorkspaceLlm: { method: "POST", path: "/workspaces/{workspaceId}/llm/complete", req: LlmCompleteRequest, res: LlmCompleteResponse },
  // M2.5 — workers & dispatches
  listWorkers: { method: "GET", path: "/workspaces/{workspaceId}/workers", res: page(Worker) },
  createWorker: { method: "POST", path: "/workspaces/{workspaceId}/workers", req: CreateWorkerRequest, res: Worker },
  getWorker: { method: "GET", path: "/workers/{workerId}", res: Worker },
  updateWorker: { method: "PATCH", path: "/workers/{workerId}", req: UpdateWorkerRequest, res: Worker },
  rebindWorker: { method: "POST", path: "/workers/{workerId}/rebind", req: WorkerBinding, res: Worker },
  pauseWorker: { method: "POST", path: "/workers/{workerId}/pause", res: Worker },
  resumeWorker: { method: "POST", path: "/workers/{workerId}/resume", res: Worker },
  retireWorker: { method: "POST", path: "/workers/{workerId}/retire", res: Worker },
  workerQueue: { method: "GET", path: "/workers/{workerId}/queue", res: page(Dispatch) },
  listDispatches: { method: "GET", path: "/workspaces/{workspaceId}/dispatches", res: page(Dispatch) },
  createDispatch: { method: "POST", path: "/workspaces/{workspaceId}/dispatches", req: CreateDispatchRequest, res: Dispatch },
  listProjectDispatches: { method: "GET", path: "/projects/{projectId}/dispatches", res: page(Dispatch) },
  getDispatch: { method: "GET", path: "/dispatches/{dispatchId}", res: Dispatch },
  updateDispatch: { method: "PATCH", path: "/dispatches/{dispatchId}", req: UpdateDispatchRequest, res: Dispatch },
  cancelDispatch: { method: "POST", path: "/dispatches/{dispatchId}/cancel", res: Dispatch },
  // M2.5 — modules, rail, collections, actions
  listModules: { method: "GET", path: "/modules", res: page(Module) },
  getModuleVersion: { method: "GET", path: "/modules/{moduleId}/versions/{version}", res: Module },
  getModuleFile: { method: "GET", path: "/modules/{moduleId}/versions/{version}/files", res: ModuleFile },
  publishModule: { method: "POST", path: "/modules", res: Module },
  listInstallations: { method: "GET", path: "/workspaces/{workspaceId}/modules", res: page(ModuleInstallation) },
  installModule: { method: "POST", path: "/workspaces/{workspaceId}/modules", req: InstallModuleRequest, res: ModuleInstallation },
  updateInstallation: { method: "PATCH", path: "/workspaces/{workspaceId}/modules/{moduleId}", req: UpdateInstallationRequest, res: ModuleInstallation },
  uninstallModule: { method: "DELETE", path: "/workspaces/{workspaceId}/modules/{moduleId}" },
  moduleData: { method: "GET", path: "/workspaces/{workspaceId}/modules/{moduleId}/data/{source}" },
  listAttachments: { method: "GET", path: "/projects/{projectId}/modules", res: page(ModuleAttachment) },
  attachModule: { method: "POST", path: "/projects/{projectId}/modules", req: AttachModuleRequest, res: ModuleAttachment },
  updateAttachment: { method: "PATCH", path: "/projects/{projectId}/modules/{moduleId}", res: ModuleAttachment },
  detachModule: { method: "DELETE", path: "/projects/{projectId}/modules/{moduleId}" },
  listInterfaces: { method: "GET", path: "/workspaces/{workspaceId}/interfaces", res: page(WorkspaceInterface) },
  addInterface: { method: "POST", path: "/workspaces/{workspaceId}/interfaces", req: AddInterfaceRequest, res: WorkspaceInterface },
  updateInterface: { method: "PATCH", path: "/workspace-interfaces/{interfaceItemId}", req: UpdateInterfaceRequest, res: WorkspaceInterface },
  removeInterface: { method: "DELETE", path: "/workspace-interfaces/{interfaceItemId}" },
  listWorkspaceCollections: { method: "GET", path: "/workspaces/{workspaceId}/collections", res: page(Collection) },
  listProjectCollections: { method: "GET", path: "/projects/{projectId}/collections", res: page(Collection) },
  listRecords: { method: "GET", path: "/collections/{collectionId}/records", res: page(PactRecord) },
  invokeAction: { method: "POST", path: "/actions/{actionId}/invoke", req: InvokeActionRequest, res: InvokeActionResponse },
  exportWorkspace: { method: "POST", path: "/workspaces/{workspaceId}/export" },
  importWorkspace: { method: "POST", path: "/workspaces/import" },
  listWorkspaceProjects: { method: "GET", path: "/workspaces/{workspaceId}/projects", res: page(Project) },
  createWorkspaceProject: { method: "POST", path: "/workspaces/{workspaceId}/projects", req: CreateProjectRequest, res: Project },
  bindWorkdir: { method: "PUT", path: "/projects/{projectId}/workdir", req: Workdir, res: Project },

  // pre-M2.5 aliases (one version)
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
  bindWorkspace: { method: "PUT", path: "/projects/{projectId}/workspace", req: Workdir, res: Project },
  listHarnesses: { method: "GET", path: "/teams/{teamId}/harnesses" },
} as const;
