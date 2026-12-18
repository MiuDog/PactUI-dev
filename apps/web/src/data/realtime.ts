import type { AgentSourceWithStatus, Decision, ExecutionEnvironment, PactEvent, Project, Run, Runner, Task, Transcript } from "@pactui/protocol";
import type { ConnectionState } from "@pactui/sdk";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  applyAgentSourceEvent,
  applyChunk,
  applyDecisionEvent,
  applyEnvironmentEvent,
  applyRunEvent,
  applyRunnerEvent,
  applyTranscriptEvent,
  transcriptRunId,
  type Chunk,
} from "./agentCache";
import { ak } from "./agentQueries";
import { client } from "./client";
import { qk } from "./queries";
import { applyTaskEvent } from "./taskCache";

/* ---------- recently changed by someone else (brief highlight) ---------- */

const flashed = new Map<string, number>();
const flashListeners = new Set<() => void>();
let flashVersion = 0;

function flash(id: string) {
  flashed.set(id, Date.now());
  flashVersion++;
  flashListeners.forEach((l) => l());
  setTimeout(() => {
    flashed.delete(id);
    flashVersion++;
    flashListeners.forEach((l) => l());
  }, 1600);
}

export function useFlashed(): (id: string) => boolean {
  useSyncExternalStore(
    (l) => {
      flashListeners.add(l);
      return () => flashListeners.delete(l);
    },
    () => flashVersion,
  );
  return (id) => flashed.has(id);
}

/* ---------- project subscription ---------- */

/**
 * Subscribe to a project's task.* events and apply them to the TanStack Query cache.
 * resync_required → refetch the projection. Events by `meId` are ours (already applied optimistically).
 */
export function useProjectRealtime(projectId: string | undefined, meId: string | null) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!projectId) return;
    const key = qk.tasks(projectId);
    const unsubscribe = client.realtime.subscribe(
      { kind: "project", id: projectId as `prj_${string}` },
      {
        types: ["task.*"],
        onEvent: (e: PactEvent) => {
          const before = qc.getQueryData<Task[]>(key);
          if (!before) return; // not loaded yet; the fetch will include it
          const after = applyTaskEvent(before, e);
          if (after !== before) {
            qc.setQueryData(key, after);
            if (e.actor.id !== meId) flash((e.payload as { taskId: string }).taskId);
          }
        },
        onResync: () => void qc.invalidateQueries({ queryKey: key }),
      },
    );
    return unsubscribe;
  }, [projectId, meId, qc]);
}

/* ---------- connection state (offline banner) ---------- */

export type Connectivity = "online" | "offline" | "reconnecting";

export function useConnectivity(): Connectivity {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [rt, setRt] = useState<ConnectionState>("connecting");
  const [wasOpen, setWasOpen] = useState(false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const unsub = client.realtime.onStateChange((s) => {
      setRt(s);
      if (s === "open") setWasOpen(true);
    });
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      unsub();
    };
  }, []);
  if (!online) return "offline";
  if (wasOpen && rt !== "open") return "reconnecting";
  return "online";
}

/* ---------- M2: runs, transcripts, decisions, runners, environments, agent sources ---------- */

const PROJECT_BACKGROUND_TYPES = ["run.*", "session.*", "decision.*", "project.*", "record.*"];
const TRANSCRIPT_TYPES = ["message.*", "tool_call.*", "plan.*"];
const TEAM_TYPES = ["runner.*", "environment.*", "agent_source.*", "interface.*", "workspace.*", "llm_endpoint.*", "module.*", "worker.*", "dispatch.*"];

/**
 * Route one event into every cache it affects. Idempotent (the folds skip applied events), so the
 * same event arriving through two subscriptions is harmless. Exported for tests.
 */
export function applyAgentEvent(qc: QueryClient, e: PactEvent): void {
  const fold = <T,>(key: readonly unknown[], fn: (old: T, ev: PactEvent) => T) => {
    const before = qc.getQueryData<T>(key);
    if (before === undefined) return; // not loaded yet; the fetch will include it
    const after = fn(before, e);
    if (after !== before) qc.setQueryData(key, after);
  };

  if (e.scope.kind === "project") {
    const projectId = e.scope.id;
    fold<Run[]>(ak.runs(projectId), applyRunEvent);
    fold<Decision[]>(ak.decisions(projectId), applyDecisionEvent);
    const runId = transcriptRunId(e);
    if (runId) fold<Transcript>(ak.transcript(runId), applyTranscriptEvent);
    if (e.type === "run.completed" || e.type === "run.failed" || e.type === "run.cancelled") {
      // A finished run may have moved its task (e.g. to in_review) while the board was not watching.
      const run = qc.getQueryData<Run[]>(ak.runs(projectId))?.find((r) => r.id === e.payload.runId);
      if (run?.taskId) void qc.invalidateQueries({ queryKey: qk.tasks(projectId) });
    }
    if (e.type.startsWith("record.")) {
      // Module records (流程 states, uploaded modules' collections).
      void qc.invalidateQueries({ queryKey: ["records", projectId] });
      void qc.invalidateQueries({ queryKey: ["sop", projectId] });
    }
    if (e.type === "project.workdir_bound") {
      const workdir = e.payload.workdir;
      const patch = (p: Project): Project => (p.version < e.seq ? { ...p, workdir, version: e.seq } : p);
      const one = qc.getQueryData<Project>(qk.project(projectId));
      if (one) qc.setQueryData(qk.project(projectId), patch(one));
      for (const [key, list] of qc.getQueriesData<Project[]>({ queryKey: ["projects"] }))
        if (list?.some((p) => p.id === projectId)) qc.setQueryData(key, list.map((p) => (p.id === projectId ? patch(p) : p)));
    }
    return;
  }

  if (e.scope.kind === "workspace") {
    const teamId = e.scope.id;
    // Rail, core capabilities, LLM endpoints and installed modules (spec/09 V-05).
    if (e.type.startsWith("interface.")) void qc.invalidateQueries({ queryKey: ["ws", "interfaces", teamId] });
    if (e.type === "workspace.core_changed" || e.type.startsWith("llm_endpoint.")) void qc.invalidateQueries({ queryKey: ["ws", "core", teamId] });
    if (e.type.startsWith("llm_endpoint.")) void qc.invalidateQueries({ queryKey: ["ws", "llm", teamId] });
    if (e.type.startsWith("module.")) void qc.invalidateQueries({ queryKey: ["ws", "modules", teamId] });
    if (e.type.startsWith("worker.") || e.type.startsWith("dispatch.")) void qc.invalidateQueries({ queryKey: ["ws", "workers", teamId] });
    if (e.type === "workspace.updated" || e.type.startsWith("workspace.member")) void qc.invalidateQueries({ queryKey: ["me"] });
    fold<Runner[]>(ak.runners(teamId), applyRunnerEvent);
    fold<ExecutionEnvironment[]>(ak.environments(teamId), applyEnvironmentEvent);
    fold<AgentSourceWithStatus[]>(ak.agentSources(teamId), applyAgentSourceEvent);
    // Availability is derived server-side from runners and environments.
    if (e.type.startsWith("runner.") || e.type.startsWith("environment.") || e.type === "agent_source.created")
      void qc.invalidateQueries({ queryKey: ak.agentSources(teamId) });
  }
}

export function applyChunkToCache(qc: QueryClient, chunk: Chunk): void {
  const key = ak.transcript(chunk.runId);
  const before = qc.getQueryData<Transcript>(key);
  if (before) qc.setQueryData(key, applyChunk(before, chunk));
}

/**
 * App-wide subscription (mounted by AppFrame): team scope for runners, environments and agent sources;
 * every active project for run status and decisions (rail badge, inspectors, task panels).
 */
export function useBackgroundRealtime(teamId: string | undefined, projectIds: string[]) {
  const qc = useQueryClient();
  const ids = projectIds.join(",");
  useEffect(() => {
    const offs: (() => void)[] = [];
    if (teamId)
      offs.push(
        client.realtime.subscribe(
          { kind: "workspace", id: teamId as `wsp_${string}` },
          {
            types: TEAM_TYPES,
            onEvent: (e) => applyAgentEvent(qc, e),
            onResync: () => {
              void qc.invalidateQueries({ queryKey: ak.runners(teamId) });
              void qc.invalidateQueries({ queryKey: ak.environments(teamId) });
              void qc.invalidateQueries({ queryKey: ak.agentSources(teamId) });
            },
          },
        ),
      );
    for (const projectId of ids ? ids.split(",") : [])
      offs.push(
        client.realtime.subscribe(
          { kind: "project", id: projectId as `prj_${string}` },
          {
            types: PROJECT_BACKGROUND_TYPES,
            onEvent: (e) => applyAgentEvent(qc, e),
            onResync: () => {
              void qc.invalidateQueries({ queryKey: ak.runs(projectId) });
              void qc.invalidateQueries({ queryKey: ak.decisions(projectId) });
            },
          },
        ),
      );
    return () => offs.forEach((off) => off());
  }, [teamId, ids, qc]);
}

/** Transcript events and streaming chunks of one project (runs page, task inspector). */
export function useTranscriptRealtime(projectId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!projectId) return;
    return client.realtime.subscribe(
      { kind: "project", id: projectId as `prj_${string}` },
      {
        types: TRANSCRIPT_TYPES,
        onEvent: (e) => applyAgentEvent(qc, e),
        onChunk: (c) => applyChunkToCache(qc, c),
        onResync: () => void qc.invalidateQueries({ queryKey: ["transcript"] }),
      },
    );
  }, [projectId, qc]);
}
