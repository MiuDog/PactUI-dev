import type { Org, PactEvent, Project, Task, TaskStatus, Team, TeamRole, User } from "@pactui/protocol";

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

/** Read models derived from events. Everything here must be rebuildable from the event log. */
export interface ProjectionStore {
  getOrg(id: string): Promise<Org | null>;
  /** The single org (solo / team profiles). */
  getDefaultOrg(): Promise<Org | null>;
  putOrg(org: Org): Promise<void>;

  getUser(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  putUser(user: User): Promise<void>;

  getTeam(id: string): Promise<Team | null>;
  putTeam(team: Team): Promise<void>;
  /** Teams the user is a member of, ordered by id. */
  listTeamsForUser(userId: string, page: PageRequest): Promise<PageResult<Team>>;
  getMemberRole(teamId: string, userId: string): Promise<TeamRole | null>;

  getProject(id: string): Promise<Project | null>;
  putProject(project: Project): Promise<void>;
  listProjects(teamId: string, page: PageRequest): Promise<PageResult<Project>>;

  getTask(id: string): Promise<Task | null>;
  putTask(task: Task): Promise<void>;
  listTasks(projectId: string, filter: TaskFilter, page: PageRequest): Promise<PageResult<Task>>;
  maxTaskNumber(projectId: string): Promise<number>;
  /** Highest rank in a board column, null when the column is empty. */
  maxRank(projectId: string, status: TaskStatus): Promise<string | null>;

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

  getIdempotency(userId: string, key: string, route: string): Promise<IdempotencyRecord | null>;
  putIdempotency(userId: string, key: string, route: string, rec: IdempotencyRecord): Promise<void>;
  pruneIdempotency(olderThan: string): Promise<void>;
}
