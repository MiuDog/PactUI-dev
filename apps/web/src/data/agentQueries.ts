/** TanStack Query hooks for M2: runs, transcripts, decisions, agent sources, runners, environments, workspace. */
import type {
  AgentSourceWithStatus,
  CreateAgentSourceRequest,
  CreateRunRequest,
  Decision,
  ExecutionEnvironment,
  Project,
  ResolveDecisionRequest,
  Run,
  Runner,
  Transcript,
  Workspace,
} from "@pactui/protocol";
import { PactApiError, type PactClient } from "@pactui/sdk";
import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { openDecisions, replaceDecision, replaceRun } from "./agentCache";
import { client } from "./client";
import { qk } from "./queries";

export const ak = {
  runs: (projectId: string) => ["runs", projectId] as const,
  transcript: (runId: string) => ["transcript", runId] as const,
  decisions: (projectId: string) => ["decisions", projectId] as const,
  agentSources: (teamId: string) => ["agentSources", teamId] as const,
  runners: (teamId: string) => ["runners", teamId] as const,
  environments: (teamId: string) => ["environments", teamId] as const,
};

/* ---------- runs ---------- */

async function fetchAllRuns(projectId: string): Promise<Run[]> {
  const out: Run[] = [];
  let cursor: string | undefined;
  do {
    const page = await client.runs.list(projectId, { limit: 200, ...(cursor ? { cursor } : {}) });
    out.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return out;
}

export function useRuns(projectId: string | undefined) {
  return useQuery({ queryKey: ak.runs(projectId ?? "-"), queryFn: () => fetchAllRuns(projectId!), enabled: !!projectId });
}

/** Runs of several projects (overview, decisions page). */
export function useRunsOf(projectIds: string[]) {
  return useQueries({ queries: projectIds.map((id) => ({ queryKey: ak.runs(id), queryFn: () => fetchAllRuns(id) })) });
}

export function useTranscript(runId: string | undefined) {
  return useQuery({
    queryKey: ak.transcript(runId ?? "-"),
    queryFn: () => client.runs.transcript(runId!),
    enabled: !!runId,
    // Kept current by realtime; a refetch would drop live (streaming) entries.
    staleTime: Infinity,
  });
}

function putRun(qc: QueryClient, run: Run) {
  qc.setQueryData<Run[]>(ak.runs(run.projectId), (old) => replaceRun(old, run));
}

export function useCreateRun(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateRunRequest) => client.runs.create(projectId, req),
    onSuccess: (run) => {
      putRun(qc, run);
      // Start an empty transcript; events fill it in.
      if (!qc.getQueryData(ak.transcript(run.id))) void qc.prefetchQuery({ queryKey: ak.transcript(run.id), queryFn: () => client.runs.transcript(run.id) });
    },
  });
}

export function usePostRunMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ run, text }: { run: Run; text: string }) => client.runs.postMessage(run.id, { content: [{ type: "text", text }] }),
    onSuccess: (run) => putRun(qc, run),
  });
}

export function useCancelRun() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (run: Run) => client.runs.cancel(run.id), onSuccess: (run) => putRun(qc, run) });
}

/* ---------- decisions ---------- */

export function useDecisions(projectId: string | undefined) {
  return useQuery({
    queryKey: ak.decisions(projectId ?? "-"),
    queryFn: async () => (await client.decisions.list(projectId!)).items,
    enabled: !!projectId,
  });
}

/** Decisions of several projects, merged (rail badge, decisions page, overview). */
export function useDecisionsOf(projectIds: string[]) {
  const results = useQueries({
    queries: projectIds.map((id) => ({ queryKey: ak.decisions(id), queryFn: async () => (await client.decisions.list(id)).items })),
  });
  return useMemo(() => {
    const all: Decision[] = [];
    for (const r of results) if (r.data) all.push(...r.data);
    return {
      all,
      open: openDecisions(all),
      isPending: results.some((r) => r.isPending),
      error: results.find((r) => r.error)?.error ?? null,
      refetch: () => Promise.all(results.map((r) => r.refetch())),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results.map((r) => r.dataUpdatedAt).join(","), results.map((r) => r.status).join(",")]);
}

export interface ResolveOutcome {
  decision: Decision;
  /** true when someone else answered first (409): `decision` is the current, resolved state. */
  conflict: boolean;
}

/**
 * Answer a decision. A 409 means it was already answered elsewhere (editor, another tab, a teammate):
 * fetch the current state so the card can show the actual resolution instead of an error (F-09 AC-3).
 */
export async function resolveDecision(c: Pick<PactClient, "decisions">, decisionId: string, req: ResolveDecisionRequest): Promise<ResolveOutcome> {
  try {
    return { decision: await c.decisions.resolve(decisionId, req), conflict: false };
  } catch (e) {
    if (e instanceof PactApiError && e.status === 409) return { decision: await c.decisions.get(decisionId), conflict: true };
    throw e;
  }
}

export function useResolveDecision() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, optionId, text }: { decision: Decision; optionId?: string; text?: string }) =>
      resolveDecision(client, decision.id, { ...(optionId ? { optionId } : {}), ...(text ? { text } : {}) }),
    onSuccess: ({ decision }) => qc.setQueryData<Decision[]>(ak.decisions(decision.projectId), (old) => replaceDecision(old, decision)),
  });
}

/* ---------- team: agent sources, runners, environments ---------- */

export function useAgentSources(teamId: string | undefined) {
  return useQuery({
    queryKey: ak.agentSources(teamId ?? "-"),
    queryFn: async () => (await client.agentSources.list(teamId!)).items,
    enabled: !!teamId,
  });
}

export function useCreateAgentSource(teamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateAgentSourceRequest) => client.agentSources.create(teamId, req),
    // Availability is computed by the server: refetch rather than guess.
    onSuccess: () => void qc.invalidateQueries({ queryKey: ak.agentSources(teamId) }),
  });
}

export function useRemoveAgentSource(teamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => client.agentSources.remove(sourceId),
    onSuccess: (_r, sourceId) => qc.setQueryData<AgentSourceWithStatus[]>(ak.agentSources(teamId), (old) => old?.filter((s) => s.source.id !== sourceId)),
  });
}

export function useCheckAgentSource(teamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sourceId: string) => client.agentSources.check(sourceId),
    onSuccess: (s) =>
      qc.setQueryData<AgentSourceWithStatus[]>(ak.agentSources(teamId), (old) => old?.map((x) => (x.source.id === s.source.id ? s : x))),
  });
}

export function useRunners(teamId: string | undefined) {
  return useQuery({ queryKey: ak.runners(teamId ?? "-"), queryFn: async () => (await client.runners.list(teamId!)).items, enabled: !!teamId });
}

export function useCreatePairingCode(teamId: string) {
  return useMutation({ mutationFn: () => client.runners.createPairingCode(teamId, { kind: "host" }) });
}

export function useRevokeRunner(teamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (runnerId: string) => client.runners.revoke(runnerId),
    onSuccess: (r) => {
      qc.setQueryData<Runner[]>(ak.runners(teamId), (old) => old?.map((x) => (x.id === r.id && x.version <= r.version ? r : x)));
      void qc.invalidateQueries({ queryKey: ak.environments(teamId) });
      void qc.invalidateQueries({ queryKey: ak.agentSources(teamId) });
    },
  });
}

export function useEnvironments(teamId: string | undefined) {
  return useQuery({
    queryKey: ak.environments(teamId ?? "-"),
    queryFn: async () => (await client.environments.list(teamId!)).items,
    enabled: !!teamId,
  });
}

export function useCheckEnvironment(teamId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (environmentId: string) => client.environments.check(environmentId),
    onSuccess: (env) => {
      qc.setQueryData<ExecutionEnvironment[]>(ak.environments(teamId), (old) => old?.map((x) => (x.id === env.id && x.version <= env.version ? env : x)));
      void qc.invalidateQueries({ queryKey: ak.agentSources(teamId) });
    },
  });
}

export function useBindWorkspace(project: Project | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ws: Workspace) => client.projects.bindWorkspace(project!.id, ws),
    onSuccess: (p) => {
      qc.setQueryData(qk.project(p.id), p);
      qc.setQueryData<Project[]>(qk.projects(p.teamId), (old) => old?.map((x) => (x.id === p.id ? p : x)));
    },
  });
}

/* ---------- derived ---------- */

export type RunnerHealth = "loading" | "none" | "offline" | "online";

/** Is there a Host Runner that can execute runs right now? Drives offline banners and disabled actions. */
export function useRunnerHealth(teamId: string | undefined): { health: RunnerHealth; runners: Runner[]; environments: ExecutionEnvironment[] } {
  const runners = useRunners(teamId);
  const envs = useEnvironments(teamId);
  const list = (runners.data ?? []).filter((r) => r.status !== "revoked");
  const health: RunnerHealth = runners.isPending ? "loading" : !list.length ? "none" : list.some((r) => r.status === "online") ? "online" : "offline";
  return { health, runners: list, environments: envs.data ?? [] };
}

export type { Transcript };
