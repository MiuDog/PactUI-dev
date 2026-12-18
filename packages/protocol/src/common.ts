import { z } from "zod";
import { idSchema } from "./ids.js";

export const IsoDateTime = z.iso.datetime();

/**
 * Event scope (spec/09 §5): org, workspace, project. Before M2.5 the middle level was "team";
 * a scope written as `{kind: "team"}` is read as `{kind: "workspace"}` (spec/09 §9.1).
 */
export const ScopeKind = z.enum(["org", "workspace", "project"]);
export type ScopeKind = z.infer<typeof ScopeKind>;

const ScopeUnion = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("org"), id: idSchema("org") }),
  z.object({ kind: z.literal("workspace"), id: idSchema("workspace") }),
  z.object({ kind: z.literal("project"), id: idSchema("project") }),
]);
export type Scope = z.infer<typeof ScopeUnion>;

export const Scope = z.preprocess(
  (v) => (v && typeof v === "object" && (v as { kind?: unknown }).kind === "team" ? { ...(v as object), kind: "workspace" } : v),
  ScopeUnion,
) as unknown as typeof ScopeUnion;

export const ActorKind = z.enum(["user", "worker", "harness", "agent", "external_session", "system"]);
export type ActorKind = z.infer<typeof ActorKind>;

export const Actor = z
  .object({
    kind: ActorKind,
    id: z.string(),
    runId: z.string().optional(),
  })
  .refine((a) => a.kind !== "agent" || !!a.runId, { message: "actor.kind=agent requires runId" });
export type Actor = z.infer<typeof Actor>;

/**
 * Org roles (spec/07 §2.1). `root` is the system administrator: it signs in to the admin console
 * (accounts and server controls) and is never a workspace member.
 */
export const OrgRole = z.enum(["root", "owner", "admin", "auditor", "member"]);
/** Roles an administrator may assign; `root` is only created from server config or the dev seed. */
export const AssignableOrgRole = z.enum(["owner", "admin", "auditor", "member"]);
export type AssignableOrgRole = z.infer<typeof AssignableOrgRole>;
export const UserStatus = z.enum(["active", "disabled"]);
export type UserStatus = z.infer<typeof UserStatus>;
export const WorkspaceRole = z.enum(["owner", "maintainer", "member", "viewer"]);
/** @deprecated Teams became workspaces in M2.5 (W1-A). */
export const TeamRole = WorkspaceRole;
export const ProjectRole = z.enum(["lead", "contributor", "viewer"]);
export type OrgRole = z.infer<typeof OrgRole>;
export type WorkspaceRole = z.infer<typeof WorkspaceRole>;
/** @deprecated */
export type TeamRole = WorkspaceRole;
export type ProjectRole = z.infer<typeof ProjectRole>;

export const Edition = z.enum(["personal", "team"]);
export type Edition = z.infer<typeof Edition>;

export const DeploymentProfile = z.enum(["solo", "team", "hosted"]);
export type DeploymentProfile = z.infer<typeof DeploymentProfile>;
