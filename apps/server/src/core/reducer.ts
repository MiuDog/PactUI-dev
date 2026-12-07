import type { Org, PactEvent, Project, Task, Team, User } from "@pactui/protocol";
import type { ProjectionStore } from "../storage/types.js";

/**
 * Applies one event to the projections. Deterministic: the result depends only on the event and the
 * current projection state, so replaying the log rebuilds identical projections (F-01 AC-4).
 * Timestamps come from `occurredAt`; `version` is the entity's last event seq in its scope.
 */
export async function applyEvent(store: ProjectionStore, e: PactEvent): Promise<void> {
  const at = e.occurredAt;
  const meta = { updatedAt: at, version: e.seq };

  switch (e.type) {
    /* ---------- org scope ---------- */
    case "org.created": {
      const org: Org = {
        id: e.scope.id as Org["id"],
        name: e.payload.name,
        edition: e.payload.edition,
        settings: {},
        createdAt: at,
        ...meta,
      };
      return store.putOrg(org);
    }
    case "org.edition_changed": {
      const org = await must(store.getOrg(e.scope.id), e);
      return store.putOrg({ ...org, edition: e.payload.to, ...meta });
    }
    case "user.registered": {
      const user: User = {
        id: e.payload.userId,
        orgId: e.scope.id as User["orgId"],
        email: e.payload.email.toLowerCase(),
        displayName: e.payload.displayName,
        orgRole: e.payload.orgRole,
        createdAt: at,
        ...meta,
      };
      return store.putUser(user);
    }
    case "user.theme_changed": {
      // Theme preference is not part of the User read model yet; still bump the user's version.
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, ...meta });
    }

    /* ---------- team scope ---------- */
    case "team.created": {
      const team: Team = {
        id: e.scope.id as Team["id"],
        orgId: e.payload.orgId,
        name: e.payload.name,
        members: [],
        settings: {},
        createdAt: at,
        ...meta,
      };
      return store.putTeam(team);
    }
    case "team.renamed": {
      const team = await must(store.getTeam(e.scope.id), e);
      return store.putTeam({ ...team, name: e.payload.name, ...meta });
    }
    case "team.settings_changed": {
      const team = await must(store.getTeam(e.scope.id), e);
      return store.putTeam({ ...team, settings: { ...team.settings, ...e.payload.settings }, ...meta });
    }
    case "team.member_added": {
      const team = await must(store.getTeam(e.scope.id), e);
      const members = team.members.filter((m) => m.userId !== e.payload.userId);
      members.push({ userId: e.payload.userId, role: e.payload.role });
      return store.putTeam({ ...team, members, ...meta });
    }
    case "team.member_role_changed": {
      const team = await must(store.getTeam(e.scope.id), e);
      const members = team.members.map((m) => (m.userId === e.payload.userId ? { ...m, role: e.payload.to } : m));
      return store.putTeam({ ...team, members, ...meta });
    }
    case "team.member_removed": {
      const team = await must(store.getTeam(e.scope.id), e);
      const members = team.members.filter((m) => m.userId !== e.payload.userId);
      return store.putTeam({ ...team, members, ...meta });
    }
    case "team.project_listed":
      // Team-side catalogue pointer; the project projection is built from its own scope.
      return;

    /* ---------- project scope ---------- */
    case "project.created": {
      const project: Project = {
        id: e.scope.id as Project["id"],
        teamId: e.payload.teamId,
        name: e.payload.name,
        goal: e.payload.goal,
        status: "active",
        workspace: null,
        members: [],
        modules: [],
        createdAt: at,
        ...meta,
      };
      return store.putProject(project);
    }
    case "project.updated": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({
        ...p,
        ...(e.payload.name !== undefined ? { name: e.payload.name } : {}),
        ...(e.payload.goal !== undefined ? { goal: e.payload.goal } : {}),
        ...meta,
      });
    }
    case "project.archived": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({ ...p, status: "archived", ...meta });
    }
    case "project.reopened": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({ ...p, status: "active", ...meta });
    }
    case "project.workspace_bound": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({ ...p, workspace: e.payload.workspace, ...meta });
    }
    case "project.module_installed": {
      const p = await must(store.getProject(e.scope.id), e);
      const modules = p.modules.filter((m) => m.id !== e.payload.moduleId);
      modules.push({ id: e.payload.moduleId, version: e.payload.version });
      return store.putProject({ ...p, modules, ...meta });
    }
    case "project.module_removed": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({ ...p, modules: p.modules.filter((m) => m.id !== e.payload.moduleId), ...meta });
    }

    case "task.created": {
      const task: Task = {
        id: e.payload.taskId,
        projectId: e.scope.id as Task["projectId"],
        number: e.payload.number,
        title: e.payload.title,
        description: e.payload.description,
        acceptanceCriteria: e.payload.acceptanceCriteria,
        status: e.payload.status,
        assignee: null,
        parentId: e.payload.parentId,
        labels: e.payload.labels,
        rank: e.payload.rank,
        blockedBy: [],
        createdAt: at,
        ...meta,
      };
      return store.putTask(task);
    }
    case "task.updated": {
      const t = await must(store.getTask(e.payload.taskId), e);
      const { taskId: _id, ...changes } = e.payload;
      const defined = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
      return store.putTask({ ...t, ...defined, ...meta });
    }
    case "task.assigned": {
      const t = await must(store.getTask(e.payload.taskId), e);
      return store.putTask({ ...t, assignee: e.payload.assignee, ...meta });
    }
    case "task.unassigned": {
      const t = await must(store.getTask(e.payload.taskId), e);
      return store.putTask({ ...t, assignee: null, ...meta });
    }
    case "task.status_changed": {
      const t = await must(store.getTask(e.payload.taskId), e);
      return store.putTask({ ...t, status: e.payload.to, ...meta });
    }
    case "task.criterion_met": {
      const t = await must(store.getTask(e.payload.taskId), e);
      const acceptanceCriteria = t.acceptanceCriteria.map((c) => (c.id === e.payload.criterionId ? { ...c, met: true } : c));
      return store.putTask({ ...t, acceptanceCriteria, ...meta });
    }

    case "access.denied":
      // Audit-only event; no projection.
      return;

    default: {
      const unknownType: never = e;
      throw new Error(`reducer: unhandled event type ${(unknownType as PactEvent).type}`);
    }
  }
}

async function must<T>(p: Promise<T | null>, e: PactEvent): Promise<T> {
  const v = await p;
  if (!v) throw new Error(`reducer: ${e.type} (seq ${e.seq} in ${e.scope.id}) refers to a missing entity`);
  return v;
}
