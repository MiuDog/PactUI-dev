/**
 * In-browser PactClient: realistic seed data, server-side rules (transitions, ifMatch, archived
 * projects), events with per-scope seq, and simulated teammates so realtime can be seen without a server.
 * Test-only fake: component tests mock `data/client` with this (never part of the product build).
 */
import {
  canTransition,
  matchesType,
  newId,
  rankBetween,
  TASK_TRANSITIONS,
  type Actor,
  type EventPayload,
  type EventType,
  type MeResponse,
  type Org,
  type PactEvent,
  type Page,
  type Project,
  type Scope,
  type SessionResponse,
  type Task,
  type TaskStatus,
  type Workspace,
  type User,
} from "@pactui/protocol";
import { PactApiError, type ConnectionState, type PactClient, type SubscribeOptions, type TaskListQuery } from "@pactui/sdk";
import type { DirectoryEntry, DirectoryProvider } from "../../data/directory";
import { createAgentMock, type AgentMockOptions } from "./mockAgents";
import { createWorkspaceMock } from "./mockWorkspace";
import type { Chunk } from "../../data/agentCache";
import { ORG_ID, SEED_USERS, SEED_WORKERS, seedData, seedTeam, sid, TEAM_ID, type SeedUser } from "./seed";

export interface MockClientOptions extends AgentMockOptions {
  /** Token source (same as the real client). */
  getToken?: () => string | null;
  /** Artificial latency in ms (default 120–320 random). */
  latency?: number;
  /** Start with no org: status().setupRequired = true. */
  fresh?: boolean;
  /** Simulate teammates and Workers changing tasks while subscribed (default true). */
  simulate?: boolean;
  /** Initial rail (module ids) per workspace id; default: the seed workspace has the M2 interfaces. */
  rail?: Record<string, string[]>;
  /** Fail list endpoints with 503 (to exercise error states). */
  failLists?: boolean;
  /** Ms between simulated events (default 14–26 s). */
  simulateEveryMs?: number;
}

type Sub = { scope: Scope; opts: SubscribeOptions; key: string };

const TOKEN_PREFIX = "mock.";

export function createMockClient(options: MockClientOptions = {}): PactClient & DirectoryProvider {
  const now = Date.now();
  const getToken = options.getToken ?? (() => null);
  let setupDone = !options.fresh;

  // ---------- state ----------
  const users: (SeedUser & { createdAt: string })[] = setupDone ? SEED_USERS.map((x) => ({ ...x, createdAt: new Date(now - 40 * 86_400_000).toISOString() })) : [];
  let org: Org | null = setupDone
    ? { id: ORG_ID, name: "Acme", edition: "team", settings: {}, createdAt: new Date(now - 40 * 86_400_000).toISOString(), updatedAt: new Date(now).toISOString(), version: 1 }
    : null;
  const teams: Workspace[] = setupDone ? [seedTeam(now)] : [];
  const seed = setupDone ? seedData(now) : { projects: [], tasks: [] };
  const projects: Project[] = seed.projects;
  const tasks: Task[] = seed.tasks;
  const seq = new Map<string, number>();
  const subs = new Set<Sub>();
  const stateListeners = new Set<(s: ConnectionState) => void>();
  let connState: ConnectionState = "closed";
  // Keep seq ahead of seeded versions.
  for (const p of projects) seq.set(`project:${p.id}`, Math.max(20, ...tasks.filter((t) => t.projectId === p.id).map((t) => t.version)));

  // ---------- helpers ----------
  const wait = () =>
    new Promise<void>((r) => setTimeout(r, options.latency ?? 120 + Math.floor(Math.random() * 200)));
  const clone = <T>(x: T): T => structuredClone(x);
  const nowIso = () => new Date().toISOString();
  const err = (status: number, code: string, message: string, details?: Record<string, unknown>) =>
    new PactApiError(status, code, message, details, newId("request"));

  function currentUser(): SeedUser {
    const token = getToken();
    const id = token?.startsWith(TOKEN_PREFIX) ? token.slice(TOKEN_PREFIX.length) : null;
    const user = users.find((x) => x.id === id);
    if (!user) throw err(401, "unauthenticated", "請先登入");
    return user;
  }

  function requireRootUser() {
    const me = currentUser();
    if (me.orgRole !== "root") throw err(403, "forbidden", "admin console is for the root account only");
  }

  function adminSettings() {
    return { registrationOpen: org?.settings.registrationOpen !== false, registrationCreatesWorkspace: org?.settings.registrationCreatesWorkspace !== false };
  }

  function toAdminUser(x: SeedUser & { createdAt?: string }) {
    return { ...toUser(x), workspaceCount: teams.filter((w) => w.members.some((m) => m.userId === x.id)).length, activeSessions: 0, lastSeenAt: null };
  }

  function toUser(x: SeedUser & { createdAt?: string }): User {
    return {
      id: x.id,
      orgId: ORG_ID,
      email: x.email,
      displayName: x.displayName,
      orgRole: x.orgRole,
      status: x.status ?? "active",
      createdAt: x.createdAt ?? nowIso(),
      updatedAt: x.createdAt ?? nowIso(),
      version: 1,
    };
  }

  function findProject(id: string): Project {
    const p = projects.find((x) => x.id === id);
    if (!p) throw err(404, "not_found", "找不到 Project");
    return p;
  }

  function findTask(id: string): Task {
    const t = tasks.find((x) => x.id === id);
    if (!t) throw err(404, "not_found", "找不到任務");
    return t;
  }

  function checkMatch(t: Task, ifMatch?: number) {
    if (ifMatch !== undefined && ifMatch !== t.version)
      throw err(409, "conflict", "任務已被其他人更新，請重新整理", { currentVersion: t.version });
  }

  function emit<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>, actor: Actor): number {
    return emitEvent(scope, type, payload, actor).seq;
  }

  function emitEvent<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>, actor: Actor): PactEvent {
    const key = `${scope.kind}:${scope.id}`;
    const n = (seq.get(key) ?? 0) + 1;
    seq.set(key, n);
    const event = {
      id: newId("event"),
      type,
      schemaVersion: 1,
      scope,
      seq: n,
      occurredAt: nowIso(),
      actor,
      payload,
    } as unknown as PactEvent;
    // Deliver asynchronously, like a socket.
    setTimeout(() => {
      for (const s of subs) {
        if (`${s.scope.kind}:${s.scope.id}` !== key) continue;
        if (s.opts.types && !matchesType(type, s.opts.types)) continue;
        s.opts.onEvent(clone(event));
      }
    }, 30);
    return event;
  }

  /** Streaming agent output goes to subscribers of the run's project (WS "chunk" op). */
  function emitChunk(projectId: string, chunk: Chunk) {
    const key = `project:${projectId}`;
    setTimeout(() => {
      for (const s of subs) if (s.key === key) s.opts.onChunk?.({ ...chunk });
    }, 30);
  }

  const userActor = (): Actor => ({ kind: "user", id: currentUser().id });
  const projectScope = (projectId: string): Scope => ({ kind: "project", id: projectId as `prj_${string}` });

  function setState(s: ConnectionState) {
    connState = s;
    for (const l of stateListeners) l(s);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("offline", () => subs.size && setState("closed"));
    window.addEventListener("online", () => subs.size && setState("open"));
  }

  // ---------- simulated teammates ----------
  let simTimer: ReturnType<typeof setTimeout> | null = null;
  let simCount = 0;
  function scheduleSim() {
    if (options.simulate === false || simTimer || simCount >= 8) return;
    const delay = options.simulateEveryMs ?? 14_000 + Math.floor(Math.random() * 12_000);
    simTimer = setTimeout(() => {
      simTimer = null;
      const projectIds = [...new Set([...subs].filter((s) => s.scope.kind === "project").map((s) => s.scope.id))];
      if (!projectIds.length) return;
      simulateOnce(projectIds[Math.floor(Math.random() * projectIds.length)]!);
      simCount++;
      scheduleSim();
    }, delay);
  }

  function simulateOnce(projectId: string) {
    const list = tasks.filter((t) => t.projectId === projectId);
    const scope = projectScope(projectId);
    const worker = SEED_WORKERS[Math.floor(Math.random() * SEED_WORKERS.length)]!;
    const actor: Actor = { kind: "worker", id: worker.id };
    // 1) A Worker finishes something in progress → in review.
    const inProgress = list.find((t) => t.status === "in_progress" && t.assignee?.kind === "worker");
    const roll = Math.random();
    if (inProgress && roll < 0.45) {
      const reviewRanks = list.filter((t) => t.status === "in_review").map((t) => t.rank).sort();
      inProgress.rank = rankBetween(reviewRanks.at(-1) ?? null, null);
      const from = inProgress.status;
      inProgress.status = "in_review";
      inProgress.updatedAt = nowIso();
      inProgress.version = emit(scope, "task.status_changed", { taskId: inProgress.id, from, to: "in_review", reason: "實作完成，請審查" }, { kind: "worker", id: inProgress.assignee!.id });
      return;
    }
    // 2) A teammate picks up an unassigned todo.
    const unassigned = list.find((t) => t.status === "todo" && !t.assignee);
    if (unassigned && roll < 0.75) {
      const assignee = { kind: "user" as const, id: SEED_USERS[1]!.id };
      unassigned.assignee = assignee;
      unassigned.updatedAt = nowIso();
      unassigned.version = emit(scope, "task.assigned", { taskId: unassigned.id, assignee }, { kind: "user", id: assignee.id });
      return;
    }
    // 3) PM Worker files a follow-up task.
    const todoRanks = list.filter((t) => t.status === "todo").map((t) => t.rank).sort();
    const t: Task = {
      id: newId("task"),
      projectId: projectId as `prj_${string}`,
      number: Math.max(10, ...list.map((x) => x.number)) + 1,
      title: ["補上錯誤狀態的空畫面", "整理驗收條件", "確認行動版斷點"][simCount % 3]!,
      description: "",
      acceptanceCriteria: [],
      status: "todo",
      assignee: null,
      parentId: null,
      labels: ["follow-up"],
      rank: rankBetween(todoRanks.at(-1) ?? null, null),
      blockedBy: [],
      subtasks: { done: 0, total: 0 },
      createdAt: nowIso(),
      updatedAt: nowIso(),
      version: 0,
    };
    tasks.push(t);
    t.version = emit(scope, "task.created", { taskId: t.id, number: t.number, title: t.title, description: t.description, acceptanceCriteria: [], status: t.status, parentId: null, labels: t.labels, rank: t.rank }, actor);
  }

  // ---------- M2: runs, decisions, agent sources, runners, environments ----------
  const agents = createAgentMock(
    {
      wait,
      err,
      clone,
      nowIso,
      emitEvent,
      emitChunk,
      userActor,
      findProject,
      tasks,
      projects,
      seq,
      seeded: setupDone,
    },
    options,
  );

  const m25 = createWorkspaceMock(
    { wait, clone, nowIso, err, teams, projects, tasks, userId: () => currentUser().id },
    options.rail ?? (setupDone ? { [TEAM_ID]: ["pactui.overview", "pactui.sop", "pactui.board", "pactui.runs", "pactui.decisions"] } : {}),
  );

  // ---------- client ----------
  const client: PactClient & DirectoryProvider = {
    ...m25,
    async status() {
      await wait();
      return { version: "0.1.0-mock", apiVersion: "1", profile: "solo", setupRequired: !setupDone, registrationOpen: org?.settings.registrationOpen !== false };
    },

    async setup(req): Promise<SessionResponse> {
      await wait();
      if (setupDone) throw err(409, "conflict", "已完成初始設定");
      if (!req.password || req.password.length < 8) throw err(422, "validation_failed", "密碼至少 8 個字元", { field: "password" });
      const user: SeedUser & { createdAt: string } = { id: sid("usr", 1), email: req.email, displayName: req.displayName, password: req.password, orgRole: "owner", createdAt: nowIso() };
      users.push(user);
      org = { id: ORG_ID, name: req.orgName ?? "Personal", edition: req.edition ?? "personal", settings: {}, createdAt: nowIso(), updatedAt: nowIso(), version: 1 };
      teams.push({ id: TEAM_ID, orgId: ORG_ID, name: req.workspaceName ?? req.teamName ?? "Workspace", description: "", icon: null, status: "active", core: { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null, defaultWorkerId: null }, templateRef: null, members: [{ userId: user.id, role: "owner" }], settings: {}, createdAt: nowIso(), updatedAt: nowIso(), version: 1 });
      setupDone = true;
      return { token: TOKEN_PREFIX + user.id, user: toUser(user) };
    },

    async login(req): Promise<SessionResponse> {
      await wait();
      if (!setupDone) throw err(503, "setup_required", "尚未完成初始設定");
      const user = users.find((x) => x.email.toLowerCase() === req.email.trim().toLowerCase());
      if (!user || user.password !== req.password) throw err(401, "unauthenticated", "Email 或密碼不正確");
      if (user.status === "disabled") throw err(403, "forbidden", "this account has been disabled", { reason: "account_disabled" });
      return { token: TOKEN_PREFIX + user.id, user: toUser(user) };
    },

    async register(req): Promise<SessionResponse> {
      await wait();
      if (!setupDone) throw err(503, "setup_required", "尚未完成初始設定");
      if (org?.settings.registrationOpen === false) throw err(403, "forbidden", "registration is closed");
      if (users.some((x) => x.email.toLowerCase() === req.email.trim().toLowerCase())) throw err(409, "conflict", "email already registered");
      const user: SeedUser & { createdAt: string } = { id: sid("usr", 100 + users.length), email: req.email, displayName: req.displayName, password: req.password, orgRole: "member", createdAt: nowIso() };
      users.push(user);
      // The server gives a personal workspace; the fake just joins the seeded one.
      teams[0]?.members.push({ userId: user.id, role: "owner" });
      return { token: TOKEN_PREFIX + user.id, user: toUser(user) };
    },

    admin: {
      async overview() {
        await wait();
        requireRootUser();
        const disabled = users.filter((u) => u.status === "disabled").length;
        if (!org) throw err(503, "setup_required", "尚未完成初始設定");
        return {
          org,
          server: { version: "0.1.0-mock", profile: "solo" as const, startedAt: nowIso() },
          counts: { users: users.length, activeUsers: users.length - disabled, disabledUsers: disabled, workspaces: teams.length, projects: projects.length },
          settings: adminSettings(),
        };
      },
      users: {
        async list() {
          await wait();
          requireRootUser();
          return { items: users.map(toAdminUser) };
        },
        async create(req) {
          await wait();
          requireRootUser();
          if (users.some((x) => x.email.toLowerCase() === req.email.toLowerCase())) throw err(409, "conflict", "email already registered");
          const user: SeedUser & { createdAt: string } = { id: sid("usr", 100 + users.length), email: req.email, displayName: req.displayName, password: req.password, orgRole: req.orgRole ?? "member", createdAt: nowIso() };
          users.push(user);
          return toAdminUser(user);
        },
        async update(userId, req) {
          await wait();
          requireRootUser();
          const user = users.find((u) => u.id === userId);
          if (!user) throw err(404, "not_found", "user not found");
          if (user.orgRole === "root" && (req.orgRole || req.status === "disabled")) throw err(403, "forbidden", "the root account's role and status cannot be changed here");
          if (req.displayName) user.displayName = req.displayName;
          if (req.orgRole) user.orgRole = req.orgRole;
          if (req.status) user.status = req.status;
          return toAdminUser(user);
        },
        async resetPassword(userId, req) {
          await wait();
          requireRootUser();
          const user = users.find((u) => u.id === userId);
          if (!user) throw err(404, "not_found", "user not found");
          user.password = req.password;
          return toAdminUser(user);
        },
        async revokeSessions(userId) {
          await wait();
          requireRootUser();
          const user = users.find((u) => u.id === userId);
          if (!user) throw err(404, "not_found", "user not found");
          return toAdminUser(user);
        },
      },
      async workspaces() {
        await wait();
        requireRootUser();
        return {
          items: teams.map((w) => ({
            id: w.id,
            name: w.name,
            status: w.status,
            memberCount: w.members.length,
            projectCount: projects.filter((p) => p.workspaceId === w.id).length,
            owners: w.members.filter((m) => m.role === "owner").map((m) => users.find((u) => u.id === m.userId)).filter((u): u is SeedUser & { createdAt: string } => !!u).map((u) => ({ id: u.id, displayName: u.displayName, email: u.email })),
            createdAt: w.createdAt,
          })),
        };
      },
      settings: {
        async get() {
          await wait();
          requireRootUser();
          return adminSettings();
        },
        async update(req) {
          await wait();
          requireRootUser();
          if (!org) throw err(503, "setup_required", "尚未完成初始設定");
          org = { ...org, settings: { ...org.settings, ...Object.fromEntries(Object.entries(req).filter(([, v]) => v !== undefined)) } };
          return adminSettings();
        },
      },
    },

    async logout() {
      await wait();
    },

    tokens: {
      async create() {
        throw err(422, "validation_failed", "tokens are not available in mock mode");
      },
      async list() {
        return { items: [], nextCursor: null };
      },
      async revoke() {},
    },

    async me(): Promise<MeResponse> {
      await wait();
      const user = currentUser();
      const mine = teams.filter((t) => t.members.some((m) => m.userId === user.id));
      return clone({ user: toUser(user), org: org!, workspaces: mine, teams: mine });
    },

    teams: {
      async list(): Promise<Page<Workspace>> {
        await wait();
        currentUser();
        return clone({ items: teams, nextCursor: null });
      },
      async create(req) {
        await wait();
        const user = currentUser();
        const team: Workspace = { id: newId("workspace"), orgId: ORG_ID, name: req.name, description: "", icon: null, status: "active", core: { llmEndpointId: null, agentSourceIds: [], defaultEnvironmentId: null, defaultWorkerId: null }, templateRef: null, members: [{ userId: user.id, role: "owner" }], settings: {}, createdAt: nowIso(), updatedAt: nowIso(), version: 1 };
        teams.push(team);
        return clone(team);
      },
      async get(teamId) {
        await wait();
        const t = teams.find((x) => x.id === teamId);
        if (!t) throw err(404, "not_found", "找不到 Team");
        return clone(t);
      },
      async update(teamId, req) {
        await wait();
        const t = teams.find((x) => x.id === teamId);
        if (!t) throw err(404, "not_found", "找不到 Team");
        Object.assign(t, req.name ? { name: req.name } : {}, req.settings ? { settings: req.settings } : {}, { updatedAt: nowIso(), version: t.version + 1 });
        return clone(t);
      },
    },

    projects: {
      async list(teamId) {
        await wait();
        currentUser();
        if (options.failLists) throw err(503, "internal", "伺服器暫時無法回應");
        return clone({ items: projects.filter((p) => p.workspaceId === teamId), nextCursor: null });
      },
      async create(teamId, req) {
        await wait();
        const user = currentUser();
        if (!req.name?.trim()) throw err(422, "validation_failed", "請輸入名稱", { field: "name" });
        const p: Project = {
          id: newId("project"),
          workspaceId: teamId as `team_${string}`,
          name: req.name.trim(),
          goal: req.goal ?? "",
          status: "active",
          workdir: null,
          members: [{ userId: user.id, role: "lead" }],
          modules: [],
          createdAt: nowIso(),
          updatedAt: nowIso(),
          version: 1,
        };
        projects.unshift(p);
        seq.set(`project:${p.id}`, 1);
        return clone(p);
      },
      async get(projectId) {
        await wait();
        currentUser();
        return clone(findProject(projectId));
      },
      async update(projectId, req) {
        await wait();
        currentUser();
        const p = findProject(projectId);
        Object.assign(p, req, { updatedAt: nowIso(), version: p.version + 1 });
        return clone(p);
      },
      async archive(projectId) {
        await wait();
        const p = findProject(projectId);
        p.status = "archived";
        p.version++;
        return clone(p);
      },
      async reopen(projectId) {
        await wait();
        const p = findProject(projectId);
        p.status = "active";
        p.version++;
        return clone(p);
      },
      bindWorkdir: agents.bindWorkdir,
    },

    runs: agents.runs,
    decisions: agents.decisions,
    agentSources: agents.agentSources,
    runners: agents.runners,
    environments: agents.environments,

    tasks: {
      async list(projectId, query: TaskListQuery = {}) {
        await wait();
        currentUser();
        if (options.failLists) throw err(503, "internal", "伺服器暫時無法回應");
        findProject(projectId);
        let items = tasks.filter((t) => t.projectId === projectId);
        if (query.status?.length) items = items.filter((t) => query.status!.includes(t.status));
        if (query.label) items = items.filter((t) => t.labels.includes(query.label!));
        if (query.assignee) items = items.filter((t) => t.assignee?.id === query.assignee);
        items.sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0));
        const start = query.cursor ? Number(query.cursor) : 0;
        const limit = query.limit ?? 50;
        const pageItems = items.slice(start, start + limit);
        return clone({ items: pageItems, nextCursor: start + limit < items.length ? String(start + limit) : null });
      },

      async create(projectId, req) {
        await wait();
        const actor = userActor();
        const p = findProject(projectId);
        if (p.status === "archived") throw err(422, "project_archived", "已封存的 Project 不能新增任務");
        if (!req.title?.trim()) throw err(422, "validation_failed", "請輸入任務標題", { field: "title" });
        const list = tasks.filter((t) => t.projectId === projectId);
        const status: TaskStatus = req.status ?? "todo";
        const ranks = list.filter((t) => t.status === status).map((t) => t.rank).sort();
        const t: Task = {
          id: newId("task"),
          projectId: p.id,
          number: Math.max(10, ...list.map((x) => x.number)) + 1,
          title: req.title.trim(),
          description: req.description ?? "",
          acceptanceCriteria: (req.acceptanceCriteria ?? []).map((c, i) => ({ id: `ac${i + 1}`, text: c.text, met: false, level: c.level ?? ("manual" as const), evidence: null })),
          status,
          assignee: req.assignee ?? null,
          parentId: (req.parentId ?? null) as Task["parentId"],
          labels: req.labels ?? [],
          rank: rankBetween(ranks.at(-1) ?? null, null),
          blockedBy: [],
          subtasks: { done: 0, total: 0 },
          createdAt: nowIso(),
          updatedAt: nowIso(),
          version: 0,
        };
        tasks.push(t);
        t.version = emit(projectScope(p.id), "task.created", { taskId: t.id, number: t.number, title: t.title, description: t.description, acceptanceCriteria: t.acceptanceCriteria, status: t.status, parentId: t.parentId, labels: t.labels, rank: t.rank }, actor);
        if (t.assignee) t.version = emit(projectScope(p.id), "task.assigned", { taskId: t.id, assignee: t.assignee }, actor);
        return clone(t);
      },

      async get(taskId) {
        await wait();
        currentUser();
        return clone(findTask(taskId));
      },

      async update(taskId, req, opts) {
        await wait();
        const actor = userActor();
        const t = findTask(taskId);
        checkMatch(t, opts?.ifMatch);
        if (req.title !== undefined && !req.title.trim()) throw err(422, "validation_failed", "標題不可空白", { field: "title" });
        const patch: EventPayload<"task.updated"> = { taskId: t.id };
        if (req.title !== undefined) t.title = patch.title = req.title.trim();
        if (req.description !== undefined) t.description = patch.description = req.description;
        if (req.labels !== undefined) t.labels = patch.labels = req.labels;
        if (req.acceptanceCriteria !== undefined) t.acceptanceCriteria = patch.acceptanceCriteria = req.acceptanceCriteria;
        if (req.rank !== undefined) t.rank = patch.rank = req.rank;
        t.updatedAt = nowIso();
        t.version = emit(projectScope(t.projectId), "task.updated", patch, actor);
        return clone(t);
      },

      async transition(taskId, req, opts) {
        await wait();
        const actor = userActor();
        const t = findTask(taskId);
        checkMatch(t, opts?.ifMatch);
        if (t.status === req.to) return clone(t);
        if (!canTransition(t.status, req.to))
          throw err(422, "invalid_transition", `不能從 ${t.status} 移到 ${req.to}`, { from: t.status, to: req.to, allowed: TASK_TRANSITIONS[t.status] });
        const from = t.status;
        t.status = req.to;
        t.updatedAt = nowIso();
        t.version = emit(projectScope(t.projectId), "task.status_changed", { taskId: t.id, from, to: req.to, ...(req.reason ? { reason: req.reason } : {}) }, actor);
        if (req.rank !== undefined) {
          t.rank = req.rank;
          t.version = emit(projectScope(t.projectId), "task.updated", { taskId: t.id, rank: req.rank }, actor);
        }
        return clone(t);
      },

      async assign(taskId, req) {
        await wait();
        const actor = userActor();
        const t = findTask(taskId);
        t.assignee = req;
        t.updatedAt = nowIso();
        t.version = emit(projectScope(t.projectId), "task.assigned", { taskId: t.id, assignee: req }, actor);
        return clone(t);
      },

      async unassign(taskId) {
        await wait();
        const actor = userActor();
        const t = findTask(taskId);
        t.assignee = null;
        t.updatedAt = nowIso();
        t.version = emit(projectScope(t.projectId), "task.unassigned", { taskId: t.id }, actor);
        return clone(t);
      },
    },

    realtime: {
      subscribe(scope, opts) {
        const sub: Sub = { scope, opts, key: `${scope.kind}:${scope.id}` };
        subs.add(sub);
        if (connState !== "open") {
          setState("connecting");
          setTimeout(() => (typeof navigator === "undefined" || navigator.onLine) && setState("open"), 150);
        }
        scheduleSim();
        return () => {
          subs.delete(sub);
          if (!subs.size && simTimer) {
            clearTimeout(simTimer);
            simTimer = null;
          }
        };
      },
      onStateChange(cb) {
        stateListeners.add(cb);
        cb(connState);
        return () => stateListeners.delete(cb);
      },
      close() {
        subs.clear();
        if (simTimer) clearTimeout(simTimer);
        setState("closed");
      },
    },

    async directory(): Promise<DirectoryEntry[]> {
      return [
        ...users.map((x) => ({ id: x.id, name: x.displayName, kind: "user" as const })),
        ...SEED_WORKERS.map((x) => ({ id: x.id, name: x.name, kind: "worker" as const })),
      ];
    },
  };
  return client;
}
