import type {
  AdminCreateUserRequest,
  AdminOverview,
  AdminResetPasswordRequest,
  AdminSettings,
  AdminUpdateUserRequest,
  AdminUser,
  AdminWorkspace,
  RegisterRequest,
  UpdateAdminSettingsRequest,
  AgentSource,
  AgentSourceWithStatus,
  CreateAgentSourceRequest,
  CreateRunRequest,
  Decision,
  ExecutionEnvironment,
  PairingCodeResponse,
  PostRunMessageRequest,
  ResolveDecisionRequest,
  Run,
  Runner,
  SessionTokenResponse,
  Transcript,
  Workspace,
  Workdir,
  AddMemberRequest,
  AddInterfaceRequest,
  AttachModuleRequest,
  Collection,
  CoreView,
  CreateDispatchRequest,
  CreateLlmEndpointRequest,
  CreateWorkerRequest,
  CreateWorkspaceRequest,
  Dispatch,
  InstallModuleRequest,
  InvokeActionResponse,
  LlmCheckResponse,
  LlmEndpoint,
  Module,
  ModuleFile,
  ModuleAttachment,
  ModuleInstallation,
  PactRecord,
  PutCoreRequest,
  UpdateDispatchRequest,
  UpdateInstallationRequest,
  UpdateInterfaceRequest,
  UpdateLlmEndpointRequest,
  UpdateWorkerRequest,
  UpdateWorkspaceRequest,
  Worker,
  WorkerBinding,
  WorkspaceContext,
  WorkspaceInterface,
  WorkspaceRole,
  WorkspaceExportManifest,
  AssignTaskRequest,
  CreateProjectRequest,
  CreateTaskRequest,
  CreateTeamRequest,
  CreateTokenRequest,
  CreateTokenResponse,
  TokenInfo,
  ErrorCode,
  LoginRequest,
  MeResponse,
  PactEvent,
  Page,
  Project,
  Scope,
  SessionResponse,
  SetupRequest,
  SystemStatus,
  Task,
  Team,
  TransitionTaskRequest,
  UpdateProjectRequest,
  UpdateTaskRequest,
  UpdateTeamRequest,
} from "@pactui/protocol";

/**
 * The client surface every PactUI front end codes against.
 * `createPactClient` (HTTP + WebSocket) implements it; tests and the catalog may use a mock.
 */
export interface PactClient {
  status(): Promise<SystemStatus>;
  setup(req: SetupRequest): Promise<SessionResponse>;
  login(req: LoginRequest): Promise<SessionResponse>;
  /** Self sign-up while registration is open (`status().registrationOpen`). */
  register(req: RegisterRequest): Promise<SessionResponse>;
  logout(): Promise<void>;
  me(): Promise<MeResponse>;

  /** Personal access tokens for scripts and CLI (F-03 AC-6). The secret is only in the create response. */
  tokens: {
    create(req: CreateTokenRequest): Promise<CreateTokenResponse>;
    list(): Promise<Page<TokenInfo>>;
    revoke(tokenId: string): Promise<void>;
  };

  /** Admin console; every call needs the root account (others get 403). */
  admin: {
    overview(): Promise<AdminOverview>;
    users: {
      list(): Promise<{ items: AdminUser[] }>;
      create(req: AdminCreateUserRequest): Promise<AdminUser>;
      update(userId: string, req: AdminUpdateUserRequest): Promise<AdminUser>;
      resetPassword(userId: string, req: AdminResetPasswordRequest): Promise<AdminUser>;
      revokeSessions(userId: string): Promise<AdminUser>;
    };
    workspaces(): Promise<{ items: AdminWorkspace[] }>;
    settings: {
      get(): Promise<AdminSettings>;
      update(req: UpdateAdminSettingsRequest): Promise<AdminSettings>;
    };
  };

  /* ----- M2.5 (spec/09 §8.7) ----- */

  workspaces: {
    /** Active workspaces by default; pass ["active", "archived"] for all. */
    list(query?: { status?: ("active" | "archived")[] }): Promise<Page<Workspace>>;
    create(req: CreateWorkspaceRequest): Promise<Workspace>;
    get(workspaceId: string): Promise<Workspace>;
    update(workspaceId: string, req: UpdateWorkspaceRequest, opts?: { ifMatch?: number }): Promise<Workspace>;
    archive(workspaceId: string): Promise<Workspace>;
    reopen(workspaceId: string): Promise<Workspace>;
    addMember(workspaceId: string, req: AddMemberRequest | { email: string; role: WorkspaceRole }): Promise<Workspace>;
    changeMemberRole(workspaceId: string, userId: string, role: WorkspaceRole): Promise<Workspace>;
    removeMember(workspaceId: string, userId: string): Promise<Workspace>;
    /** Owner only. The zip comes back as base64 (`download` is a data: URL of it). */
    export(workspaceId: string): Promise<{ manifest: WorkspaceExportManifest; filename: string; packageBase64: string; download: string }>;
    /** Org owner or admin; 409 workspace_exists when the id is taken. */
    import(packageBase64: string): Promise<{ workspaceId: string; eventCount: number }>;
  };

  core: {
    get(workspaceId: string): Promise<CoreView>;
    put(workspaceId: string, req: PutCoreRequest): Promise<CoreView>;
  };

  context: {
    get(workspaceId: string, query?: { projectId?: string; taskId?: string }): Promise<WorkspaceContext>;
  };

  llmEndpoints: {
    list(workspaceId: string): Promise<Page<LlmEndpoint>>;
    create(workspaceId: string, req: CreateLlmEndpointRequest): Promise<LlmEndpoint>;
    get(endpointId: string): Promise<LlmEndpoint>;
    update(endpointId: string, req: UpdateLlmEndpointRequest): Promise<LlmEndpoint>;
    remove(endpointId: string): Promise<void>;
    check(endpointId: string): Promise<LlmCheckResponse>;
  };

  workers: {
    list(workspaceId: string, query?: { projectId?: string; status?: string[] }): Promise<Page<Worker>>;
    create(workspaceId: string, req: CreateWorkerRequest): Promise<Worker>;
    get(workerId: string): Promise<Worker>;
    update(workerId: string, req: UpdateWorkerRequest): Promise<Worker>;
    rebind(workerId: string, binding: WorkerBinding): Promise<Worker>;
    pause(workerId: string): Promise<Worker>;
    resume(workerId: string): Promise<Worker>;
    retire(workerId: string): Promise<Worker>;
    queue(workerId: string): Promise<Page<Dispatch>>;
  };

  dispatches: {
    list(workspaceId: string, query?: { status?: string[]; limit?: number; cursor?: string }): Promise<Page<Dispatch>>;
    listForProject(projectId: string, query?: { status?: string[]; limit?: number; cursor?: string }): Promise<Page<Dispatch>>;
    create(workspaceId: string, req: CreateDispatchRequest): Promise<Dispatch>;
    get(dispatchId: string): Promise<Dispatch>;
    update(dispatchId: string, req: UpdateDispatchRequest): Promise<Dispatch>;
    cancel(dispatchId: string): Promise<Dispatch>;
  };

  modules: {
    /** Upload a packed module (Org owner or admin). */
    publish(packageBase64: string): Promise<Module>;
    /** Org catalogue (latest version of each module unless `all`). */
    catalogue(query?: { origin?: ("builtin" | "uploaded")[] }): Promise<Page<Module>>;
    version(moduleId: string, version: number): Promise<Module>;
    /** One file of the package (an app view's HTML). */
    file(moduleId: string, version: number, path: string): Promise<ModuleFile>;
    installed(workspaceId: string): Promise<Page<ModuleInstallation>>;
    install(workspaceId: string, req: InstallModuleRequest): Promise<ModuleInstallation>;
    updateInstallation(workspaceId: string, moduleId: string, req: UpdateInstallationRequest): Promise<ModuleInstallation>;
    uninstall(workspaceId: string, moduleId: string): Promise<void>;
    attached(projectId: string): Promise<Page<ModuleAttachment>>;
    attach(projectId: string, req: AttachModuleRequest): Promise<ModuleAttachment>;
    updateAttachment(projectId: string, moduleId: string, req: { config: Record<string, unknown> }): Promise<ModuleAttachment>;
    detach(projectId: string, moduleId: string): Promise<void>;
    /** Declared-field reads (spec/09 §6.5a): only the fields the module's grantedReads list. */
    data(workspaceId: string, moduleId: string, source: string, query?: { projectId?: string; sinceSeq?: number; limit?: number; cursor?: string }): Promise<Page<Record<string, unknown>>>;
  };

  interfaces: {
    list(workspaceId: string): Promise<Page<WorkspaceInterface>>;
    add(workspaceId: string, req: AddInterfaceRequest): Promise<WorkspaceInterface>;
    update(interfaceItemId: string, req: UpdateInterfaceRequest): Promise<WorkspaceInterface>;
    remove(interfaceItemId: string): Promise<void>;
  };

  records: {
    collections(scope: { workspaceId: string } | { projectId: string }): Promise<Page<Collection>>;
    list(
      collectionId: string,
      query: { workspaceId: string; scopeId?: string; state?: string; sinceSeq?: number; includeArchived?: boolean; limit?: number; cursor?: string },
    ): Promise<Page<PactRecord>>;
  };

  actions: {
    invoke(actionId: string, req: { scope: { kind: "workspace" | "project"; id: string }; input: unknown }): Promise<InvokeActionResponse>;
  };

  /** @deprecated M2.5: use `workspaces` (kept one version; same data in the old shape). */
  teams: {
    list(): Promise<Page<Team>>;
    create(req: CreateTeamRequest): Promise<Team>;
    get(teamId: string): Promise<Team>;
    update(teamId: string, req: UpdateTeamRequest): Promise<Team>;
  };

  projects: {
    list(workspaceId: string): Promise<Page<Project>>;
    create(workspaceId: string, req: CreateProjectRequest): Promise<Project>;
    get(projectId: string): Promise<Project>;
    update(projectId: string, req: UpdateProjectRequest): Promise<Project>;
    archive(projectId: string): Promise<Project>;
    reopen(projectId: string): Promise<Project>;
    /** PUT /projects/{P}/workdir (W4-A) */
    bindWorkdir(projectId: string, workdir: Workdir): Promise<Project>;
  };

  tasks: {
    list(projectId: string, query?: TaskListQuery): Promise<Page<Task>>;
    create(projectId: string, req: CreateTaskRequest): Promise<Task>;
    get(taskId: string): Promise<Task>;
    update(taskId: string, req: UpdateTaskRequest, opts?: { ifMatch?: number }): Promise<Task>;
    transition(taskId: string, req: TransitionTaskRequest, opts?: { ifMatch?: number }): Promise<Task>;
    assign(taskId: string, req: AssignTaskRequest): Promise<Task>;
    unassign(taskId: string): Promise<Task>;
  };

  /* ----- M2 ----- */

  runs: {
    list(projectId: string, query?: { status?: string[]; taskId?: string; limit?: number; cursor?: string }): Promise<Page<Run>>;
    create(projectId: string, req: CreateRunRequest): Promise<Run>;
    get(runId: string): Promise<Run>;
    postMessage(runId: string, req: PostRunMessageRequest): Promise<Run>;
    cancel(runId: string): Promise<Run>;
    transcript(runId: string): Promise<Transcript>;
    createSessionToken(projectId: string, req: { name: string; expiresAt?: string }): Promise<SessionTokenResponse>;
  };

  decisions: {
    list(projectId: string, query?: { status?: string[]; limit?: number; cursor?: string }): Promise<Page<Decision>>;
    get(decisionId: string): Promise<Decision>;
    resolve(decisionId: string, req: ResolveDecisionRequest): Promise<Decision>;
  };

  agentSources: {
    list(workspaceId: string): Promise<{ items: AgentSourceWithStatus[] }>;
    create(workspaceId: string, req: CreateAgentSourceRequest): Promise<AgentSource>;
    remove(sourceId: string): Promise<void>;
    check(sourceId: string): Promise<AgentSourceWithStatus>;
  };

  runners: {
    createPairingCode(workspaceId: string, req?: { kind?: "host" | "remote" }): Promise<PairingCodeResponse>;
    list(workspaceId: string): Promise<{ items: Runner[] }>;
    revoke(runnerId: string): Promise<Runner>;
  };

  environments: {
    list(workspaceId: string): Promise<{ items: ExecutionEnvironment[] }>;
    get(environmentId: string): Promise<ExecutionEnvironment>;
    check(environmentId: string): Promise<ExecutionEnvironment>;
  };

  realtime: RealtimeClient;
}

export interface TaskListQuery {
  status?: string[];
  assignee?: string;
  label?: string;
  parentId?: string;
  limit?: number;
  cursor?: string;
}

export type ConnectionState = "connecting" | "open" | "closed";

export interface SubscribeOptions {
  afterSeq?: number;
  types?: string[];
  onEvent: (event: PactEvent) => void;
  /** Server asked the client to refetch projections (lag > WS_MAX_REPLAY). */
  onResync?: (reason: string) => void;
  onError?: (error: { code: string; message?: string }) => void;
  /** Streaming agent output (not stored; the merged message arrives later as message.posted). */
  onChunk?: (chunk: { runId: string; sessionId: string; kind: "message" | "thought"; text: string }) => void;
}

export interface RealtimeClient {
  /** Subscribe to a scope. Reconnects automatically and resumes from the last seen seq. Returns unsubscribe. */
  subscribe(scope: Scope, opts: SubscribeOptions): () => void;
  onStateChange(cb: (state: ConnectionState) => void): () => void;
  close(): void;
}

export interface PactClientOptions {
  /** Origin of the server, e.g. "http://localhost:7300". Empty string = same origin. */
  baseUrl: string;
  getToken: () => string | null;
  fetch?: typeof fetch;
  WebSocket?: typeof WebSocket;
}

export class PactApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | string,
    message: string,
    readonly details?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "PactApiError";
  }
}
