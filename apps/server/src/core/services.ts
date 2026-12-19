import {
  canTransition,
  newId,
  rankBetween,
  CreateProjectRequest,
  CreateTaskRequest,
  RegisterRequest,
  SetupRequest,
  type Actor,
  type AcceptanceCriterion,
  type Assignee,
  CreateWorkspaceRequest,
  type CreateTeamRequest,
  type Project,
  type Task,
  type TaskStatus,
  type UpdateWorkspaceRequest,
  type Workspace,
  type WorkspaceRole,
  type TransitionTaskRequest,
  type UpdateProjectRequest,
  type UpdateTaskRequest,
  type UpdateTeamRequest,
  type User,
} from "@pactui/protocol";
import type { z } from "zod";
import { hashPassword, issueSessionToken, verifyPassword } from "../auth/auth.js";
import { AppError, conflict, forbidden, notFound } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import { actorOf, requireProject, requireProjectFor, requireTaskFor, requireWorkspace, type Caller } from "./access.js";
import type { CommandContext, Core } from "./core.js";
import { validateWorkdir } from "./validate.js";
import { provisionWorkspace, publishBuiltins } from "./provision.js";
import { releaseBlockers, validateBlockers } from "./blockers.js";

/** Write preconditions shared by modifying requests (spec/03 §1). */
export interface WriteOpts {
  /** If-Match: the entity's current `version` must equal this. */
  ifMatch?: number | undefined;
  /** Expected head seq of the entity's scope. */
  expectedSeq?: number | undefined;
}

const userActor = (u: User): Actor => ({ kind: "user", id: u.id });

function checkIfMatch(entity: { version: number }, opts: WriteOpts) {
  if (opts.ifMatch !== undefined && opts.ifMatch !== entity.version) {
    throw conflict("entity version mismatch", { expected: opts.ifMatch, actual: entity.version });
  }
}

async function load<T>(p: Promise<T | null>, what: string): Promise<T> {
  const v = await p;
  if (!v) throw notFound(what);
  return v;
}

const RANK_RE = /^[0-9a-z]+$/;
function checkRank(rank: string) {
  if (!RANK_RE.test(rank)) throw new AppError("validation_failed", "rank must be a non-empty base-36 string", { rank });
}

export class Services {
  constructor(readonly core: Core) {}

  private get store(): ProjectionStore {
    return this.core.storage.projections;
  }

  async isSetUp(): Promise<boolean> {
    return (await this.store.getDefaultOrg()) !== null;
  }

  /* ---------------- setup & users ---------------- */

  /** First launch (F-03 AC-1): org + owner user + first workspace (provisioned); returns a session token. */
  async setup(input: z.input<typeof SetupRequest>): Promise<{ token: string; user: User }> {
    const req = SetupRequest.parse(input);
    const passwordHash = await hashPassword(req.password);
    const orgId = newId("org");
    const userId = newId("user");
    const workspaceId = newId("workspace");
    const actor: Actor = { kind: "user", id: userId };
    const { result } = await this.core.execute(actor, async (ctx) => {
      if (await ctx.tx.projections.getDefaultOrg()) throw conflict("setup has already been completed");
      const orgScope = { kind: "org", id: orgId } as const;
      await ctx.emit(orgScope, "org.created", { name: req.orgName, edition: req.edition }, { expectedSeq: 0 });
      await ctx.emit(orgScope, "user.registered", {
        userId,
        email: req.email.toLowerCase(),
        displayName: req.displayName,
        orgRole: "owner",
      });
      await ctx.tx.auth.setPasswordHash(userId, passwordHash);
      await publishBuiltins(ctx, orgId);
      const name = req.workspaceName ?? req.teamName ?? "個人開發";
      const scope = { kind: "workspace", id: workspaceId } as const;
      await ctx.emit(scope, "workspace.created", { orgId, name, description: "", icon: null, templateRef: null }, { expectedSeq: 0 });
      await ctx.emit(scope, "workspace.member_added", { userId, role: "owner" });
      await provisionWorkspace(ctx, workspaceId);
      const token = await issueSessionToken(ctx.tx, userId);
      return { token, user: await load(ctx.tx.projections.getUser(userId), "user") };
    });
    return result;
  }

  /**
   * Registers a local account in the org. No public endpoint yet (invites arrive with F-04/F-31);
   * used by the dev seed and tests.
   */
  async registerUser(
    actorUser: User | null,
    input: { email: string; displayName: string; password: string; orgRole?: User["orgRole"] },
  ): Promise<User> {
    const passwordHash = await hashPassword(input.password);
    const org = await load(this.store.getDefaultOrg(), "org");
    const userId = newId("user");
    const { result } = await this.core.execute(actorUser ? userActor(actorUser) : { kind: "system", id: "system" }, async (ctx) => {
      if (await ctx.tx.projections.getUserByEmail(input.email)) throw conflict("email already registered");
      await ctx.emit({ kind: "org", id: org.id }, "user.registered", {
        userId,
        email: input.email.toLowerCase(),
        displayName: input.displayName,
        orgRole: input.orgRole ?? "member",
      });
      await ctx.tx.auth.setPasswordHash(userId, passwordHash);
      return load(ctx.tx.projections.getUser(userId), "user");
    });
    return result;
  }

  /**
   * Self sign-up (POST /auth/register). Allowed while org setting `registrationOpen` is not false; the
   * account joins as `member` and, unless `registrationCreatesWorkspace` is false, gets a personal workspace.
   */
  async register(input: z.input<typeof RegisterRequest>): Promise<{ token: string; user: User }> {
    const req = RegisterRequest.parse(input);
    const org = await load(this.store.getDefaultOrg(), "org");
    if (org.settings.registrationOpen === false) throw forbidden("registration is closed");
    const user = await this.registerUser(null, { email: req.email, displayName: req.displayName, password: req.password });
    const membersMayCreate = !(org.edition === "team" && org.settings.membersCanCreateTeams === false);
    if (org.settings.registrationCreatesWorkspace !== false && membersMayCreate) {
      await this.createWorkspace(user, { name: `${user.displayName} 的工作空間` });
    }
    const token = await this.core.storage.transaction((tx) => issueSessionToken(tx, user.id));
    return { token, user };
  }

  /**
   * Makes sure the configured root account exists (PACTUI_ROOT_* or the dev seed). Creates it when
   * missing, promotes an existing account with that email to root, and resets its password when it no
   * longer matches. No-op before first-launch setup.
   */
  async ensureRoot(input: { email: string; password: string; displayName: string }): Promise<User | null> {
    if (!(await this.isSetUp())) return null;
    const existing = await this.store.getUserByEmail(input.email);
    if (!existing) return this.registerUser(null, { ...input, orgRole: "root" });
    const system: Actor = { kind: "system", id: "system" };
    const hash = await this.core.storage.auth.getPasswordHash(existing.id);
    const passwordOk = await verifyPassword(hash, input.password);
    const newHash = passwordOk ? null : await hashPassword(input.password);
    if (existing.orgRole === "root" && existing.status !== "disabled" && passwordOk) return existing;
    const { result } = await this.core.execute(system, async (ctx) => {
      const orgScope = { kind: "org", id: existing.orgId } as const;
      if (existing.orgRole !== "root") {
        await ctx.emit(orgScope, "user.role_changed", { userId: existing.id, from: existing.orgRole, to: "root" });
      }
      if (existing.status === "disabled") await ctx.emit(orgScope, "user.enabled", { userId: existing.id });
      if (newHash) {
        await ctx.tx.auth.setPasswordHash(existing.id, newHash);
        await ctx.emit(orgScope, "user.password_reset", { userId: existing.id });
      }
      return load(ctx.tx.projections.getUser(existing.id), "user");
    });
    return result;
  }

  /* ---------------- workspaces (spec/09 §7.2, W1-A) ---------------- */

  /**
   * Any signed-in user may create a workspace (Personal mode: switch between several, §5). Built-in
   * modules are installed, a default executor is created, and the rail starts with 流程.
   */
  async createWorkspace(user: User, input: z.input<typeof CreateWorkspaceRequest>): Promise<Workspace> {
    const req = CreateWorkspaceRequest.parse(input);
    const org = await load(this.store.getOrg(user.orgId), "org");
    if (org.edition === "team") {
      const canCreate =
        user.orgRole === "owner" || user.orgRole === "admin" || (user.orgRole === "member" && org.settings.membersCanCreateTeams !== false);
      if (!canCreate) throw forbidden("org role cannot create workspaces");
    }
    const workspaceId = newId("workspace");
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      await publishBuiltins(ctx, user.orgId);
      const scope = { kind: "workspace", id: workspaceId } as const;
      await ctx.emit(
        scope,
        "workspace.created",
        { orgId: user.orgId, name: req.name, description: req.description, icon: req.icon, templateRef: null },
        { expectedSeq: 0 },
      );
      await ctx.emit(scope, "workspace.member_added", { userId: user.id, role: "owner" });
      await provisionWorkspace(ctx, workspaceId);
      return load(ctx.tx.projections.getWorkspace(workspaceId), "workspace");
    });
    return result;
  }

  /** @deprecated `/teams` alias (one version). */
  async createTeam(user: User, req: CreateTeamRequest): Promise<Workspace> {
    return this.createWorkspace(user, { name: req.name });
  }

  async updateWorkspace(user: User, workspaceId: string, req: UpdateWorkspaceRequest, opts: WriteOpts = {}): Promise<Workspace> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_workspace");
      checkIfMatch(workspace, opts);
      const scope = { kind: "workspace", id: workspace.id } as const;
      let expectedSeq = opts.expectedSeq;
      const changes: { name?: string; description?: string; icon?: string | null } = {};
      if (req.name !== undefined && req.name !== workspace.name) changes.name = req.name;
      if (req.description !== undefined && req.description !== workspace.description) changes.description = req.description;
      if (req.icon !== undefined && req.icon !== workspace.icon) changes.icon = req.icon;
      if (Object.keys(changes).length) {
        await ctx.emit(scope, "workspace.updated", changes, { expectedSeq });
        expectedSeq = undefined;
      }
      if (req.settings !== undefined) {
        await ctx.emit(scope, "workspace.settings_changed", { settings: req.settings }, { expectedSeq });
      }
      return load(ctx.tx.projections.getWorkspace(workspace.id), "workspace");
    });
    return result;
  }

  /** @deprecated `/teams` alias. */
  async updateTeam(user: User, teamId: string, req: UpdateTeamRequest, opts: WriteOpts = {}): Promise<Workspace> {
    return this.updateWorkspace(user, teamId, req, opts);
  }

  /** Archive (read-only, hidden from the switcher) or reopen. Refused while a run is executing. */
  async setWorkspaceArchived(user: User, workspaceId: string, archived: boolean, opts: WriteOpts = {}): Promise<Workspace> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace, role } = await requireWorkspace(store, user, workspaceId, "read");
      if (role !== "owner") throw forbidden("only an owner can archive or reopen a workspace");
      checkIfMatch(workspace, opts);
      if ((workspace.status === "archived") === archived) return workspace;
      if (archived) {
        const active = (await store.listRunsByStatus(["pending", "running", "waiting_decision"])).filter((r) => r.projectId);
        for (const r of active) {
          const p = await store.getProject(r.projectId);
          if (p?.workspaceId === workspace.id) throw new AppError("validation_failed", "a run is still executing in this workspace", { runId: r.id });
        }
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, archived ? "workspace.archived" : "workspace.reopened", {}, { expectedSeq: opts.expectedSeq });
      return load(store.getWorkspace(workspace.id), "workspace");
    });
    return result;
  }

  async addMember(user: User, workspaceId: string, req: { userId?: string; email?: string; role: WorkspaceRole }): Promise<Workspace> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_members");
      const target = req.userId
        ? await ctx.tx.projections.getUser(req.userId)
        : req.email
          ? await ctx.tx.projections.getUserByEmail(req.email)
          : null;
      if (!target || target.orgId !== workspace.orgId) throw notFound("user");
      if (workspace.members.some((m) => m.userId === target.id)) throw conflict("user is already a member");
      await ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.member_added", { userId: target.id, role: req.role });
      return load(ctx.tx.projections.getWorkspace(workspace.id), "workspace");
    });
    return result;
  }

  async changeMemberRole(user: User, workspaceId: string, memberId: string, role: WorkspaceRole): Promise<Workspace> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_members");
      const member = workspace.members.find((m) => m.userId === memberId);
      if (!member) throw notFound("member");
      if (member.role === role) return workspace;
      if (member.role === "owner" && workspace.members.filter((m) => m.role === "owner").length === 1) {
        throw new AppError("validation_failed", "cannot demote the last owner");
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.member_role_changed", { userId: member.userId, from: member.role, to: role });
      return load(ctx.tx.projections.getWorkspace(workspace.id), "workspace");
    });
    return result;
  }

  async removeMember(user: User, workspaceId: string, memberId: string): Promise<Workspace> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_members");
      const member = workspace.members.find((m) => m.userId === memberId);
      if (!member) throw notFound("member");
      if (member.role === "owner" && workspace.members.filter((m) => m.role === "owner").length === 1) {
        throw new AppError("validation_failed", "cannot remove the last owner");
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.member_removed", { userId: member.userId });
      return load(ctx.tx.projections.getWorkspace(workspace.id), "workspace");
    });
    return result;
  }

  /* ---------------- projects ---------------- */

  /** Writes `project.created` in the project scope and `workspace.project_listed` in the workspace scope. */
  async createProject(user: User, workspaceId: string, input: z.input<typeof CreateProjectRequest>): Promise<Project> {
    const req = CreateProjectRequest.parse(input);
    const projectId = newId("project");
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_project");
      const scope = { kind: "project", id: projectId } as const;
      await ctx.emit(scope, "project.created", { workspaceId: workspace.id, name: req.name, goal: req.goal }, { expectedSeq: 0 });
      const wanted = req.workdir ?? req.workspace;
      if (wanted) {
        const workdir = await validateWorkdir(ctx.tx.projections, workspace.id, wanted);
        await ctx.emit(scope, "project.workdir_bound", { workdir });
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.project_listed", { projectId, name: req.name });
      return load(ctx.tx.projections.getProject(projectId), "project");
    });
    return result;
  }

  async updateProject(user: User, projectId: string, req: UpdateProjectRequest, opts: WriteOpts = {}): Promise<Project> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "manage_project");
      if (project.status === "archived") throw new AppError("project_archived", "project is archived");
      checkIfMatch(project, opts);
      const changes: { name?: string; goal?: string } = {};
      if (req.name !== undefined && req.name !== project.name) changes.name = req.name;
      if (req.goal !== undefined && req.goal !== project.goal) changes.goal = req.goal;
      if (Object.keys(changes).length === 0) return project;
      await ctx.emit({ kind: "project", id: project.id }, "project.updated", changes, { expectedSeq: opts.expectedSeq });
      return load(ctx.tx.projections.getProject(project.id), "project");
    });
    return result;
  }

  /** Archive / reopen; a no-op when the project is already in the requested state. */
  async setProjectArchived(user: User, projectId: string, archived: boolean, opts: WriteOpts = {}): Promise<Project> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "manage_project");
      checkIfMatch(project, opts);
      if ((project.status === "archived") === archived) return project;
      const scope = { kind: "project", id: project.id } as const;
      if (archived) await ctx.emit(scope, "project.archived", {}, { expectedSeq: opts.expectedSeq });
      else await ctx.emit(scope, "project.reopened", {}, { expectedSeq: opts.expectedSeq });
      return load(ctx.tx.projections.getProject(project.id), "project");
    });
    return result;
  }

  /* ---------------- tasks ---------------- */

  private async writableProject(ctx: CommandContext, caller: Caller, projectId: string) {
    const r = await requireProjectFor(ctx.tx.projections, caller, projectId, "write_task");
    if (r.project.status === "archived") throw new AppError("project_archived", "project is archived");
    return r;
  }

  private async writableTask(ctx: CommandContext, caller: Caller, taskId: string, opts: WriteOpts) {
    const r = await requireTaskFor(ctx.tx.projections, caller, taskId, "write_task");
    if (r.project.status === "archived") throw new AppError("project_archived", "project is archived");
    checkIfMatch(r.task, opts);
    return r;
  }

  private async validateAssignee(ctx: CommandContext, workspaceId: string, assignee: Assignee) {
    if (assignee.kind === "user") {
      const role = await ctx.tx.projections.getMemberRole(workspaceId, assignee.id);
      if (!role) throw new AppError("validation_failed", "assignee is not a member of the workspace", { assignee });
    } else {
      const w = await ctx.tx.projections.getWorker(assignee.id);
      if (!w || w.workspaceId !== workspaceId || w.status === "retired") throw new AppError("validation_failed", "worker not found in this workspace", { assignee });
    }
  }

  async createTask(caller: Caller, projectId: string, input: z.input<typeof CreateTaskRequest>, opts: WriteOpts = {}): Promise<Task> {
    const req = CreateTaskRequest.parse(input);
    const taskId = newId("task");
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { project } = await this.writableProject(ctx, caller, projectId);
      const store = ctx.tx.projections;
      if (req.parentId) {
        const parent = await store.getTask(req.parentId);
        if (!parent || parent.projectId !== project.id) {
          throw new AppError("validation_failed", "parent task not found in this project", { parentId: req.parentId });
        }
      }
      if (req.assignee) await this.validateAssignee(ctx, project.workspaceId, req.assignee);
      const blockedBy = await validateBlockers(store, project.id, taskId, req.blockedBy);
      const number = (await store.maxTaskNumber(project.id)) + 1;
      const rank = rankBetween(await store.maxRank(project.id, req.status), null);
      const acceptanceCriteria: AcceptanceCriterion[] = req.acceptanceCriteria.map((c, i) => ({
        id: `ac${i + 1}`,
        text: c.text,
        met: false,
        level: c.level ?? "manual",
        evidence: null,
      }));
      const scope = { kind: "project", id: project.id } as const;
      await ctx.emit(
        scope,
        "task.created",
        {
          taskId,
          number,
          title: req.title,
          description: req.description,
          acceptanceCriteria,
          status: req.status,
          parentId: req.parentId,
          labels: req.labels,
          rank,
          ...(blockedBy.length ? { blockedBy } : {}),
        },
        { expectedSeq: opts.expectedSeq, correlationId: taskId },
      );
      if (req.assignee) await ctx.emit(scope, "task.assigned", { taskId, assignee: req.assignee }, { correlationId: taskId });
      return load(store.getTask(taskId), "task");
    });
    return result;
  }

  /** PATCH /tasks/{id}: never changes status (use transition). */
  async updateTask(caller: Caller, taskId: string, req: UpdateTaskRequest, opts: WriteOpts = {}): Promise<Task> {
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { task } = await this.writableTask(ctx, caller, taskId, opts);
      const changes: Omit<UpdateTaskRequest, never> = {};
      if (req.title !== undefined && req.title !== task.title) changes.title = req.title;
      if (req.description !== undefined && req.description !== task.description) changes.description = req.description;
      if (req.labels !== undefined && JSON.stringify(req.labels) !== JSON.stringify(task.labels)) changes.labels = req.labels;
      if (req.acceptanceCriteria !== undefined && JSON.stringify(req.acceptanceCriteria) !== JSON.stringify(task.acceptanceCriteria)) {
        const ids = new Set(req.acceptanceCriteria.map((c) => c.id));
        if (ids.size !== req.acceptanceCriteria.length) throw new AppError("validation_failed", "duplicate acceptance criterion id");
        changes.acceptanceCriteria = req.acceptanceCriteria;
      }
      if (req.rank !== undefined && req.rank !== task.rank) {
        checkRank(req.rank);
        changes.rank = req.rank;
      }
      if (req.blockedBy !== undefined && JSON.stringify(req.blockedBy) !== JSON.stringify(task.blockedBy)) {
        changes.blockedBy = await validateBlockers(ctx.tx.projections, task.projectId, task.id, req.blockedBy);
      }
      if (Object.keys(changes).length === 0) return task;
      await ctx.emit(
        { kind: "project", id: task.projectId },
        "task.updated",
        { taskId: task.id, ...changes },
        { expectedSeq: opts.expectedSeq, correlationId: task.id },
      );
      return load(ctx.tx.projections.getTask(task.id), "task");
    });
    return result;
  }

  /** Status change via the state machine (spec/02 §4.4); anything else → 422 invalid_transition. */
  async transitionTask(caller: Caller, taskId: string, req: TransitionTaskRequest, opts: WriteOpts = {}): Promise<Task> {
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { task } = await this.writableTask(ctx, caller, taskId, opts);
      const from: TaskStatus = task.status;
      if (!canTransition(from, req.to)) {
        throw new AppError("invalid_transition", `${from} → ${req.to} is not an allowed transition`, { from, to: req.to });
      }
      // F-07 AC-4: finishing a review with unmet criteria needs an explicit reason.
      if (
        from === "in_review" &&
        req.to === "done" &&
        task.acceptanceCriteria.some((c) => !c.met) &&
        !req.reason?.trim()
      ) {
        throw new AppError("validation_failed", "acceptance criteria not all met; a reason is required", {
          field: "reason",
        });
      }
      // from !== to, so the task is not in the target column yet: append after its last card.
      let rank = req.rank;
      if (rank !== undefined) checkRank(rank);
      else rank = rankBetween(await ctx.tx.projections.maxRank(task.projectId, req.to), null);
      const scope = { kind: "project", id: task.projectId } as const;
      await ctx.emit(
        scope,
        "task.status_changed",
        { taskId: task.id, from, to: req.to, ...(req.reason ? { reason: req.reason } : {}) },
        { expectedSeq: opts.expectedSeq, correlationId: task.id },
      );
      if (rank !== task.rank) await ctx.emit(scope, "task.updated", { taskId: task.id, rank }, { correlationId: task.id });
      if (req.to === "done") await releaseBlockers(ctx, task.projectId, { kind: "task", id: task.id });
      return load(ctx.tx.projections.getTask(task.id), "task");
    });
    return result;
  }

  async assignTask(caller: Caller, taskId: string, assignee: Assignee, opts: WriteOpts = {}): Promise<Task> {
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { task, project } = await this.writableTask(ctx, caller, taskId, opts);
      await this.validateAssignee(ctx, project.workspaceId, assignee);
      if (task.assignee && task.assignee.kind === assignee.kind && task.assignee.id === assignee.id) return task;
      await ctx.emit(
        { kind: "project", id: task.projectId },
        "task.assigned",
        { taskId: task.id, assignee },
        { expectedSeq: opts.expectedSeq, correlationId: task.id },
      );
      return load(ctx.tx.projections.getTask(task.id), "task");
    });
    return result;
  }

  async unassignTask(caller: Caller, taskId: string, opts: WriteOpts = {}): Promise<Task> {
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const { task } = await this.writableTask(ctx, caller, taskId, opts);
      if (!task.assignee) return task;
      await ctx.emit(
        { kind: "project", id: task.projectId },
        "task.unassigned",
        { taskId: task.id },
        { expectedSeq: opts.expectedSeq, correlationId: task.id },
      );
      return load(ctx.tx.projections.getTask(task.id), "task");
    });
    return result;
  }
}
