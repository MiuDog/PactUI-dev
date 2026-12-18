/**
 * One-time import of the browser prototype's workspaces (spec/09 §9.3, W7-A). The prototype kept
 * `pactui.workspaces.v1` in localStorage; on the first sign-in with the server-backed version we
 * offer to move it: the bound workspace's rail and core capabilities merge into the open server
 * workspace, the others become new workspaces if the user ticks them. Demo SOP tasks never move.
 */
import type { AgentSourceWithStatus, CoreView, CreateLlmEndpointRequest, ExecutionEnvironment, LlmProvider, WorkspaceInterface } from "@pactui/protocol";

export const LEGACY_KEY = "pactui.workspaces.v1";
export const LEGACY_DONE_KEY = "pactui.workspaces.v1.imported";

export interface LegacyWorkspace {
  id: string;
  name: string;
  description: string;
  boundToServer: boolean;
  interfaces: string[];
  core: {
    llm: { provider: "none" | "anthropic" | "openai" | "ollama" | "custom"; model: string; baseUrl: string; keyRef: string };
    agents: string[];
    runtime: "none" | "local" | "remote-runner";
  };
}

export function readLegacy(storage: Pick<Storage, "getItem"> = localStorage): LegacyWorkspace[] | null {
  try {
    const raw = storage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { workspaces?: unknown };
    if (!Array.isArray(s.workspaces)) return null;
    const list = s.workspaces.filter(
      (w): w is LegacyWorkspace => !!w && typeof w === "object" && typeof (w as LegacyWorkspace).name === "string" && Array.isArray((w as LegacyWorkspace).interfaces) && !!(w as LegacyWorkspace).core?.llm,
    );
    return list.length ? list : null;
  } catch {
    return null;
  }
}

/** Never asked again, whether the user imported or chose not to. */
export function markLegacyDone(storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = localStorage) {
  try {
    const raw = storage.getItem(LEGACY_KEY);
    if (raw !== null) storage.setItem(LEGACY_DONE_KEY, raw);
    storage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
}

/** Prototype agent ids → registry ids of the agent sources (protocol AGENT_REGISTRY). */
const AGENT_REGISTRY_IDS: Record<string, string> = {
  "claude-agent": "claude-agent-acp",
  "codex-cli": "codex-acp",
  "mock-agent": "pactui-mock-agent",
};

/** `ANTHROPIC_API_KEY` → `secret:ANTHROPIC_API_KEY`; null when the name cannot be a secret ref. */
export function toKeyRef(name: string): string | null {
  const n = name.trim().replace(/^secret:/, "").toUpperCase();
  return /^[A-Z0-9_]{1,64}$/.test(n) ? `secret:${n}` : null;
}

export function llmRequest(w: LegacyWorkspace): CreateLlmEndpointRequest | null {
  const l = w.core.llm;
  if (l.provider === "none" || !l.model.trim()) return null;
  const provider: LlmProvider = l.provider === "custom" ? "openai_compatible" : l.provider;
  return {
    name: `${w.name} · ${l.model.trim()}`.slice(0, 80),
    provider,
    model: l.model.trim(),
    baseUrl: l.baseUrl.trim() || null,
    keyRef: l.keyRef.trim() ? toKeyRef(l.keyRef) : null,
  };
}

/** Agent sources of the target workspace the prototype's agents map to; the rest are listed, not created. */
export function matchAgents(w: LegacyWorkspace, sources: AgentSourceWithStatus[]): { ids: string[]; unmatched: string[] } {
  const ids: string[] = [];
  const unmatched: string[] = [];
  for (const a of w.core.agents) {
    const hit =
      a === "ollama-local"
        ? sources.find((s) => s.source.kind === "ollama")
        : sources.find((s) => s.source.kind === "acp" && s.source.config.registryId === AGENT_REGISTRY_IDS[a]);
    if (hit) ids.push(hit.source.id);
    else unmatched.push(a);
  }
  return { ids: [...new Set(ids)], unmatched };
}

export function matchRuntime(w: LegacyWorkspace, envs: ExecutionEnvironment[]): string | null {
  const kind = w.core.runtime === "local" ? "local" : w.core.runtime === "remote-runner" ? "runner" : null;
  return (kind && envs.find((e) => e.kind === kind)?.id) ?? null;
}

/** The slice of PactClient the import needs (tests pass a fake). */
export interface ImportClient {
  workspaces: { create(req: { name: string; description?: string }): Promise<{ id: string }> };
  interfaces: {
    list(w: string): Promise<{ items: WorkspaceInterface[] }>;
    add(w: string, req: { moduleId: string; interfaceId: string }): Promise<WorkspaceInterface>;
  };
  core: { get(w: string): Promise<CoreView>; put(w: string, req: { llmEndpointId: string | null; agentSourceIds: string[]; defaultEnvironmentId: string | null }): Promise<CoreView> };
  llmEndpoints: { create(w: string, req: CreateLlmEndpointRequest): Promise<{ id: string }> };
  agentSources: { list(w: string): Promise<{ items: AgentSourceWithStatus[] }> };
  environments: { list(w: string): Promise<{ items: ExecutionEnvironment[] }> };
}

export interface ImportReport {
  workspaceId: string;
  name: string;
  railAdded: string[];
  unmatchedAgents: string[];
  skipped: string[];
}

/** Applies one prototype workspace to a server workspace: rail items in order, then core capabilities. */
export async function applyLegacy(c: ImportClient, workspaceId: string, w: LegacyWorkspace, installed: Set<string>): Promise<ImportReport> {
  const report: ImportReport = { workspaceId, name: w.name, railAdded: [], unmatchedAgents: [], skipped: [] };
  const onRail = new Set((await c.interfaces.list(workspaceId)).items.map((i) => i.moduleId));
  for (const moduleId of w.interfaces) {
    if (onRail.has(moduleId)) continue;
    if (!installed.has(moduleId)) {
      report.skipped.push(moduleId);
      continue;
    }
    await c.interfaces.add(workspaceId, { moduleId, interfaceId: "main" });
    onRail.add(moduleId);
    report.railAdded.push(moduleId);
  }
  const current = await c.core.get(workspaceId);
  const llmReq = llmRequest(w);
  let llmEndpointId: string | null = current.llm?.endpointId ?? null;
  if (llmReq) {
    try {
      llmEndpointId = (await c.llmEndpoints.create(workspaceId, llmReq)).id;
    } catch {
      report.skipped.push("llm");
    }
  }
  const agents = matchAgents(w, (await c.agentSources.list(workspaceId)).items);
  report.unmatchedAgents = agents.unmatched;
  const env = matchRuntime(w, (await c.environments.list(workspaceId)).items);
  await c.core.put(workspaceId, {
    llmEndpointId,
    agentSourceIds: agents.ids.length ? agents.ids : current.agents.map((a) => a.sourceId),
    defaultEnvironmentId: env ?? current.runtime?.environmentId ?? null,
  });
  return report;
}

/** Bound workspace merges into `targetId`; each ticked other one becomes a new workspace. */
export async function runImport(c: ImportClient, targetId: string, list: LegacyWorkspace[], tickedIds: Set<string>, installed: Set<string>): Promise<ImportReport[]> {
  const out: ImportReport[] = [];
  const bound = list.find((w) => w.boundToServer);
  if (bound) out.push(await applyLegacy(c, targetId, bound, installed));
  for (const w of list) {
    if (w === bound || !tickedIds.has(w.id)) continue;
    const created = await c.workspaces.create({ name: w.name.slice(0, 80), description: (w.description ?? "").slice(0, 500) });
    out.push(await applyLegacy(c, created.id, w, installed));
  }
  return out;
}
