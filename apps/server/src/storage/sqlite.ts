import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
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
  Team,
  TeamRole,
  TranscriptEntry,
  User,
} from "@pactui/protocol";
import type {
  AccessTokenRecord,
  AuthStore,
  EventStore,
  IdempotencyRecord,
  PageRequest,
  PageResult,
  PairingCodeRecord,
  ProjectionStore,
  RunFilter,
  RunTokenRecord,
  RunnerCredentialRecord,
  Storage,
  StorageTx,
  TaskFilter,
} from "./types.js";

type DB = Database.Database;

/** Ordered schema migrations; index + 1 = PRAGMA user_version after applying. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE events (
    scope_id       TEXT    NOT NULL,
    seq            INTEGER NOT NULL,
    position       INTEGER NOT NULL UNIQUE,
    id             TEXT    NOT NULL UNIQUE,
    scope_kind     TEXT    NOT NULL,
    type           TEXT    NOT NULL,
    schema_version INTEGER NOT NULL,
    occurred_at    TEXT    NOT NULL,
    actor          TEXT    NOT NULL,
    causation_id   TEXT,
    correlation_id TEXT,
    payload        TEXT    NOT NULL,
    PRIMARY KEY (scope_id, seq)
  ) WITHOUT ROWID;

  -- Projections (rebuildable from events).
  CREATE TABLE orgs (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE users (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL UNIQUE, data TEXT NOT NULL
  );
  CREATE TABLE teams (id TEXT PRIMARY KEY, org_id TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE team_members (
    team_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL,
    PRIMARY KEY (team_id, user_id)
  );
  CREATE INDEX team_members_user ON team_members (user_id);
  CREATE TABLE projects (
    id TEXT PRIMARY KEY, team_id TEXT NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL
  );
  CREATE INDEX projects_team ON projects (team_id, id);
  CREATE TABLE tasks (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, number INTEGER NOT NULL, status TEXT NOT NULL,
    rank TEXT NOT NULL, assignee_id TEXT, parent_id TEXT, data TEXT NOT NULL,
    UNIQUE (project_id, number)
  );
  CREATE INDEX tasks_project_rank ON tasks (project_id, rank, id);
  CREATE INDEX tasks_project_status ON tasks (project_id, status, rank);

  -- Secrets / bookkeeping (not projections).
  CREATE TABLE credentials (user_id TEXT PRIMARY KEY, password_hash TEXT NOT NULL);
  CREATE TABLE access_tokens (
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT, created_at TEXT NOT NULL, expires_at TEXT, last_used_at TEXT, revoked_at TEXT
  );
  CREATE TABLE idempotency_keys (
    user_id TEXT NOT NULL, key TEXT NOT NULL, route TEXT NOT NULL,
    status INTEGER NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, key, route)
  );
  `,
  // M2: runs, transcripts, decisions, runners, environments, agent sources.
  `
  CREATE TABLE runs (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, status TEXT NOT NULL, task_id TEXT, data TEXT NOT NULL
  );
  CREATE INDEX runs_project ON runs (project_id, id);
  CREATE INDEX runs_status ON runs (status);
  CREATE TABLE transcript_entries (
    run_id TEXT NOT NULL, entry_key TEXT NOT NULL, seq INTEGER NOT NULL, data TEXT NOT NULL,
    PRIMARY KEY (run_id, entry_key)
  );
  CREATE INDEX transcript_order ON transcript_entries (run_id, seq);
  CREATE TABLE decisions (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, run_id TEXT, status TEXT NOT NULL, data TEXT NOT NULL
  );
  CREATE INDEX decisions_project ON decisions (project_id, status, id);
  CREATE TABLE tool_allowances (
    project_id TEXT NOT NULL, tool_key TEXT NOT NULL, worker_id TEXT NOT NULL,
    PRIMARY KEY (project_id, tool_key, worker_id)
  );
  CREATE TABLE runners (id TEXT PRIMARY KEY, team_id TEXT NOT NULL, data TEXT NOT NULL);
  CREATE TABLE environments (
    id TEXT PRIMARY KEY, team_id TEXT NOT NULL, runner_id TEXT NOT NULL, env_key TEXT NOT NULL, data TEXT NOT NULL
  );
  CREATE INDEX environments_runner ON environments (runner_id, env_key);
  CREATE TABLE agent_sources (id TEXT PRIMARY KEY, team_id TEXT NOT NULL, data TEXT NOT NULL);

  -- Credentials (hashes only; not projections).
  CREATE TABLE pairing_codes (
    code_hash TEXT PRIMARY KEY, team_id TEXT NOT NULL, kind TEXT NOT NULL, created_by TEXT NOT NULL,
    expires_at TEXT NOT NULL, used_at TEXT
  );
  CREATE TABLE runner_credentials (
    runner_id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, team_id TEXT NOT NULL,
    created_at TEXT NOT NULL, revoked_at TEXT
  );
  CREATE TABLE run_tokens (
    token_hash TEXT PRIMARY KEY, run_id TEXT NOT NULL, project_id TEXT NOT NULL, kind TEXT NOT NULL,
    name TEXT, user_id TEXT, created_at TEXT NOT NULL, expires_at TEXT, revoked_at TEXT
  );
  CREATE INDEX run_tokens_run ON run_tokens (run_id);
  `,
];

const PROJECTION_TABLES = [
  "orgs",
  "users",
  "teams",
  "team_members",
  "projects",
  "tasks",
  "runs",
  "transcript_entries",
  "decisions",
  "tool_allowances",
  "runners",
  "environments",
  "agent_sources",
] as const;

const DUMP_ORDER: Partial<Record<(typeof PROJECTION_TABLES)[number], string>> = {
  team_members: "team_id, user_id",
  transcript_entries: "run_id, entry_key",
  tool_allowances: "project_id, tool_key, worker_id",
};

function migrate(db: DB): void {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]!);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

function openDb(file: string, readonly = false): DB {
  const db = new Database(file, readonly ? { readonly: true, fileMustExist: true } : {});
  db.pragma("busy_timeout = 5000");
  if (!readonly) {
    db.pragma("journal_mode = WAL");
    // Durability: an acknowledged write survives a crash (spec/07 §1).
    db.pragma("synchronous = FULL");
  }
  db.pragma("foreign_keys = ON");
  return db;
}

const encodeCursor = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
function decodeCursor<T>(c: string | undefined): T | null {
  if (!c) return null;
  try {
    return JSON.parse(Buffer.from(c, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

interface EventRow {
  scope_id: string;
  seq: number;
  position: number;
  id: string;
  scope_kind: string;
  type: string;
  schema_version: number;
  occurred_at: string;
  actor: string;
  causation_id: string | null;
  correlation_id: string | null;
  payload: string;
}

function rowToEvent(r: EventRow): PactEvent {
  return {
    id: r.id,
    type: r.type,
    schemaVersion: r.schema_version,
    scope: { kind: r.scope_kind, id: r.scope_id },
    seq: r.seq,
    occurredAt: r.occurred_at,
    actor: JSON.parse(r.actor),
    causationId: r.causation_id,
    correlationId: r.correlation_id,
    payload: JSON.parse(r.payload),
  } as PactEvent;
}

const parse = <T>(row: { data: string } | undefined): T | null => (row ? (JSON.parse(row.data) as T) : null);

/* ---------------- stores bound to one connection ---------------- */

class SqliteEventStore implements EventStore {
  constructor(private readonly db: DB) {}

  async headSeq(scopeId: string): Promise<number> {
    const r = this.db.prepare("SELECT MAX(seq) AS s FROM events WHERE scope_id = ?").get(scopeId) as { s: number | null };
    return r.s ?? 0;
  }

  async append(e: PactEvent): Promise<void> {
    const pos = (this.db.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM events").get() as { p: number }).p;
    this.db
      .prepare(
        `INSERT INTO events (scope_id, seq, position, id, scope_kind, type, schema_version, occurred_at, actor,
           causation_id, correlation_id, payload)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        e.scope.id,
        e.seq,
        pos,
        e.id,
        e.scope.kind,
        e.type,
        e.schemaVersion,
        e.occurredAt,
        JSON.stringify(e.actor),
        e.causationId ?? null,
        e.correlationId ?? null,
        JSON.stringify(e.payload),
      );
  }

  async readScope(scopeId: string, afterSeq: number, limit: number, types?: readonly string[]): Promise<PactEvent[]> {
    let sql = "SELECT * FROM events WHERE scope_id = ? AND seq > ?";
    const params: unknown[] = [scopeId, afterSeq];
    if (types && types.length > 0) {
      const clauses: string[] = [];
      for (const t of types) {
        if (t.endsWith(".*")) {
          clauses.push("type LIKE ? ESCAPE '\\'");
          params.push(t.slice(0, -1).replace(/[\\%_]/g, (m) => `\\${m}`) + "%");
        } else {
          clauses.push("type = ?");
          params.push(t);
        }
      }
      sql += ` AND (${clauses.join(" OR ")})`;
    }
    sql += " ORDER BY seq LIMIT ?";
    params.push(limit);
    return (this.db.prepare(sql).all(...params) as EventRow[]).map(rowToEvent);
  }

  async *readAll(batchSize = 1000): AsyncIterable<PactEvent> {
    let after = 0;
    const stmt = this.db.prepare("SELECT * FROM events WHERE position > ? ORDER BY position LIMIT ?");
    for (;;) {
      const rows = stmt.all(after, batchSize) as EventRow[];
      if (rows.length === 0) return;
      for (const r of rows) yield rowToEvent(r);
      after = rows[rows.length - 1]!.position;
    }
  }
}

class SqliteProjectionStore implements ProjectionStore {
  constructor(private readonly db: DB) {}

  async getOrg(id: string) {
    return parse<Org>(this.db.prepare("SELECT data FROM orgs WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async getDefaultOrg() {
    return parse<Org>(this.db.prepare("SELECT data FROM orgs ORDER BY id LIMIT 1").get() as { data: string } | undefined);
  }
  async putOrg(org: Org) {
    this.db.prepare("INSERT OR REPLACE INTO orgs (id, data) VALUES (?, ?)").run(org.id, JSON.stringify(org));
  }

  async getUser(id: string) {
    return parse<User>(this.db.prepare("SELECT data FROM users WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async getUserByEmail(email: string) {
    return parse<User>(
      this.db.prepare("SELECT data FROM users WHERE email = ?").get(email.toLowerCase()) as { data: string } | undefined,
    );
  }
  async putUser(user: User) {
    this.db
      .prepare("INSERT OR REPLACE INTO users (id, org_id, email, data) VALUES (?, ?, ?, ?)")
      .run(user.id, user.orgId, user.email.toLowerCase(), JSON.stringify(user));
  }

  async getTeam(id: string) {
    return parse<Team>(this.db.prepare("SELECT data FROM teams WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putTeam(team: Team) {
    this.db.prepare("INSERT OR REPLACE INTO teams (id, org_id, data) VALUES (?, ?, ?)").run(team.id, team.orgId, JSON.stringify(team));
    // Keep the membership index in sync with the embedded member list.
    this.db.prepare("DELETE FROM team_members WHERE team_id = ?").run(team.id);
    const ins = this.db.prepare("INSERT INTO team_members (team_id, user_id, role) VALUES (?, ?, ?)");
    for (const m of team.members) ins.run(team.id, m.userId, m.role);
  }
  async listTeamsForUser(userId: string, page: PageRequest): Promise<PageResult<Team>> {
    const after = decodeCursor<string>(page.cursor) ?? "";
    const rows = this.db
      .prepare(
        `SELECT t.id, t.data FROM teams t JOIN team_members m ON m.team_id = t.id
         WHERE m.user_id = ? AND t.id > ? ORDER BY t.id LIMIT ?`,
      )
      .all(userId, after, page.limit + 1) as { id: string; data: string }[];
    return this.toPage(rows, page.limit, (r) => r.id);
  }
  async getMemberRole(teamId: string, userId: string) {
    const r = this.db.prepare("SELECT role FROM team_members WHERE team_id = ? AND user_id = ?").get(teamId, userId) as
      | { role: TeamRole }
      | undefined;
    return r?.role ?? null;
  }

  async getProject(id: string) {
    return parse<Project>(this.db.prepare("SELECT data FROM projects WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putProject(p: Project) {
    this.db
      .prepare("INSERT OR REPLACE INTO projects (id, team_id, status, data) VALUES (?, ?, ?, ?)")
      .run(p.id, p.teamId, p.status, JSON.stringify(p));
  }
  async listProjects(teamId: string, page: PageRequest): Promise<PageResult<Project>> {
    const after = decodeCursor<string>(page.cursor) ?? "";
    const rows = this.db
      .prepare("SELECT id, data FROM projects WHERE team_id = ? AND id > ? ORDER BY id LIMIT ?")
      .all(teamId, after, page.limit + 1) as { id: string; data: string }[];
    return this.toPage(rows, page.limit, (r) => r.id);
  }

  async getTask(id: string) {
    return parse<Task>(this.db.prepare("SELECT data FROM tasks WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putTask(t: Task) {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO tasks (id, project_id, number, status, rank, assignee_id, parent_id, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(t.id, t.projectId, t.number, t.status, t.rank, t.assignee?.id ?? null, t.parentId, JSON.stringify(t));
  }
  async listTasks(projectId: string, f: TaskFilter, page: PageRequest): Promise<PageResult<Task>> {
    const where = ["project_id = ?"];
    const params: unknown[] = [projectId];
    if (f.status && f.status.length > 0) {
      where.push(`status IN (${f.status.map(() => "?").join(",")})`);
      params.push(...f.status);
    }
    if (f.assignee) {
      if (f.assignee === "none") where.push("assignee_id IS NULL");
      else {
        where.push("assignee_id = ?");
        params.push(f.assignee);
      }
    }
    if (f.parentId) {
      if (f.parentId === "none") where.push("parent_id IS NULL");
      else {
        where.push("parent_id = ?");
        params.push(f.parentId);
      }
    }
    if (f.label) {
      where.push("EXISTS (SELECT 1 FROM json_each(tasks.data, '$.labels') WHERE value = ?)");
      params.push(f.label);
    }
    const cur = decodeCursor<[string, string]>(page.cursor);
    if (cur) {
      where.push("(rank, id) > (?, ?)");
      params.push(cur[0], cur[1]);
    }
    const rows = this.db
      .prepare(`SELECT id, rank, data FROM tasks WHERE ${where.join(" AND ")} ORDER BY rank, id LIMIT ?`)
      .all(...params, page.limit + 1) as { id: string; rank: string; data: string }[];
    return this.toPage(rows, page.limit, (r) => [r.rank, r.id]);
  }
  async listTasksBlockedBy(projectId: string, ref: { kind: "task" | "decision"; id: string }) {
    const rows = this.db
      .prepare(
        `SELECT data FROM tasks WHERE project_id = ? AND EXISTS (
           SELECT 1 FROM json_each(tasks.data, '$.blockedBy') b
           WHERE json_extract(b.value, '$.kind') = ? AND json_extract(b.value, '$.id') = ?)
         ORDER BY rank, id`,
      )
      .all(projectId, ref.kind, ref.id) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Task);
  }
  async maxTaskNumber(projectId: string) {
    const r = this.db.prepare("SELECT MAX(number) AS n FROM tasks WHERE project_id = ?").get(projectId) as { n: number | null };
    return r.n ?? 0;
  }
  async maxRank(projectId: string, status: TaskStatus) {
    const r = this.db.prepare("SELECT MAX(rank) AS r FROM tasks WHERE project_id = ? AND status = ?").get(projectId, status) as {
      r: string | null;
    };
    return r.r;
  }

  /* ----- runs ----- */

  async getRun(id: string) {
    return parse<Run>(this.db.prepare("SELECT data FROM runs WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putRun(r: Run) {
    this.db
      .prepare("INSERT OR REPLACE INTO runs (id, project_id, status, task_id, data) VALUES (?, ?, ?, ?, ?)")
      .run(r.id, r.projectId, r.status, r.taskId, JSON.stringify(r));
  }
  async listRuns(projectId: string, f: RunFilter, page: PageRequest): Promise<PageResult<Run>> {
    const where = ["project_id = ?"];
    const params: unknown[] = [projectId];
    if (f.status && f.status.length > 0) {
      where.push(`status IN (${f.status.map(() => "?").join(",")})`);
      params.push(...f.status);
    }
    if (f.taskId) {
      where.push("task_id = ?");
      params.push(f.taskId);
    }
    const before = decodeCursor<string>(page.cursor);
    if (before) {
      where.push("id < ?");
      params.push(before);
    }
    const rows = this.db
      .prepare(`SELECT id, data FROM runs WHERE ${where.join(" AND ")} ORDER BY id DESC LIMIT ?`)
      .all(...params, page.limit + 1) as { id: string; data: string }[];
    return this.toPage(rows, page.limit, (r) => r.id);
  }
  async listRunsByStatus(statuses: readonly RunStatus[]) {
    if (statuses.length === 0) return [];
    const rows = this.db
      .prepare(`SELECT data FROM runs WHERE status IN (${statuses.map(() => "?").join(",")}) ORDER BY id`)
      .all(...statuses) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Run);
  }

  async getTranscriptEntry(runId: string, key: string) {
    return parse<TranscriptEntry>(
      this.db.prepare("SELECT data FROM transcript_entries WHERE run_id = ? AND entry_key = ?").get(runId, key) as
        | { data: string }
        | undefined,
    );
  }
  async putTranscriptEntry(runId: string, key: string, seq: number, entry: TranscriptEntry) {
    this.db
      .prepare(
        `INSERT INTO transcript_entries (run_id, entry_key, seq, data) VALUES (?, ?, ?, ?)
         ON CONFLICT (run_id, entry_key) DO UPDATE SET data = excluded.data`,
      )
      .run(runId, key, seq, JSON.stringify(entry));
  }
  async listTranscript(runId: string) {
    const rows = this.db
      .prepare("SELECT data FROM transcript_entries WHERE run_id = ? ORDER BY seq, entry_key")
      .all(runId) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as TranscriptEntry);
  }

  /* ----- decisions ----- */

  async getDecision(id: string) {
    return parse<Decision>(this.db.prepare("SELECT data FROM decisions WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putDecision(d: Decision) {
    this.db
      .prepare("INSERT OR REPLACE INTO decisions (id, project_id, run_id, status, data) VALUES (?, ?, ?, ?, ?)")
      .run(d.id, d.projectId, d.runId, d.status, JSON.stringify(d));
  }
  async listDecisions(
    projectId: string,
    f: { status?: DecisionStatus[] | undefined; runId?: string | undefined },
    page: PageRequest,
  ): Promise<PageResult<Decision>> {
    const where = ["project_id = ?"];
    const params: unknown[] = [projectId];
    if (f.status && f.status.length > 0) {
      where.push(`status IN (${f.status.map(() => "?").join(",")})`);
      params.push(...f.status);
    }
    if (f.runId) {
      where.push("run_id = ?");
      params.push(f.runId);
    }
    const after = decodeCursor<string>(page.cursor);
    if (after) {
      where.push("id > ?");
      params.push(after);
    }
    const rows = this.db
      .prepare(`SELECT id, data FROM decisions WHERE ${where.join(" AND ")} ORDER BY id LIMIT ?`)
      .all(...params, page.limit + 1) as { id: string; data: string }[];
    return this.toPage(rows, page.limit, (r) => r.id);
  }

  async listExpiredDecisions(now: string) {
    const rows = this.db
      .prepare(
        `SELECT data FROM decisions WHERE status = 'open' AND json_extract(data, '$.expiresAt') IS NOT NULL
           AND json_extract(data, '$.expiresAt') <= ? ORDER BY id`,
      )
      .all(now) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Decision);
  }

  async addToolAllowance(projectId: string, toolKey: string, workerId: string | null) {
    this.db
      .prepare("INSERT OR IGNORE INTO tool_allowances (project_id, tool_key, worker_id) VALUES (?, ?, ?)")
      .run(projectId, toolKey, workerId ?? "");
  }
  async isToolAllowed(projectId: string, toolKey: string, workerId: string | null) {
    const r = this.db
      .prepare("SELECT 1 AS ok FROM tool_allowances WHERE project_id = ? AND tool_key = ? AND worker_id IN ('', ?) LIMIT 1")
      .get(projectId, toolKey, workerId ?? "") as { ok: number } | undefined;
    return !!r;
  }

  /* ----- runners, environments, agent sources ----- */

  async getRunner(id: string) {
    return parse<Runner>(this.db.prepare("SELECT data FROM runners WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putRunner(r: Runner) {
    this.db.prepare("INSERT OR REPLACE INTO runners (id, team_id, data) VALUES (?, ?, ?)").run(r.id, r.teamId, JSON.stringify(r));
  }
  async listRunners(teamId: string) {
    const rows = this.db.prepare("SELECT data FROM runners WHERE team_id = ? ORDER BY id").all(teamId) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as Runner);
  }

  async getEnvironment(id: string) {
    return parse<ExecutionEnvironment>(
      this.db.prepare("SELECT data FROM environments WHERE id = ?").get(id) as { data: string } | undefined,
    );
  }
  async putEnvironment(e: ExecutionEnvironment) {
    this.db
      .prepare("INSERT OR REPLACE INTO environments (id, team_id, runner_id, env_key, data) VALUES (?, ?, ?, ?, ?)")
      .run(e.id, e.teamId, e.runnerId, e.envKey, JSON.stringify(e));
  }
  async deleteEnvironment(id: string) {
    this.db.prepare("DELETE FROM environments WHERE id = ?").run(id);
  }
  async listEnvironments(teamId: string) {
    const rows = this.db.prepare("SELECT data FROM environments WHERE team_id = ? ORDER BY id").all(teamId) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as ExecutionEnvironment);
  }
  async findEnvironment(runnerId: string, envKey: string) {
    return parse<ExecutionEnvironment>(
      this.db.prepare("SELECT data FROM environments WHERE runner_id = ? AND env_key = ?").get(runnerId, envKey) as
        | { data: string }
        | undefined,
    );
  }

  async getAgentSource(id: string) {
    return parse<AgentSource>(this.db.prepare("SELECT data FROM agent_sources WHERE id = ?").get(id) as { data: string } | undefined);
  }
  async putAgentSource(src: AgentSource) {
    this.db
      .prepare("INSERT OR REPLACE INTO agent_sources (id, team_id, data) VALUES (?, ?, ?)")
      .run(src.id, src.teamId, JSON.stringify(src));
  }
  async deleteAgentSource(id: string) {
    this.db.prepare("DELETE FROM agent_sources WHERE id = ?").run(id);
  }
  async listAgentSources(teamId: string) {
    const rows = this.db.prepare("SELECT data FROM agent_sources WHERE team_id = ? ORDER BY id").all(teamId) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as AgentSource);
  }

  async clear() {
    for (const t of PROJECTION_TABLES) this.db.prepare(`DELETE FROM ${t}`).run();
  }
  async dump() {
    const out: Record<string, unknown[]> = {};
    for (const t of PROJECTION_TABLES) {
      const order = DUMP_ORDER[t] ?? "id";
      out[t] = this.db.prepare(`SELECT * FROM ${t} ORDER BY ${order}`).all();
    }
    return out;
  }

  private toPage<R extends { data: string }, T>(rows: R[], limit: number, key: (r: R) => unknown): PageResult<T> {
    const more = rows.length > limit;
    const items = (more ? rows.slice(0, limit) : rows).map((r) => JSON.parse(r.data) as T);
    return { items, nextCursor: more ? encodeCursor(key(rows[limit - 1]!)) : null };
  }
}

interface TokenRow {
  id: string;
  user_id: string;
  kind: "session" | "personal";
  name: string | null;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
}

function tokenRow(r: TokenRow): AccessTokenRecord {
  return {
    id: r.id,
    userId: r.user_id,
    kind: r.kind,
    name: r.name,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    lastUsedAt: r.last_used_at,
    revokedAt: r.revoked_at,
  };
}

class SqliteAuthStore implements AuthStore {
  constructor(private readonly db: DB) {}

  async setPasswordHash(userId: string, hash: string) {
    this.db.prepare("INSERT OR REPLACE INTO credentials (user_id, password_hash) VALUES (?, ?)").run(userId, hash);
  }
  async getPasswordHash(userId: string) {
    const r = this.db.prepare("SELECT password_hash FROM credentials WHERE user_id = ?").get(userId) as
      | { password_hash: string }
      | undefined;
    return r?.password_hash ?? null;
  }

  async insertToken(t: AccessTokenRecord & { tokenHash: string }) {
    this.db
      .prepare(
        `INSERT INTO access_tokens (id, token_hash, user_id, kind, name, created_at, expires_at, last_used_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(t.id, t.tokenHash, t.userId, t.kind, t.name, t.createdAt, t.expiresAt, t.lastUsedAt, t.revokedAt);
  }
  async findTokenByHash(hash: string): Promise<AccessTokenRecord | null> {
    const r = this.db.prepare("SELECT * FROM access_tokens WHERE token_hash = ?").get(hash) as TokenRow | undefined;
    return r ? tokenRow(r) : null;
  }
  async getToken(id: string): Promise<AccessTokenRecord | null> {
    const r = this.db.prepare("SELECT * FROM access_tokens WHERE id = ?").get(id) as TokenRow | undefined;
    return r ? tokenRow(r) : null;
  }
  async listTokens(userId: string, kind: AccessTokenRecord["kind"]): Promise<AccessTokenRecord[]> {
    const rows = this.db.prepare("SELECT * FROM access_tokens WHERE user_id = ? AND kind = ? ORDER BY id DESC").all(userId, kind) as TokenRow[];
    return rows.map(tokenRow);
  }
  async touchToken(id: string, lastUsedAt: string, expiresAt: string | null) {
    this.db.prepare("UPDATE access_tokens SET last_used_at = ?, expires_at = ? WHERE id = ?").run(lastUsedAt, expiresAt, id);
  }
  async revokeToken(id: string, at: string) {
    this.db.prepare("UPDATE access_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").run(at, id);
  }

  async insertPairingCode(r: PairingCodeRecord) {
    this.db
      .prepare("INSERT INTO pairing_codes (code_hash, team_id, kind, created_by, expires_at, used_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(r.codeHash, r.teamId, r.kind, r.createdBy, r.expiresAt, r.usedAt);
  }
  async consumePairingCode(codeHash: string, now: string): Promise<PairingCodeRecord | null> {
    const r = this.db.prepare("SELECT * FROM pairing_codes WHERE code_hash = ?").get(codeHash) as
      | { code_hash: string; team_id: string; kind: "host" | "remote"; created_by: string; expires_at: string; used_at: string | null }
      | undefined;
    if (!r || r.used_at || r.expires_at <= now) return null;
    this.db.prepare("UPDATE pairing_codes SET used_at = ? WHERE code_hash = ?").run(now, codeHash);
    return { codeHash: r.code_hash, teamId: r.team_id, kind: r.kind, createdBy: r.created_by, expiresAt: r.expires_at, usedAt: now };
  }
  async insertRunnerCredential(r: RunnerCredentialRecord) {
    this.db
      .prepare("INSERT OR REPLACE INTO runner_credentials (runner_id, token_hash, team_id, created_at, revoked_at) VALUES (?, ?, ?, ?, ?)")
      .run(r.runnerId, r.tokenHash, r.teamId, r.createdAt, r.revokedAt);
  }
  async findRunnerCredential(tokenHash: string): Promise<RunnerCredentialRecord | null> {
    const r = this.db.prepare("SELECT * FROM runner_credentials WHERE token_hash = ?").get(tokenHash) as
      | { runner_id: string; token_hash: string; team_id: string; created_at: string; revoked_at: string | null }
      | undefined;
    return r ? { runnerId: r.runner_id, tokenHash: r.token_hash, teamId: r.team_id, createdAt: r.created_at, revokedAt: r.revoked_at } : null;
  }
  async revokeRunnerCredential(runnerId: string, at: string) {
    this.db.prepare("UPDATE runner_credentials SET revoked_at = ? WHERE runner_id = ? AND revoked_at IS NULL").run(at, runnerId);
  }
  async insertRunToken(r: RunTokenRecord) {
    this.db
      .prepare(
        `INSERT INTO run_tokens (token_hash, run_id, project_id, kind, name, user_id, created_at, expires_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(r.tokenHash, r.runId, r.projectId, r.kind, r.name, r.userId, r.createdAt, r.expiresAt, r.revokedAt);
  }
  async findRunToken(tokenHash: string): Promise<RunTokenRecord | null> {
    const r = this.db.prepare("SELECT * FROM run_tokens WHERE token_hash = ?").get(tokenHash) as
      | {
          token_hash: string;
          run_id: string;
          project_id: string;
          kind: "run" | "external_session";
          name: string | null;
          user_id: string | null;
          created_at: string;
          expires_at: string | null;
          revoked_at: string | null;
        }
      | undefined;
    return r
      ? {
          tokenHash: r.token_hash,
          runId: r.run_id,
          projectId: r.project_id,
          kind: r.kind,
          name: r.name,
          userId: r.user_id,
          createdAt: r.created_at,
          expiresAt: r.expires_at,
          revokedAt: r.revoked_at,
        }
      : null;
  }
  async revokeRunTokens(runId: string, at: string) {
    this.db.prepare("UPDATE run_tokens SET revoked_at = ? WHERE run_id = ? AND revoked_at IS NULL").run(at, runId);
  }

  async getIdempotency(userId: string, key: string, route: string): Promise<IdempotencyRecord | null> {
    const r = this.db
      .prepare("SELECT status, body, created_at FROM idempotency_keys WHERE user_id = ? AND key = ? AND route = ?")
      .get(userId, key, route) as { status: number; body: string; created_at: string } | undefined;
    return r ? { status: r.status, body: r.body, createdAt: r.created_at } : null;
  }
  async putIdempotency(userId: string, key: string, route: string, rec: IdempotencyRecord) {
    this.db
      .prepare(
        "INSERT OR REPLACE INTO idempotency_keys (user_id, key, route, status, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(userId, key, route, rec.status, rec.body, rec.createdAt);
  }
  async pruneIdempotency(olderThan: string) {
    this.db.prepare("DELETE FROM idempotency_keys WHERE created_at < ?").run(olderThan);
  }
}

/* ---------------- storage ---------------- */

class Bound implements StorageTx {
  readonly events: SqliteEventStore;
  readonly projections: SqliteProjectionStore;
  readonly auth: SqliteAuthStore;
  constructor(db: DB) {
    this.events = new SqliteEventStore(db);
    this.projections = new SqliteProjectionStore(db);
    this.auth = new SqliteAuthStore(db);
  }
}

export class SqliteStorage implements Storage {
  private readonly writer: DB;
  private readonly reader: DB;
  private readonly writeView: Bound;
  private readonly readView: Bound;
  private queue: Promise<unknown> = Promise.resolve();

  readonly file: string;

  /** @param dataDir directory for pactui.sqlite, or ":memory:" for an in-memory database. */
  constructor(dataDir: string) {
    if (dataDir === ":memory:") {
      this.file = ":memory:";
      this.writer = openDb(":memory:");
      migrate(this.writer);
      // An in-memory database cannot be shared across connections; reads use the writer.
      this.reader = this.writer;
    } else {
      mkdirSync(dataDir, { recursive: true });
      this.file = path.join(dataDir, "pactui.sqlite");
      this.writer = openDb(this.file);
      migrate(this.writer);
      this.reader = openDb(this.file, true);
    }
    this.writeView = new Bound(this.writer);
    this.readView = new Bound(this.reader);
  }

  get events() {
    return this.readView.events;
  }
  get projections() {
    return this.readView.projections;
  }
  get auth() {
    return this.readView.auth;
  }

  /** Serialised write transaction (BEGIN IMMEDIATE … COMMIT); rolls back on any thrown error. */
  transaction<T>(fn: (tx: StorageTx) => Promise<T>): Promise<T> {
    const run = async () => {
      this.writer.exec("BEGIN IMMEDIATE");
      try {
        const result = await fn(this.writeView);
        this.writer.exec("COMMIT");
        return result;
      } catch (err) {
        if (this.writer.inTransaction) this.writer.exec("ROLLBACK");
        throw err;
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  async ping() {
    this.reader.prepare("SELECT 1").get();
  }

  async close() {
    await this.queue;
    if (this.reader !== this.writer) this.reader.close();
    this.writer.close();
  }
}
