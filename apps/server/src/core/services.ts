import {
  canTransition,
  newId,
  rankBetween,
  CreateProjectRequest,
  CreateTaskRequest,
  SetupRequest,
  type Actor,
  type AcceptanceCriterion,
  type Assignee,
  type CreateTeamRequest,
  type Project,
  type Task,
  type TaskStatus,
  type Team,
  type TeamRole,
  type TransitionTaskRequest,
  type UpdateProjectRequest,
  type UpdateTaskRequest,
  type UpdateTeamRequest,
  type User,
} from "@pactui/protocol";
import type { z } from "zod";
import { hashPassword, issueSessionToken } from "../auth/auth.js";
import { AppError, conflict, forbidden, notFound } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import { actorOf, requireProject, requireProjectFor, requireTaskFor, requireTeam, type Caller } from "./access.js";
import type { CommandContext, Core } from "./core.js";
import { validateWorkspace } from "./validate.js";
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

  /** First launch (F-03 AC-1): org + owner user + first team; returns a session token. */
  async setup(input: z.input<typeof SetupRequest>): Promise<{ token: string; user: User }> {
    const req = SetupRequest.parse(input);
    const passwordHash = await hashPassword(req.password);
    const orgId = newId("org");
    const userId = newId("user");
    const teamId = newId("team");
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
      const teamScope = { kind: "team", id: teamId } as const;
      await ctx.emit(teamScope, "team.created", { orgId, name: req.teamName }, { expectedSeq: 0 });
      await ctx.emit(teamScope, "team.member_added", { userId, role: "owner" });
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

  /* ---------------- teams ---------------- */

  async createTeam(user: User, req: CreateTeamRequest): Promise<Team> {
    const org = await load(this.store.getOrg(user.orgId), "org");
    const canCreate =
      user.orgRole === "owner" || user.orgRole === "admin" || (user.orgRole === "member" && org.settings.membersCanCreateTeams === true);
    if (!canCreate) throw forbidden("org role cannot create teams");
    const teamId = newId("team");
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const scope = { kind: "team", id: teamId } as const;
      await ctx.emit(scope, "team.created", { orgId: user.orgId, name: req.name }, { expectedSeq: 0 });
      await ctx.emit(scope, "team.member_added", { userId: user.id, role: "owner" });
      return load(ctx.tx.projections.getTeam(teamId), "team");
    });
    return result;
  }

  async updateTeam(user: User, teamId: string, req: UpdateTeamRequest, opts: WriteOpts = {}): Promise<Team> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { team } = await requireTeam(ctx.tx.projections, user, teamId, "manage_team");
      checkIfMatch(team, opts);
      const scope = { kind: "team", id: team.id } as const;
      let expectedSeq = opts.expectedSeq;
      if (req.name !== undefined && req.name !== team.name) {
        await ctx.emit(scope, "team.renamed", { name: req.name }, { expectedSeq });
        expectedSeq = undefined;
      }
      if (req.settings !== undefined) {
        await ctx.emit(scope, "team.settings_changed", { settings: req.settings }, { expectedSeq });
      }
      return load(ctx.tx.projections.getTeam(team.id), "team");
    });
    return result;
  }

  async addMember(user: User, teamId: string, req: { userId?: string; email?: string; role: TeamRole }): Promise<Team> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { team } = await requireTeam(ctx.tx.projections, user, teamId, "manage_members");
      const target = req.userId
        ? await ctx.tx.projections.getUser(req.userId)
        : req.email
          ? await ctx.tx.projections.getUserByEmail(req.email)
          : null;
      if (!target || target.orgId !== team.orgId) throw notFound("user");
      if (team.members.some((m) => m.userId === target.id)) throw conflict("user is already a member");
      await ctx.emit({ kind: "team", id: team.id }, "team.member_added", { userId: target.id, role: req.role });
      return load(ctx.tx.projections.getTeam(team.id), "team");
    });
    return result;
  }

  async changeMemberRole(user: User, teamId: string, memberId: string, role: TeamRole): Promise<Team> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { team } = await requireTeam(ctx.tx.projections, user, teamId, "manage_members");
      const member = team.members.find((m) => m.userId === memberId);
      if (!member) throw notFound("member");
      if (member.role === role) return team;
      if (member.role === "owner" && team.members.filter((m) => m.role === "owner").length === 1) {
        throw new AppError("validation_failed", "cannot demote the last owner");
      }
      await ctx.emit({ kind: "team", id: team.id }, "team.member_role_changed", { userId: member.userId, from: member.role, to: role });
      return load(ctx.tx.projections.getTeam(team.id), "team");
    });
    return result;
  }

  async removeMember(user: User, teamId: string, memberId: string): Promise<Team> {
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { team } = await requireTeam(ctx.tx.projections, user, teamId, "manage_members");
      const member = team.members.find((m) => m.userId === memberId);
      if (!member) throw notFound("member");
      if (member.role === "owner" && team.members.filter((m) => m.role === "owner").length === 1) {
        throw new AppError("validation_failed", "cannot remove the last owner");
      }
      await ctx.emit({ kind: "team", id: team.id }, "team.member_removed", { userId: member.userId });
      return load(ctx.tx.projections.getTeam(team.id), "team");
    });
    return result;
  }

  /* ---------------- projects ---------------- */

  /** Writes `project.created` in the project scope and `team.project_listed` in the team scope. */
  async createProject(user: User, teamId: string, input: z.input<typeof CreateProjectRequest>): Promise<Project> {
    const req = CreateProjectRequest.parse(input);
    const projectId = newId("project");
    const { result } = await this.core.execute(userActor(user), async (ctx) => {
      const { team } = await requireTeam(ctx.tx.projections, user, teamId, "manage_project");
      const scope = { kind: "project", id: projectId } as const;
      await ctx.emit(scope, "project.created", { teamId: team.id, name: req.name, goal: req.goal }, { expectedSeq: 0 });
      if (req.workspace) {
        const workspace = await validateWorkspace(ctx.tx.projections, team.id, req.workspace);
        await ctx.emit(scope, "project.workspace_bound", { workspace });
      }
      await ctx.emit({ kind: "team", id: team.id }, "team.project_listed", { projectId, name: req.name });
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

  private async validateAssignee(ctx: CommandContext, teamId: string, assignee: Assignee) {
    if (assignee.kind === "user") {
      const role = await ctx.tx.projections.getMemberRole(teamId, assignee.id);
      if (!role) throw new AppError("validation_failed", "assignee is not a member of the team", { assignee });
    } else if (!/^wkr_[0-9A-HJKMNP-TV-Z]{26}$/.test(assignee.id)) {
      throw new AppError("validation_failed", "invalid worker id", { assignee });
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
      if (req.assignee) await this.validateAssignee(ctx, project.teamId, req.assignee);
      const blockedBy = await validateBlockers(store, project.id, taskId, req.blockedBy);
      const number = (await store.maxTaskNumber(project.id)) + 1;
      const rank = rankBetween(await store.maxRank(project.id, req.status), null);
      const acceptanceCriteria: AcceptanceCriterion[] = req.acceptanceCriteria.map((c, i) => ({
        id: `ac${i + 1}`,
        text: c.text,
        met: false,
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
      await this.validateAssignee(ctx, project.teamId, assignee);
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
