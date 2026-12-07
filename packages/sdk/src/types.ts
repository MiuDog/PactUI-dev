import type {
  AssignTaskRequest,
  CreateProjectRequest,
  CreateTaskRequest,
  CreateTeamRequest,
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
