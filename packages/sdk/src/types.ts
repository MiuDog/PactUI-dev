import type {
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
  logout(): Promise<void>;
  me(): Promise<MeResponse>;

  /** Personal access tokens for scripts and CLI (F-03 AC-6). The secret is only in the create response. */
  tokens: {
    create(req: CreateTokenRequest): Promise<CreateTokenResponse>;
    list(): Promise<Page<TokenInfo>>;
    revoke(tokenId: string): Promise<void>;
  };

  teams: {
    list(): Promise<Page<Team>>;
    create(req: CreateTeamRequest): Promise<Team>;
    get(teamId: string): Promise<Team>;
    update(teamId: string, req: UpdateTeamRequest): Promise<Team>;
  };

  projects: {
    list(teamId: string): Promise<Page<Project>>;
    create(teamId: string, req: CreateProjectRequest): Promise<Project>;
    get(projectId: string): Promise<Project>;
    update(projectId: string, req: UpdateProjectRequest): Promise<Project>;
    archive(projectId: string): Promise<Project>;
    reopen(projectId: string): Promise<Project>;
    /** PUT /projects/{P}/workspace */
    bindWorkspace(projectId: string, workspace: Workspace): Promise<Project>;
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
    list(teamId: string): Promise<{ items: AgentSourceWithStatus[] }>;
    create(teamId: string, req: CreateAgentSourceRequest): Promise<AgentSource>;
    remove(sourceId: string): Promise<void>;
    check(sourceId: string): Promise<AgentSourceWithStatus>;
  };

  runners: {
    createPairingCode(teamId: string, req?: { kind?: "host" | "remote" }): Promise<PairingCodeResponse>;
    list(teamId: string): Promise<{ items: Runner[] }>;
    revoke(runnerId: string): Promise<Runner>;
  };

  environments: {
    list(teamId: string): Promise<{ items: ExecutionEnvironment[] }>;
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
