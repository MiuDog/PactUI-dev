import type {
  AgentSource,
  Decision,
  DecisionStatus,
  ExecutionEnvironment,
  Org,
  PactEvent,
  Project,
  Run,
  Runner,
  RunStatus,
  Task,
  TaskStatus,
  Workspace,
  WorkspaceRole,
  Collection,
  Dispatch,
  DispatchStatus,
  LlmEndpoint,
  Module,
  ModuleAttachment,
  ModuleInstallation,
  PactRecord,
  Worker,
  WorkspaceInterface,
  TranscriptEntry,
  User,
} from "@pactui/protocol";

/**
 * Storage abstraction (spec/02 §6). SQLite is the only implementation for now; the interface is
 * async so a PostgreSQL implementation can be added without touching callers.
 *
 * All writes happen inside `Storage.transaction`, which is serialised (one writer at a time).
 * Stores reachable from `Storage` directly are read-only views on committed data.
 */
export interface Storage {
  readonly events: EventStore;
  readonly projections: ProjectionStore;
  readonly auth: AuthStore;
  transaction<T>(fn: (tx: StorageTx) => Promise<T>): Promise<T>;
  /** Liveness probe for /readyz. */
  ping(): Promise<void>;
  close(): Promise<void>;
  /** True after a schema migration that dropped projections; the app rebuilds them on start (spec/09 §7.14). */
  readonly needsRebuild?: boolean;
}

export interface StorageTx {
  readonly events: EventStore;
  readonly projections: ProjectionStore;
  readonly auth: AuthStore;
}

export interface EventStore {
  /** Last seq of the scope, 0 when empty. */
  headSeq(scopeId: string): Promise<number>;
  /** Append one already-sequenced event. Must fail on duplicate (scope_id, seq). */
  append(event: PactEvent): Promise<void>;
  /** Events of one scope with seq > afterSeq, ascending, at most `limit`. */
  readScope(scopeId: string, afterSeq: number, limit: number, types?: readonly string[]): Promise<PactEvent[]>;
  /** All events in global append order, in batches (projection rebuild). */
  readAll(batchSize?: number): AsyncIterable<PactEvent>;
}

export interface PageRequest {
  limit: number;
  cursor?: string | undefined;
}
export interface PageResult<T> {
  items: T[];
  nextCursor: string | null;
}

export interface TaskFilter {
  status?: TaskStatus[] | undefined;
  /** Assignee id, or "none" for unassigned. */
  assignee?: string | undefined;
  label?: string | undefined;
  /** Parent task id, or "none" for top-level tasks. */
  parentId?: string | undefined;
}

export interface RunFilter {
  status?: RunStatus[] | undefined;
  taskId?: string | undefined;
}

/** Read models derived from events. Everything here must be rebuildable from the event log. */
export interface ProjectionStore {
  getOrg(id: string): Promise<Org | null>;
  /** The single org (solo / team profiles). */
  getDefaultOrg(): Promise<Org | null>;
  putOrg(org: Org): Promise<void>;

  getUser(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  putUser(user: User): Promise<void>;
  /** Every account of an org, ordered by id (admin console). */
  listUsers(orgId: string): Promise<User[]>;

  getWorkspace(id: string): Promise<Workspace | null>;
  putWorkspace(workspace: Workspace): Promise<void>;
  /** Workspaces the user is a member of, ordered by id. */
  listWorkspacesForUser(userId: string, page: PageRequest): Promise<PageResult<Workspace>>;
  getMemberRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null>;
  /** Every workspace (startup backfill of built-in modules and default workers). */
  listAllWorkspaces(): Promise<Workspace[]>;

  getProject(id: string): Promise<Project | null>;
  putProject(project: Project): Promise<void>;
  listProjects(workspaceId: string, page: PageRequest): Promise<PageResult<Project>>;

  getTask(id: string): Promise<Task | null>;
  putTask(task: Task): Promise<void>;
  listTasks(projectId: string, filter: TaskFilter, page: PageRequest): Promise<PageResult<Task>>;
  maxTaskNumber(projectId: string): Promise<number>;
  /** Tasks of a project whose blockedBy contains this reference (F-07 AC-5). */
  listTasksBlockedBy(projectId: string, ref: { kind: "task" | "decision"; id: string }): Promise<Task[]>;
  /** Highest rank in a board column, null when the column is empty. */
  maxRank(projectId: string, status: TaskStatus): Promise<string | null>;

  /* ----- M2: runs, transcript, decisions, tool allow-list ----- */
  getRun(id: string): Promise<Run | null>;
  putRun(run: Run): Promise<void>;
  /** Newest first. */
  listRuns(projectId: string, filter: RunFilter, page: PageRequest): Promise<PageResult<Run>>;
  /** Runs in any project with one of these statuses (restart sweep, scheduler). */
  listRunsByStatus(statuses: readonly RunStatus[]): Promise<Run[]>;

  getTranscriptEntry(runId: string, key: string): Promise<TranscriptEntry | null>;
  /** Upsert. `seq` orders entries; updating an existing key keeps the seq it was created with. */
  putTranscriptEntry(runId: string, key: string, seq: number, entry: TranscriptEntry): Promise<void>;
  listTranscript(runId: string): Promise<TranscriptEntry[]>;

  getDecision(id: string): Promise<Decision | null>;
  putDecision(decision: Decision): Promise<void>;
  /** Oldest first (F-09 AC-6). */
  listDecisions(projectId: string, filter: { status?: DecisionStatus[] | undefined; runId?: string | undefined }, page: PageRequest): Promise<PageResult<Decision>>;

  /** Open decisions in any project whose expiresAt is at or before `now` (F-09 AC-5). */
  listExpiredDecisions(now: string): Promise<Decision[]>;

  addToolAllowance(projectId: string, toolKey: string, workerId: string | null): Promise<void>;
  /** True when allowed for the whole project or for this worker. */
  isToolAllowed(projectId: string, toolKey: string, workerId: string | null): Promise<boolean>;

  /* ----- M2: runners, environments, agent sources (workspace scope) ----- */
  getRunner(id: string): Promise<Runner | null>;
  putRunner(runner: Runner): Promise<void>;
  listRunners(workspaceId: string): Promise<Runner[]>;

  getEnvironment(id: string): Promise<ExecutionEnvironment | null>;
  putEnvironment(env: ExecutionEnvironment): Promise<void>;
  deleteEnvironment(id: string): Promise<void>;
  listEnvironments(workspaceId: string): Promise<ExecutionEnvironment[]>;
  findEnvironment(runnerId: string, envKey: string): Promise<ExecutionEnvironment | null>;

  getAgentSource(id: string): Promise<AgentSource | null>;
  putAgentSource(source: AgentSource): Promise<void>;
  deleteAgentSource(id: string): Promise<void>;
  listAgentSources(workspaceId: string): Promise<AgentSource[]>;

  /* ----- M2.5: LLM endpoints ----- */
  getLlmEndpoint(id: string): Promise<LlmEndpoint | null>;
  putLlmEndpoint(e: LlmEndpoint): Promise<void>;
  deleteLlmEndpoint(id: string): Promise<void>;
  listLlmEndpoints(workspaceId: string): Promise<LlmEndpoint[]>;

  /* ----- M2.5: module catalogue, installations, attachments, rail ----- */
  getModule(id: string, version?: number): Promise<Module | null>;
  putModule(m: Module): Promise<void>;
  listModules(origin?: Module["origin"][]): Promise<Module[]>;
  getInstallation(workspaceId: string, moduleId: string): Promise<ModuleInstallation | null>;
  putInstallation(i: ModuleInstallation): Promise<void>;
  deleteInstallation(workspaceId: string, moduleId: string): Promise<void>;
  listInstallations(workspaceId: string): Promise<ModuleInstallation[]>;
  getAttachment(projectId: string, moduleId: string): Promise<ModuleAttachment | null>;
  putAttachment(a: ModuleAttachment): Promise<void>;
  listAttachments(projectId: string): Promise<ModuleAttachment[]>;
  /** Attachments of one module across a workspace's projects. */
  listAttachmentsOfModule(workspaceId: string, moduleId: string): Promise<ModuleAttachment[]>;
  getInterface(id: string): Promise<WorkspaceInterface | null>;
  putInterface(i: WorkspaceInterface): Promise<void>;
  deleteInterface(id: string): Promise<void>;
  /** Rail order (rank ascending). */
  listInterfaces(workspaceId: string): Promise<WorkspaceInterface[]>;

  /* ----- M2.5: collections & records ----- */
  getCollection(workspaceId: string, id: string): Promise<Collection | null>;
  putCollection(c: Collection): Promise<void>;
  listCollections(workspaceId: string, scope?: Collection["scope"]): Promise<Collection[]>;
  getRecord(id: string): Promise<PactRecord | null>;
  putRecord(r: PactRecord): Promise<void>;
  /** Records of one collection; `scopeIds` restricts to these workspaces/projects. Ordered by seq then id. */
  listRecords(
    workspaceId: string,
    collectionId: string,
    filter: { scopeIds?: string[] | undefined; state?: string | undefined; sinceSeq?: number | undefined; includeArchived?: boolean | undefined },
    page: PageRequest,
  ): Promise<PageResult<PactRecord>>;
  /** Unique-key lookup (e.g. sop task_state by taskId). */
  findRecordBy(workspaceId: string, collectionId: string, scopeId: string, field: string, value: unknown): Promise<PactRecord | null>;

  /* ----- M2.5: workers & dispatches ----- */
  getWorker(id: string): Promise<Worker | null>;
  putWorker(w: Worker): Promise<void>;
  listWorkers(workspaceId: string, filter?: { projectId?: string | undefined; status?: string[] | undefined }): Promise<Worker[]>;
  getDispatch(id: string): Promise<Dispatch | null>;
  putDispatch(d: Dispatch): Promise<void>;
  listDispatches(
    filter: { workspaceId?: string; projectId?: string; workerId?: string; status?: DispatchStatus[] | undefined },
    page: PageRequest,
  ): Promise<PageResult<Dispatch>>;
  /** A worker's queued dispatches in FIFO order (queuedAt, id). */
  listQueue(workerId: string): Promise<Dispatch[]>;
  /** Dispatches whose run is this one (at most one). */
  findDispatchByRun(runId: string): Promise<Dispatch | null>;

  /** Drop every projection row (rebuild). */
  clear(): Promise<void>;
  /** Deterministic dump of all projection rows, for rebuild equality checks. */
  dump(): Promise<Record<string, unknown[]>>;
}

export interface AccessTokenRecord {
  id: string;
  userId: string;
  kind: "session" | "personal";
  name: string | null;
  createdAt: string;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface IdempotencyRecord {
  status: number;
  body: string;
  createdAt: string;
}

/** Secrets and server-side bookkeeping. Not projections: never rebuilt from events. */
export interface AuthStore {
  setPasswordHash(userId: string, hash: string): Promise<void>;
  getPasswordHash(userId: string): Promise<string | null>;

  insertToken(record: AccessTokenRecord & { tokenHash: string }): Promise<void>;
  findTokenByHash(tokenHash: string): Promise<AccessTokenRecord | null>;
  touchToken(id: string, lastUsedAt: string, expiresAt: string | null): Promise<void>;
  revokeToken(id: string, at: string): Promise<void>;
  /** Revokes every live token (session and personal) of a user; returns how many. */
  revokeUserTokens(userId: string, at: string): Promise<number>;
  /** A user's tokens of one kind, newest first (hash never returned). */
  listTokens(userId: string, kind: AccessTokenRecord["kind"]): Promise<AccessTokenRecord[]>;
  getToken(id: string): Promise<AccessTokenRecord | null>;

  /* ----- M2 credentials (hashes only) ----- */
  insertPairingCode(rec: PairingCodeRecord): Promise<void>;
  /** Marks an unused, unexpired code as used and returns it; null otherwise (single use, F-22 AC-1). */
  consumePairingCode(codeHash: string, now: string): Promise<PairingCodeRecord | null>;
  insertRunnerCredential(rec: RunnerCredentialRecord): Promise<void>;
  findRunnerCredential(tokenHash: string): Promise<RunnerCredentialRecord | null>;
  revokeRunnerCredential(runnerId: string, at: string): Promise<void>;
  insertRunToken(rec: RunTokenRecord): Promise<void>;
  findRunToken(tokenHash: string): Promise<RunTokenRecord | null>;
  revokeRunTokens(runId: string, at: string): Promise<void>;

  getIdempotency(userId: string, key: string, route: string): Promise<IdempotencyRecord | null>;
  putIdempotency(userId: string, key: string, route: string, rec: IdempotencyRecord): Promise<void>;
  pruneIdempotency(olderThan: string): Promise<void>;
}

export interface PairingCodeRecord {
  codeHash: string;
  workspaceId: string;
  kind: "host" | "remote";
  createdBy: string;
  expiresAt: string;
  usedAt: string | null;
}

export interface RunnerCredentialRecord {
  runnerId: string;
  tokenHash: string;
  workspaceId: string;
  createdAt: string;
  revokedAt: string | null;
}

/** Run token (spec/04 §2.3) or external session token (D-0020). */
export interface RunTokenRecord {
  tokenHash: string;
  runId: string;
  projectId: string;
  kind: "run" | "external_session";
  name: string | null;
  userId: string | null;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}
