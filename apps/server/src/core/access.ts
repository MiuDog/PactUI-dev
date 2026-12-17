import type { Actor, Project, Scope, Task, Workspace, WorkspaceRole, User } from "@pactui/protocol";
import { AppError, forbidden, notFound } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";

/**
 * Workspace-level permissions (spec/07 §2.2). Non-members get 404 (existence is not leaked);
 * members lacking the role get 403.
 */
export type WorkspaceAction =
  | "read" // read workspace / project data, event log
  | "write_task" // create / modify tasks, messages
  | "manage_project" // create / archive / update projects
  | "manage_workspace" // rename workspace, settings, core capabilities
  | "manage_members"
  | "run" // start / cancel runs, post run messages, resolve decisions (spec/07 §2.2)
  | "manage_agents"; // runners, environments, agent sources, harnesses

const ALLOWED: Record<WorkspaceAction, readonly WorkspaceRole[]> = {
  read: ["owner", "maintainer", "member", "viewer"],
  write_task: ["owner", "maintainer", "member"],
  manage_project: ["owner", "maintainer"],
  manage_workspace: ["owner", "maintainer"],
  manage_members: ["owner"],
  run: ["owner", "maintainer", "member"],
  manage_agents: ["owner", "maintainer"],
};

/**
 * A caller authenticated with a run token or external session token (spec/04 §2.3, D-0020):
 * confined to one project, with the rights of a workspace member there (read, tasks, messages,
 * decisions requests); never workspace management.
 */
export interface RunPrincipal {
  kind: "run";
  runId: string;
  projectId: string;
  tokenKind: "run" | "external_session";
  actor: Actor;
}

/** Who performs a command: a signed-in user or a run-scoped agent. */
export type Caller = User | RunPrincipal;

export const isRunPrincipal = (c: Caller): c is RunPrincipal => (c as RunPrincipal).kind === "run";

export function actorOf(c: Caller): Actor {
  return isRunPrincipal(c) ? c.actor : { kind: "user", id: c.id };
}

const ARCHIVED_OK: readonly WorkspaceAction[] = ["read", "manage_workspace", "manage_members"];

const RUN_TOKEN_ACTIONS: readonly WorkspaceAction[] = ["read", "write_task"];

/** requireProject for either kind of caller. Run principals only see their own project (others → 404). */
export async function requireProjectFor(
  store: ProjectionStore,
  caller: Caller,
  projectId: string,
  action: WorkspaceAction,
): Promise<{ project: Project; role: WorkspaceRole | null }> {
  if (!isRunPrincipal(caller)) {
    const { project, role } = await requireProject(store, caller, projectId, action);
    return { project, role };
  }
  if (projectId !== caller.projectId) throw notFound("project");
  const project = await store.getProject(projectId);
  if (!project) throw notFound("project");
  if (!RUN_TOKEN_ACTIONS.includes(action)) throw forbidden(`run token cannot ${action.replace("_", " ")}`);
  return { project, role: null };
}

export async function requireTaskFor(
  store: ProjectionStore,
  caller: Caller,
  taskId: string,
  action: WorkspaceAction,
): Promise<{ task: Task; project: Project }> {
  const task = await store.getTask(taskId);
  if (!task) throw notFound("task");
  try {
    const { project } = await requireProjectFor(store, caller, task.projectId, action);
    return { task, project };
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "not_found") throw notFound("task");
    throw err;
  }
}

export function roleAllows(role: WorkspaceRole, action: WorkspaceAction): boolean {
  return ALLOWED[action].includes(role);
}

export async function requireWorkspace(store: ProjectionStore, user: User, workspaceId: string, action: WorkspaceAction): Promise<{ workspace: Workspace; role: WorkspaceRole }> {
  const workspace = await store.getWorkspace(workspaceId);
  if (!workspace || workspace.orgId !== user.orgId) throw notFound("workspace");
  const role = await store.getMemberRole(workspaceId, user.id);
  if (!role) throw notFound("workspace");
  if (!roleAllows(role, action)) throw forbidden(`workspace role "${role}" cannot ${action.replace("_", " ")}`);
  // An archived workspace is read-only until reopened (spec/09 §7.2).
  if (workspace.status === "archived" && !ARCHIVED_OK.includes(action)) {
    throw new AppError("validation_failed", "workspace is archived", { reason: "workspace_archived" });
  }
  return { workspace, role };
}

export async function requireProject(
  store: ProjectionStore,
  user: User,
  projectId: string,
  action: WorkspaceAction,
): Promise<{ project: Project; workspace: Workspace; role: WorkspaceRole }> {
  const project = await store.getProject(projectId);
  if (!project) throw notFound("project");
  try {
    const { workspace, role } = await requireWorkspace(store, user, project.workspaceId, action);
    return { project, workspace, role };
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "not_found") throw notFound("project");
    throw err;
  }
}

export async function requireTask(
  store: ProjectionStore,
  user: User,
  taskId: string,
  action: WorkspaceAction,
): Promise<{ task: Task; project: Project; role: WorkspaceRole }> {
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
    case "workspace":
      await requireWorkspace(store, user, scope.id, "read");
      return;
    case "project":
      await requireProject(store, user, scope.id, "read");
      return;
  }
}

/** @deprecated pre-M2.5 name (W1-A). */
export const requireTeam = requireWorkspace;
