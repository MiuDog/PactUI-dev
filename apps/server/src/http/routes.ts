import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  API_VERSION,
  AddTeamMemberRequest,
  AssignTaskRequest,
  CreateTokenRequest,
  CreateProjectRequest,
  CreateTaskRequest,
  CreateTeamRequest,
  ListTasksQuery,
  LoginRequest,
  Scope,
  SetupRequest,
  TaskStatus,
  TeamRole,
  TransitionTaskRequest,
  UpdateProjectRequest,
  UpdateTaskRequest,
  UpdateTeamRequest,
  type MeResponse,
  type SystemStatus,
} from "@pactui/protocol";
import { issuePersonalToken, issueSessionToken, verifyPassword } from "../auth/auth.js";
import type { AccessTokenRecord } from "../storage/types.js";
import { requireProject, requireScopeRead, requireTeam } from "../core/access.js";
import type { Services } from "../core/services.js";
import type { ServerConfig } from "../config.js";
import { AppError, notFound } from "../errors.js";
import { parseInput, requireUser, writeOpts } from "./util.js";

const PageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});

const EventsQuery = z.object({
  scope: z.string(),
  afterSeq: z.coerce.number().int().nonnegative().optional(),
  /** Alias of afterSeq; the value of `nextCursor` from the previous page. */
  cursor: z.string().optional(),
  types: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});

const MemberRoleRequest = z.object({ role: TeamRole });
const AddMemberRequest = z.union([
  AddTeamMemberRequest,
  z.object({ email: z.email(), role: TeamRole }),
]);

function parseScope(raw: string) {
  const i = raw.indexOf(":");
  const r = Scope.safeParse(i > 0 ? { kind: raw.slice(0, i), id: raw.slice(i + 1) } : null);
  if (!r.success) throw new AppError("invalid_request", "scope must look like project:prj_<ULID>", { scope: raw });
  return r.data;
}

/** REST routes under /api/v1, mirroring ENDPOINTS in @pactui/protocol (plus team members, spec/03 §2.2). */
export function registerRoutes(app: FastifyInstance, svc: Services, config: ServerConfig) {
  const store = svc.core.storage.projections;

  /* ---------- setup & auth ---------- */

  app.get("/status", async (): Promise<SystemStatus> => ({
    version: config.version,
    apiVersion: API_VERSION,
    profile: config.profile,
    setupRequired: !(await svc.isSetUp()),
  }));

  app.post("/setup", async (req, reply) => {
    const body = parseInput(SetupRequest, req.body);
    const session = await svc.setup(body);
    return reply.code(201).send(session);
  });

  app.post("/auth/login", async (req) => {
    const body = parseInput(LoginRequest, req.body);
    const user = await store.getUserByEmail(body.email);
    const hash = user ? await svc.core.storage.auth.getPasswordHash(user.id) : null;
    const ok = await verifyPassword(hash, body.password);
    if (!user || !ok) throw new AppError("unauthenticated", "invalid email or password");
    const token = await svc.core.storage.transaction((tx) => issueSessionToken(tx, user.id));
    return { token, user };
  });

  app.post("/auth/logout", async (req, reply) => {
    requireUser(req);
    const tokenId = req.principal!.token.id;
    await svc.core.storage.transaction((tx) => tx.auth.revokeToken(tokenId, new Date().toISOString()));
    return reply.code(204).send();
  });

  app.get("/me", async (req): Promise<MeResponse> => {
    const user = requireUser(req);
    const org = await store.getOrg(user.orgId);
    if (!org) throw notFound("org");
    const teams = [];
    let cursor: string | undefined;
    do {
      const page = await store.listTeamsForUser(user.id, { limit: 200, cursor });
      teams.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    return { user, org, teams };
  });

  /* ---------- personal access tokens (spec/03 §2.1, F-03 AC-6) ---------- */

  const tokenInfo = (t: AccessTokenRecord) => ({
    id: t.id,
    name: t.name,
    kind: t.kind,
    createdAt: t.createdAt,
    expiresAt: t.expiresAt,
    lastUsedAt: t.lastUsedAt,
    revokedAt: t.revokedAt,
  });

  app.post("/tokens", async (req, reply) => {
    const user = requireUser(req);
    const body = parseInput(CreateTokenRequest, req.body);
    if (body.expiresAt && Date.parse(body.expiresAt) <= Date.now()) {
      throw new AppError("validation_failed", "expiresAt must be in the future", { field: "expiresAt" });
    }
    const { token, record } = await svc.core.storage.transaction((tx) => issuePersonalToken(tx, user.id, body.name, body.expiresAt ?? null));
    return reply.code(201).send({ token, info: tokenInfo(record) });
  });

  app.get("/tokens", async (req) => {
    const user = requireUser(req);
    return { items: (await svc.core.storage.auth.listTokens(user.id, "personal")).map(tokenInfo) };
  });

  app.delete<{ Params: { tokenId: string } }>("/tokens/:tokenId", async (req, reply) => {
    const user = requireUser(req);
    const t = await svc.core.storage.auth.getToken(req.params.tokenId);
    if (!t || t.userId !== user.id || t.kind !== "personal") throw notFound("token");
    if (!t.revokedAt) await svc.core.storage.transaction((tx) => tx.auth.revokeToken(t.id, new Date().toISOString()));
    return reply.code(204).send();
  });

  /* ---------- teams ---------- */

  app.get("/teams", async (req) => {
    const user = requireUser(req);
    const q = parseInput(PageQuery, req.query);
    return store.listTeamsForUser(user.id, q);
  });

  app.post("/teams", async (req, reply) => {
    const user = requireUser(req);
    const team = await svc.createTeam(user, parseInput(CreateTeamRequest, req.body));
    return reply.code(201).send(team);
  });

  app.get<{ Params: { teamId: string } }>("/teams/:teamId", async (req) => {
    const user = requireUser(req);
    return (await requireTeam(store, user, req.params.teamId, "read")).team;
  });

  app.patch<{ Params: { teamId: string } }>("/teams/:teamId", async (req) => {
    const user = requireUser(req);
    return svc.updateTeam(user, req.params.teamId, parseInput(UpdateTeamRequest, req.body), writeOpts(req));
  });

  app.post<{ Params: { teamId: string } }>("/teams/:teamId/members", async (req, reply) => {
    const user = requireUser(req);
    const body = parseInput(AddMemberRequest, req.body);
    const team = await svc.addMember(user, req.params.teamId, body);
    return reply.code(201).send(team);
  });

  app.patch<{ Params: { teamId: string; userId: string } }>("/teams/:teamId/members/:userId", async (req) => {
    const user = requireUser(req);
    const { role } = parseInput(MemberRoleRequest, req.body);
    return svc.changeMemberRole(user, req.params.teamId, req.params.userId, role);
  });

  app.delete<{ Params: { teamId: string; userId: string } }>("/teams/:teamId/members/:userId", async (req) => {
    const user = requireUser(req);
    return svc.removeMember(user, req.params.teamId, req.params.userId);
  });

  /* ---------- projects ---------- */

  app.get<{ Params: { teamId: string } }>("/teams/:teamId/projects", async (req) => {
    const user = requireUser(req);
    await requireTeam(store, user, req.params.teamId, "read");
    return store.listProjects(req.params.teamId, parseInput(PageQuery, req.query));
  });

  app.post<{ Params: { teamId: string } }>("/teams/:teamId/projects", async (req, reply) => {
    const user = requireUser(req);
    const project = await svc.createProject(user, req.params.teamId, parseInput(CreateProjectRequest, req.body));
    return reply.code(201).send(project);
  });

  app.get<{ Params: { projectId: string } }>("/projects/:projectId", async (req) => {
    const user = requireUser(req);
    return (await requireProject(store, user, req.params.projectId, "read")).project;
  });

  app.patch<{ Params: { projectId: string } }>("/projects/:projectId", async (req) => {
    const user = requireUser(req);
    return svc.updateProject(user, req.params.projectId, parseInput(UpdateProjectRequest, req.body), writeOpts(req));
  });

  app.post<{ Params: { projectId: string } }>("/projects/:projectId/archive", async (req) => {
    const user = requireUser(req);
    return svc.setProjectArchived(user, req.params.projectId, true, writeOpts(req));
  });

  app.post<{ Params: { projectId: string } }>("/projects/:projectId/reopen", async (req) => {
    const user = requireUser(req);
    return svc.setProjectArchived(user, req.params.projectId, false, writeOpts(req));
  });

  /* ---------- tasks ---------- */

  app.get<{ Params: { projectId: string } }>("/projects/:projectId/tasks", async (req) => {
    const user = requireUser(req);
    await requireProject(store, user, req.params.projectId, "read");
    const q = parseInput(ListTasksQuery, req.query);
    let status: z.infer<typeof TaskStatus>[] | undefined;
    if (q.status) {
      status = q.status
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const r = TaskStatus.safeParse(s);
          if (!r.success) throw new AppError("invalid_request", `unknown status "${s}"`);
          return r.data;
        });
    }
    return store.listTasks(
      req.params.projectId,
      { status, assignee: q.assignee, label: q.label, parentId: q.parentId },
      { limit: q.limit, cursor: q.cursor },
    );
  });

  app.post<{ Params: { projectId: string } }>("/projects/:projectId/tasks", async (req, reply) => {
    const user = requireUser(req);
    const task = await svc.createTask(user, req.params.projectId, parseInput(CreateTaskRequest, req.body), writeOpts(req));
    return reply.code(201).send(task);
  });

  app.get<{ Params: { taskId: string } }>("/tasks/:taskId", async (req) => {
    const user = requireUser(req);
    const task = await store.getTask(req.params.taskId);
    if (!task) throw notFound("task");
    try {
      await requireProject(store, user, task.projectId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("task");
      throw err;
    }
    return task;
  });

  app.patch<{ Params: { taskId: string } }>("/tasks/:taskId", async (req) => {
    const user = requireUser(req);
    if (req.body && typeof req.body === "object" && "status" in req.body) {
      throw new AppError("invalid_request", "status cannot be changed with PATCH; use POST /tasks/{id}/transition", {
        field: "status",
      });
    }
    return svc.updateTask(user, req.params.taskId, parseInput(UpdateTaskRequest, req.body), writeOpts(req));
  });

  app.post<{ Params: { taskId: string } }>("/tasks/:taskId/transition", async (req) => {
    const user = requireUser(req);
    return svc.transitionTask(user, req.params.taskId, parseInput(TransitionTaskRequest, req.body), writeOpts(req));
  });

  app.post<{ Params: { taskId: string } }>("/tasks/:taskId/assign", async (req) => {
    const user = requireUser(req);
    return svc.assignTask(user, req.params.taskId, parseInput(AssignTaskRequest, req.body), writeOpts(req));
  });

  app.post<{ Params: { taskId: string } }>("/tasks/:taskId/unassign", async (req) => {
    const user = requireUser(req);
    return svc.unassignTask(user, req.params.taskId, writeOpts(req));
  });

  /* ---------- events (read-only; F-01 AC-3) ---------- */

  app.get("/events", async (req) => {
    const user = requireUser(req);
    const q = parseInput(EventsQuery, req.query);
    const scope = parseScope(q.scope);
    await requireScopeRead(store, user, scope);
    let afterSeq = q.afterSeq ?? 0;
    if (q.cursor !== undefined) {
      afterSeq = Number(q.cursor);
      if (!Number.isInteger(afterSeq) || afterSeq < 0) throw new AppError("invalid_request", "invalid cursor");
    }
    const types = q.types?.split(",").map((s) => s.trim()).filter(Boolean);
    const rows = await svc.core.storage.events.readScope(scope.id, afterSeq, q.limit + 1, types);
    const more = rows.length > q.limit;
    const items = more ? rows.slice(0, q.limit) : rows;
    return { items, nextCursor: more ? String(items[items.length - 1]!.seq) : null };
  });

  const methodNotAllowed = async () => {
    throw new AppError("invalid_request", "events are append-only and cannot be modified or deleted", undefined, 405);
  };
  for (const method of ["POST", "PUT", "PATCH", "DELETE"] as const) {
    app.route({ method, url: "/events", handler: methodNotAllowed });
    app.route({ method, url: "/events/*", handler: methodNotAllowed });
  }

}
