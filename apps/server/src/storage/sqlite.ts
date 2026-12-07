import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Org, PactEvent, Project, Task, TaskStatus, Team, TeamRole, User } from "@pactui/protocol";
import type {
  AccessTokenRecord,
  AuthStore,
  EventStore,
  IdempotencyRecord,
  PageRequest,
  PageResult,
  ProjectionStore,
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
];

const PROJECTION_TABLES = ["orgs", "users", "teams", "team_members", "projects", "tasks"] as const;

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

  async clear() {
    for (const t of PROJECTION_TABLES) this.db.prepare(`DELETE FROM ${t}`).run();
  }
  async dump() {
    const out: Record<string, unknown[]> = {};
    for (const t of PROJECTION_TABLES) {
      const order = t === "team_members" ? "team_id, user_id" : "id";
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
    if (!r) return null;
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
  async touchToken(id: string, lastUsedAt: string, expiresAt: string | null) {
    this.db.prepare("UPDATE access_tokens SET last_used_at = ?, expires_at = ? WHERE id = ?").run(lastUsedAt, expiresAt, id);
  }
  async revokeToken(id: string, at: string) {
    this.db.prepare("UPDATE access_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").run(at, id);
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
