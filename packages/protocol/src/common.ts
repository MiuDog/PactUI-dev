import { z } from "zod";
import { idSchema } from "./ids.js";

export const IsoDateTime = z.iso.datetime();

/** Event scope. Spec/02 §1 names Team and Project; Org-level events (users, org settings) use kind "org". */
export const ScopeKind = z.enum(["org", "team", "project"]);
export type ScopeKind = z.infer<typeof ScopeKind>;

export const Scope = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("org"), id: idSchema("org") }),
  z.object({ kind: z.literal("team"), id: idSchema("team") }),
  z.object({ kind: z.literal("project"), id: idSchema("project") }),
]);
export type Scope = z.infer<typeof Scope>;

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

export const OrgRole = z.enum(["owner", "admin", "auditor", "member"]);
export const TeamRole = z.enum(["owner", "maintainer", "member", "viewer"]);
export const ProjectRole = z.enum(["lead", "contributor", "viewer"]);
export type OrgRole = z.infer<typeof OrgRole>;
export type TeamRole = z.infer<typeof TeamRole>;
export type ProjectRole = z.infer<typeof ProjectRole>;

export const Edition = z.enum(["personal", "team"]);
export type Edition = z.infer<typeof Edition>;

export const DeploymentProfile = z.enum(["solo", "team", "hosted"]);
export type DeploymentProfile = z.infer<typeof DeploymentProfile>;
