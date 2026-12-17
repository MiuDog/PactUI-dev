/**
 * Read-time upcaster (spec/09 §9.1). Stored events are never rewritten; pre-M2.5 events are read as:
 * - scope `team` → `workspace`; `team.*` → `workspace.*` (`team.renamed` → `workspace.updated`)
 * - payload `teamId` → `workspaceId`
 * - `project.workspace_bound` → `project.workdir_bound`
 * - `project.module_installed` / `project.module_removed` → `module.attached` / `module.detached`
 * - schemaVersion 1 acceptance criteria → `level: "manual"`, `evidence: null`
 */
export const CURRENT_SCHEMA_VERSION = 2;

type RawEvent = {
  type: string;
  schemaVersion: number;
  scope: { kind: string; id: string };
  payload: unknown;
  [k: string]: unknown;
};

function upgradeCriteria(list: unknown): unknown {
  if (!Array.isArray(list)) return list;
  return list.map((c) => {
    if (!c || typeof c !== "object") return c;
    const o = c as Record<string, unknown>;
    return { ...o, level: o.level ?? "manual", evidence: o.evidence ?? null };
  });
}

export function upcastEvent<T extends RawEvent>(e: T): T {
  let { type } = e;
  const scope = e.scope.kind === "team" ? { ...e.scope, kind: "workspace" } : e.scope;
  let payload = e.payload && typeof e.payload === "object" ? { ...(e.payload as Record<string, unknown>) } : e.payload;
  const p = payload as Record<string, unknown>;

  if (p && typeof p === "object" && "teamId" in p) {
    p.workspaceId = p.teamId;
    delete p.teamId;
  }
  if (type === "team.renamed") type = "workspace.updated";
  else if (type.startsWith("team.")) type = `workspace.${type.slice(5)}`;
  if (e.type === "team.created") payload = { ...p, description: "", icon: null, templateRef: null };
  if (type === "project.workspace_bound") {
    type = "project.workdir_bound";
    payload = { workdir: p.workspace };
  } else if (type === "project.module_installed") {
    type = "module.attached";
    payload = { moduleId: p.moduleId, version: p.version, attachmentId: null, installationId: null, config: {} };
  } else if (type === "project.module_removed") {
    type = "module.detached";
    payload = { moduleId: p.moduleId };
  }
  if (e.schemaVersion < 2 && (type === "task.created" || type === "task.updated") && p && "acceptanceCriteria" in p) {
    (payload as Record<string, unknown>).acceptanceCriteria = upgradeCriteria(p.acceptanceCriteria);
  }
  if (type === e.type && scope === e.scope && payload === e.payload) return e;
  return { ...e, type, scope, payload };
}
