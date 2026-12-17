/**
 * Pure folds for the M2 projections (runs, transcripts, decisions, runners, environments, agent sources).
 * Each returns the same reference when nothing changed so React Query skips a render, and ignores
 * events already applied (entity `version` >= event seq, or an entry with the same id), so the same
 * event delivered by two subscriptions is harmless. The mock client folds its own events with these too.
 */
import type {
  AgentSourceWithStatus,
  ContentBlock,
  Decision,
  ExecutionEnvironment,
  PactEvent,
  Run,
  RunStatus,
  Runner,
  Transcript,
  TranscriptEntry,
} from "@pactui/protocol";

type Ev = PactEvent;

/* ---------- helpers ---------- */

export function textOf(content: readonly ContentBlock[]): string {
  return content
    .map((b) => (b.type === "text" ? b.text : b.type === "resource_link" ? (b.name ?? b.uri) : b.type === "resource" ? b.resource.uri : `[${b.mimeType}]`))
    .join("\n");
}

function replaceAt<T>(list: T[], i: number, next: T): T[] {
  const copy = list.slice();
  copy[i] = next;
  return copy;
}

/* ---------- runs ---------- */

const STATUS_OF: Partial<Record<string, RunStatus>> = {
  "run.started": "running",
  "run.completed": "completed",
  "run.failed": "failed",
  "run.cancelled": "cancelled",
};

export function applyRunEvent(runs: Run[], e: Ev): Run[] {
  if (!e.type.startsWith("run.") && !e.type.startsWith("session.")) return runs;
  const runId = (e.payload as { runId: string }).runId;
  const i = runs.findIndex((r) => r.id === runId);

  if (e.type === "run.created") {
    if (i !== -1) return runs;
    const p = e.payload;
    const run: Run = {
      id: p.runId,
      projectId: e.scope.id as Run["projectId"],
      workerId: p.workerId,
      taskId: p.taskId,
      harness: p.harness,
      agentSourceId: p.agentSourceId,
      environmentId: p.environmentId,
      origin: p.origin,
      externalName: p.externalName,
      status: "pending",
      sessions: [],
      usage: { inputTokens: 0, outputTokens: 0, durationMs: 0 },
      stopReason: null,
      title: p.title,
      createdBy: e.actor,
      createdAt: e.occurredAt,
      updatedAt: e.occurredAt,
      version: e.seq,
    };
    return [run, ...runs];
  }

  if (i === -1) return runs;
  const cur = runs[i]!;
  if (cur.version >= e.seq) return runs;
  let next: Run = { ...cur, version: e.seq, updatedAt: e.occurredAt };
  switch (e.type) {
    case "run.started":
      next.status = "running";
      break;
    case "run.status_changed":
      next.status = e.payload.to;
      if (e.payload.stopReason !== undefined) next.stopReason = e.payload.stopReason;
      break;
    case "run.completed":
      next = { ...next, status: "completed", stopReason: e.payload.stopReason, usage: e.payload.usage };
      break;
    case "run.failed":
      next = { ...next, status: "failed", stopReason: e.payload.stopReason, usage: e.payload.usage ?? next.usage };
      break;
    case "run.cancelled":
      next = { ...next, status: "cancelled", stopReason: "cancelled", usage: e.payload.usage ?? next.usage };
      break;
    case "session.opened":
      if (!next.sessions.includes(e.payload.sessionId)) next.sessions = [...next.sessions, e.payload.sessionId];
      break;
    case "session.closed":
      break;
    default:
      return runs;
  }
  return replaceAt(runs, i, next);
}

export function replaceRun(runs: Run[] | undefined, run: Run): Run[] {
  if (!runs) return [run];
  const i = runs.findIndex((r) => r.id === run.id);
  if (i === -1) return [run, ...runs];
  if (runs[i]!.version > run.version) return runs;
  return replaceAt(runs, i, run);
}

/* ---------- transcript ---------- */

/** Id of the live (streaming) entry for one session and kind; replaced by message.posted. */
export const streamId = (sessionId: string, kind: "message" | "thought") => `stream:${sessionId}:${kind}`;
export const isStreaming = (entry: TranscriptEntry) => entry.id.startsWith("stream:");

export interface Chunk {
  runId: string;
  sessionId: string;
  kind: "message" | "thought";
  text: string;
}

export function applyChunk(t: Transcript, c: Chunk): Transcript {
  if (t.runId !== c.runId) return t;
  const id = streamId(c.sessionId, c.kind);
  const i = t.entries.findIndex((x) => x.id === id);
  const at = new Date().toISOString();
  if (i === -1) {
    const entry: TranscriptEntry =
      c.kind === "thought"
        ? { kind: "thought", id, sessionId: c.sessionId, text: c.text, at }
        : { kind: "message", id, sessionId: c.sessionId, role: "agent", author: { kind: "agent", id: c.sessionId, runId: c.runId }, content: [{ type: "text", text: c.text }], at };
    return { ...t, entries: [...t.entries, entry] };
  }
  const cur = t.entries[i]!;
  const next: TranscriptEntry =
    cur.kind === "thought"
      ? { ...cur, text: cur.text + c.text }
      : cur.kind === "message"
        ? { ...cur, content: [{ type: "text", text: textOf(cur.content) + c.text }] }
        : cur;
  return { ...t, entries: replaceAt(t.entries, i, next) };
}

const TRANSCRIPT_TYPES = new Set(["message.posted", "tool_call.started", "tool_call.updated", "tool_call.completed", "plan.updated", "run.started", "run.status_changed", "run.completed", "run.failed", "run.cancelled"]);

export function transcriptRunId(e: Ev): string | null {
  if (!TRANSCRIPT_TYPES.has(e.type)) return null;
  return ((e.payload as { runId?: string | null }).runId ?? null) || null;
}

export function applyTranscriptEvent(t: Transcript, e: Ev): Transcript {
  if (transcriptRunId(e) !== t.runId) return t;
  const entries = t.entries;
  const has = (id: string) => entries.some((x) => x.id === id);
  const push = (entry: TranscriptEntry): Transcript => ({ ...t, entries: [...entries, entry] });

  switch (e.type) {
    case "message.posted": {
      const p = e.payload;
      if (has(p.messageId)) return t;
      // Drop the live entry this merged message replaces.
      const live = p.sessionId && p.role === "agent" ? streamId(p.sessionId, p.kind) : null;
      const base = live ? entries.filter((x) => x.id !== live) : entries;
      const entry: TranscriptEntry =
        p.kind === "thought"
          ? { kind: "thought", id: p.messageId, sessionId: p.sessionId, text: textOf(p.content), at: e.occurredAt }
          : { kind: "message", id: p.messageId, sessionId: p.sessionId, role: p.role, author: e.actor, content: p.content, at: e.occurredAt };
      return { ...t, entries: [...base, entry] };
    }
    case "tool_call.started": {
      const p = e.payload;
      if (entries.some((x) => x.kind === "tool_call" && x.toolCallId === p.toolCallId)) return t;
      return push({
        kind: "tool_call",
        id: p.toolCallId,
        sessionId: p.sessionId,
        toolCallId: p.toolCallId,
        title: p.title,
        toolKind: p.kind,
        status: p.status,
        rawInput: p.rawInput,
        locations: p.locations ?? [],
        diffs: p.diffs ?? [],
        at: e.occurredAt,
      });
    }
    case "tool_call.updated":
    case "tool_call.completed": {
      const p = e.payload;
      const i = entries.findIndex((x) => x.kind === "tool_call" && x.toolCallId === p.toolCallId);
      if (i === -1) return t;
      const cur = entries[i] as Extract<TranscriptEntry, { kind: "tool_call" }>;
      const next = { ...cur };
      if (e.type === "tool_call.updated") {
        const u = e.payload;
        if (u.title !== undefined) next.title = u.title;
        if (u.kind !== undefined) next.toolKind = u.kind;
        if (u.status !== undefined) next.status = u.status;
        if (u.rawInput !== undefined) next.rawInput = u.rawInput;
        if (u.rawOutput !== undefined) next.rawOutput = u.rawOutput;
        if (u.locations !== undefined) next.locations = u.locations;
        if (u.diffs !== undefined) next.diffs = u.diffs;
      } else {
        next.status = e.payload.status;
        if (e.payload.rawOutput !== undefined) next.rawOutput = e.payload.rawOutput;
      }
      if (JSON.stringify(next) === JSON.stringify(cur)) return t;
      return { ...t, entries: replaceAt(entries, i, next) };
    }
    case "plan.updated": {
      const p = e.payload;
      const i = entries.findIndex((x) => x.kind === "plan" && x.sessionId === p.sessionId);
      if (i === -1) return push({ kind: "plan", id: `plan:${p.sessionId}`, sessionId: p.sessionId, entries: p.entries, at: e.occurredAt });
      const cur = entries[i] as Extract<TranscriptEntry, { kind: "plan" }>;
      if (JSON.stringify(cur.entries) === JSON.stringify(p.entries)) return t;
      return { ...t, entries: replaceAt(entries, i, { ...cur, entries: p.entries, at: e.occurredAt }) };
    }
    default: {
      // run status → a status line
      if (has(e.id)) return t;
      const status = e.type === "run.status_changed" ? e.payload.to : STATUS_OF[e.type];
      if (!status) return t;
      const stopReason =
        e.type === "run.completed" || e.type === "run.failed" ? e.payload.stopReason : e.type === "run.status_changed" ? (e.payload.stopReason ?? null) : null;
      // A finished run closes any live entries (no merged message will follow).
      const base = status === "completed" || status === "failed" || status === "cancelled" ? entries.filter((x) => !isStreaming(x)) : entries;
      return { ...t, entries: [...base, { kind: "status", id: e.id, sessionId: null, status, stopReason, at: e.occurredAt }] };
    }
  }
}

/* ---------- decisions ---------- */

export function applyDecisionEvent(list: Decision[], e: Ev): Decision[] {
  if (!e.type.startsWith("decision.")) return list;
  const id = (e.payload as { decisionId: string }).decisionId;
  const i = list.findIndex((d) => d.id === id);
  if (e.type === "decision.requested") {
    if (i !== -1) return list;
    const p = e.payload;
    const d: Decision = {
      id: p.decisionId,
      projectId: e.scope.id as Decision["projectId"],
      runId: p.runId,
      taskId: p.taskId,
      kind: p.kind,
      question: p.question,
      context: p.context ?? {},
      options: p.options,
      status: "open",
      resolution: null,
      expiresAt: p.expiresAt,
      requestedBy: e.actor,
      createdAt: e.occurredAt,
      updatedAt: e.occurredAt,
      version: e.seq,
    };
    return [...list, d];
  }
  if (i === -1) return list;
  const cur = list[i]!;
  if (cur.version >= e.seq) return list;
  const base = { ...cur, version: e.seq, updatedAt: e.occurredAt };
  switch (e.type) {
    case "decision.resolved":
      return replaceAt(list, i, { ...base, status: "resolved", resolution: { optionId: e.payload.optionId, text: e.payload.text, by: e.actor, at: e.occurredAt } });
    case "decision.expired":
      return replaceAt(list, i, { ...base, status: "expired" });
    case "decision.cancelled":
      return replaceAt(list, i, { ...base, status: "cancelled" });
    default:
      return list;
  }
}

export function replaceDecision(list: Decision[] | undefined, d: Decision): Decision[] {
  if (!list) return [d];
  const i = list.findIndex((x) => x.id === d.id);
  if (i === -1) return [...list, d];
  if (list[i]!.version > d.version) return list;
  return replaceAt(list, i, d);
}

/** Open decisions, oldest first (F-09 AC-6). */
export function openDecisions(list: readonly Decision[]): Decision[] {
  return list.filter((d) => d.status === "open").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/* ---------- runners ---------- */

export function applyRunnerEvent(list: Runner[], e: Ev): Runner[] {
  if (!e.type.startsWith("runner.")) return list;
  const id = (e.payload as { runnerId: string }).runnerId;
  const i = list.findIndex((r) => r.id === id);
  if (e.type === "runner.paired") {
    if (i !== -1) return list;
    const p = e.payload;
    return [
      ...list,
      {
        id: p.runnerId,
        workspaceId: e.scope.id as Runner["workspaceId"],
        kind: p.kind,
        name: p.name,
        os: null,
        arch: null,
        runnerVersion: null,
        status: "offline",
        ephemeral: p.ephemeral,
        lastSeenAt: null,
        createdAt: e.occurredAt,
        updatedAt: e.occurredAt,
        version: e.seq,
      },
    ];
  }
  if (i === -1) return list;
  const cur = list[i]!;
  if (cur.version >= e.seq) return list;
  const base = { ...cur, version: e.seq, updatedAt: e.occurredAt };
  switch (e.type) {
    case "runner.connected":
      return replaceAt(list, i, { ...base, status: "online", runnerVersion: e.payload.version, os: e.payload.os, arch: e.payload.arch, lastSeenAt: e.occurredAt });
    case "runner.disconnected":
      return replaceAt(list, i, { ...base, status: cur.status === "revoked" ? "revoked" : "offline", lastSeenAt: e.occurredAt });
    case "runner.revoked":
      return replaceAt(list, i, { ...base, status: "revoked" });
    default:
      return list;
  }
}

/* ---------- environments ---------- */

export function applyEnvironmentEvent(list: ExecutionEnvironment[], e: Ev): ExecutionEnvironment[] {
  if (!e.type.startsWith("environment.")) return list;
  const id = (e.payload as { environmentId: string }).environmentId;
  const i = list.findIndex((x) => x.id === id);
  if (e.type === "environment.created") {
    if (i !== -1) return list;
    const p = e.payload;
    return [
      ...list,
      {
        id: p.environmentId,
        workspaceId: e.scope.id as ExecutionEnvironment["workspaceId"],
        name: p.name,
        kind: p.kind,
        runnerId: p.runnerId,
        envKey: p.envKey,
        config: p.config ?? {},
        allowedRoots: p.allowedRoots,
        capabilities: { agentCommands: {} },
        status: "checking",
        createdAt: e.occurredAt,
        updatedAt: e.occurredAt,
        version: e.seq,
      },
    ];
  }
  if (i === -1) return list;
  const cur = list[i]!;
  if (cur.version >= e.seq) return list;
  switch (e.type) {
    case "environment.checked":
      return replaceAt(list, i, {
        ...cur,
        status: e.payload.status,
        allowedRoots: e.payload.allowedRoots ?? cur.allowedRoots,
        capabilities: e.payload.capabilities,
        version: e.seq,
        updatedAt: e.occurredAt,
      });
    case "environment.removed":
      return list.filter((x) => x.id !== id);
    default:
      return list;
  }
}

/* ---------- agent sources ---------- */

export function applyAgentSourceEvent(list: AgentSourceWithStatus[], e: Ev): AgentSourceWithStatus[] {
  if (!e.type.startsWith("agent_source.")) return list;
  const id = (e.payload as { sourceId: string }).sourceId;
  const i = list.findIndex((x) => x.source.id === id);
  if (e.type === "agent_source.created") {
    if (i !== -1) return list;
    const p = e.payload;
    const meta = { id: p.sourceId, workspaceId: e.scope.id as AgentSourceWithStatus["source"]["workspaceId"], createdAt: e.occurredAt, updatedAt: e.occurredAt, version: e.seq };
    const source: AgentSourceWithStatus["source"] =
      p.kind === "acp" ? { ...meta, kind: "acp", name: p.name, config: p.config } : { ...meta, kind: "ollama", name: p.name, config: p.config };
    return [...list, { source, availability: [] }];
  }
  if (i === -1) return list;
  const cur = list[i]!;
  if (cur.source.version >= e.seq) return list;
  switch (e.type) {
    case "agent_source.updated": {
      const src = { ...cur.source, version: e.seq, updatedAt: e.occurredAt } as AgentSourceWithStatus["source"];
      if (e.payload.name !== undefined) src.name = e.payload.name;
      if (e.payload.config !== undefined) src.config = { ...src.config, ...e.payload.config } as never;
      return replaceAt(list, i, { ...cur, source: src });
    }
    case "agent_source.removed":
      return list.filter((x) => x.source.id !== id);
    default:
      return list;
  }
}
