import type { Project, Scope, Task, Team, TeamRole, User } from "@pactui/protocol";
import { forbidden, notFound } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";

/**
 * Team-level permissions (spec/07 §2.2). Non-members get 404 (existence is not leaked);
 * members lacking the role get 403.
 */
export type TeamAction =
  | "read" // read team / project data, event log
  | "write_task" // create / modify tasks, messages
  | "manage_project" // create / archive / update projects
  | "manage_team" // rename team, settings
  | "manage_members";

const ALLOWED: Record<TeamAction, readonly TeamRole[]> = {
  read: ["owner", "maintainer", "member", "viewer"],
  write_task: ["owner", "maintainer", "member"],
  manage_project: ["owner", "maintainer"],
  manage_team: ["owner", "maintainer"],
  manage_members: ["owner"],
};

export function roleAllows(role: TeamRole, action: TeamAction): boolean {
  return ALLOWED[action].includes(role);
}

export async function requireTeam(store: ProjectionStore, user: User, teamId: string, action: TeamAction): Promise<{ team: Team; role: TeamRole }> {
  const team = await store.getTeam(teamId);
  if (!team || team.orgId !== user.orgId) throw notFound("team");
  const role = await store.getMemberRole(teamId, user.id);
  if (!role) throw notFound("team");
  if (!roleAllows(role, action)) throw forbidden(`team role "${role}" cannot ${action.replace("_", " ")}`);
  return { team, role };
}

export async function requireProject(
  store: ProjectionStore,
  user: User,
  projectId: string,
  action: TeamAction,
): Promise<{ project: Project; team: Team; role: TeamRole }> {
  const project = await store.getProject(projectId);
  if (!project) throw notFound("project");
  try {
    const { team, role } = await requireTeam(store, user, project.teamId, action);
    return { project, team, role };
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "not_found") throw notFound("project");
    throw err;
  }
}

export async function requireTask(
  store: ProjectionStore,
  user: User,
  taskId: string,
  action: TeamAction,
): Promise<{ task: Task; project: Project; role: TeamRole }> {
  const task = await store.getTask(taskId);
  if (!task) throw notFound("task");
  try {
    const { project, role } = await requireProject(store, user, task.projectId, action);
    return { task, project, role };
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "not_found") throw notFound("task");
    throw err;
  }
}

/** Read access to an event scope (REST /events and WS subscribe). */
export async function requireScopeRead(store: ProjectionStore, user: User, scope: Scope): Promise<void> {
  switch (scope.kind) {
    case "org":
      if (scope.id !== user.orgId) throw notFound("scope");
      if (user.orgRole !== "owner" && user.orgRole !== "admin" && user.orgRole !== "auditor") throw forbidden();
      return;
    case "team":
      await requireTeam(store, user, scope.id, "read");
      return;
    case "project":
      await requireProject(store, user, scope.id, "read");
      return;
  }
}
