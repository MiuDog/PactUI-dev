import type {
  AgentSource,
  Decision,
  Diff,
  ExecutionEnvironment,
  Org,
  PactEvent,
  Project,
  Run,
  Runner,
  RunStatus,
  Task,
  Team,
  TranscriptEntry,
  User,
} from "@pactui/protocol";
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
        blockedBy: e.payload.blockedBy ?? [],
        subtasks: { done: 0, total: 0 },
        createdAt: at,
        ...meta,
      };
      await store.putTask(task);
      if (task.parentId) await adjustSubtasks(store, task.parentId, task.status === "done" ? 1 : 0, task.status === "cancelled" ? 0 : 1);
      return;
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
      await store.putTask({ ...t, status: e.payload.to, ...meta });
      if (t.parentId) {
        const { from, to } = e.payload;
        const done = (to === "done" ? 1 : 0) - (from === "done" ? 1 : 0);
        const total = (to === "cancelled" ? -1 : 0) + (from === "cancelled" ? 1 : 0);
        if (done || total) await adjustSubtasks(store, t.parentId, done, total);
      }
      return;
    }
    case "task.criterion_met": {
      const t = await must(store.getTask(e.payload.taskId), e);
      const acceptanceCriteria = t.acceptanceCriteria.map((c) => (c.id === e.payload.criterionId ? { ...c, met: true } : c));
      return store.putTask({ ...t, acceptanceCriteria, ...meta });
    }

    /* ---------- runs, sessions, transcript (project scope, M2) ---------- */

    case "run.created": {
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
        createdAt: at,
        ...meta,
      };
      await store.putRun(run);
      return putStatusEntry(store, e, p.runId, "pending", null);
    }
    case "run.started": {
      const r = await must(store.getRun(e.payload.runId), e);
      await store.putRun({ ...r, status: "running", ...meta });
      return putStatusEntry(store, e, r.id, "running", null);
    }
    case "run.status_changed": {
      const r = await must(store.getRun(e.payload.runId), e);
      const stopReason = e.payload.stopReason !== undefined ? e.payload.stopReason : r.stopReason;
      await store.putRun({ ...r, status: e.payload.to, stopReason, ...meta });
      return putStatusEntry(store, e, r.id, e.payload.to, e.payload.stopReason ?? null);
    }
    case "run.completed": {
      const r = await must(store.getRun(e.payload.runId), e);
      await store.putRun({ ...r, status: "completed", stopReason: e.payload.stopReason, usage: e.payload.usage, ...meta });
      return putStatusEntry(store, e, r.id, "completed", e.payload.stopReason);
    }
    case "run.failed": {
      const r = await must(store.getRun(e.payload.runId), e);
      await store.putRun({ ...r, status: "failed", stopReason: e.payload.stopReason, usage: e.payload.usage ?? r.usage, ...meta });
      return putStatusEntry(store, e, r.id, "failed", e.payload.stopReason);
    }
    case "run.cancelled": {
      const r = await must(store.getRun(e.payload.runId), e);
      await store.putRun({ ...r, status: "cancelled", stopReason: "cancelled", usage: e.payload.usage ?? r.usage, ...meta });
      return putStatusEntry(store, e, r.id, "cancelled", "cancelled");
    }
    case "session.opened": {
      const r = await must(store.getRun(e.payload.runId), e);
      const sessions = r.sessions.includes(e.payload.sessionId) ? r.sessions : [...r.sessions, e.payload.sessionId];
      return store.putRun({ ...r, sessions, ...meta });
    }
    case "session.closed":
      // AgentSession has no read model of its own yet; the run keeps the session id.
      return;
    case "message.posted": {
      const p = e.payload;
      if (!p.runId) return; // project / task chat; no read model until F-08
      if (p.kind === "thought") {
        const text = p.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        return store.putTranscriptEntry(p.runId, e.id, e.seq, { kind: "thought", id: e.id, sessionId: p.sessionId, text, at });
      }
      return store.putTranscriptEntry(p.runId, e.id, e.seq, {
        kind: "message",
        id: e.id,
        sessionId: p.sessionId,
        role: p.role,
        author: e.actor,
        content: p.content,
        at,
      });
    }
    case "tool_call.started": {
      const p = e.payload;
      const entry: ToolCallEntry = {
        kind: "tool_call",
        id: e.id,
        sessionId: p.sessionId,
        toolCallId: p.toolCallId,
        title: p.title,
        toolKind: p.kind,
        status: p.status,
        ...(p.rawInput !== undefined ? { rawInput: p.rawInput } : {}),
        locations: p.locations,
        diffs: p.diffs,
        at,
      };
      return store.putTranscriptEntry(p.runId, toolKey(p.sessionId, p.toolCallId), e.seq, entry);
    }
    case "tool_call.updated": {
      const p = e.payload;
      const key = toolKey(p.sessionId, p.toolCallId);
      const prev = (await store.getTranscriptEntry(p.runId, key)) as ToolCallEntry | null;
      const base: ToolCallEntry = prev ?? {
        kind: "tool_call",
        id: e.id,
        sessionId: p.sessionId,
        toolCallId: p.toolCallId,
        title: p.title ?? p.toolCallId,
        toolKind: p.kind ?? "other",
        status: p.status ?? "pending",
        locations: [],
        diffs: [],
        at,
      };
      const next: ToolCallEntry = {
        ...base,
        ...(p.title !== undefined ? { title: p.title } : {}),
        ...(p.kind !== undefined ? { toolKind: p.kind } : {}),
        ...(p.status !== undefined ? { status: p.status } : {}),
        ...(p.rawInput !== undefined ? { rawInput: p.rawInput } : {}),
        ...(p.rawOutput !== undefined ? { rawOutput: p.rawOutput } : {}),
        ...(p.locations !== undefined ? { locations: p.locations } : {}),
        ...(p.diffs !== undefined ? { diffs: mergeDiffs(base.diffs, p.diffs) } : {}),
      };
      return store.putTranscriptEntry(p.runId, key, e.seq, next);
    }
    case "tool_call.completed": {
      const p = e.payload;
      const key = toolKey(p.sessionId, p.toolCallId);
      const prev = (await store.getTranscriptEntry(p.runId, key)) as ToolCallEntry | null;
      if (!prev) return;
      return store.putTranscriptEntry(p.runId, key, e.seq, {
        ...prev,
        status: p.status,
        ...(p.rawOutput !== undefined ? { rawOutput: p.rawOutput } : {}),
      });
    }
    case "plan.updated": {
      const p = e.payload;
      // One plan entry per session, replaced in place (it keeps the position of the first plan).
      return store.putTranscriptEntry(p.runId, `plan:${p.sessionId}`, e.seq, {
        kind: "plan",
        id: `plan:${p.sessionId}`,
        sessionId: p.sessionId,
        entries: p.entries,
        at,
      });
    }

    /* ---------- decisions ---------- */

    case "decision.requested": {
      const p = e.payload;
      const d: Decision = {
        id: p.decisionId,
        projectId: e.scope.id as Decision["projectId"],
        runId: p.runId,
        taskId: p.taskId,
        kind: p.kind,
        question: p.question,
        context: p.context,
        options: p.options,
        status: "open",
        resolution: null,
        expiresAt: p.expiresAt,
        requestedBy: e.actor,
        createdAt: at,
        ...meta,
      };
      return store.putDecision(d);
    }
    case "decision.resolved": {
      const d = await must(store.getDecision(e.payload.decisionId), e);
      return store.putDecision({
        ...d,
        status: "resolved",
        resolution: { optionId: e.payload.optionId, text: e.payload.text, by: e.actor, at },
        ...meta,
      });
    }
    case "decision.expired": {
      const d = await must(store.getDecision(e.payload.decisionId), e);
      return store.putDecision({ ...d, status: "expired", ...meta });
    }
    case "decision.cancelled": {
      const d = await must(store.getDecision(e.payload.decisionId), e);
      return store.putDecision({ ...d, status: "cancelled", ...meta });
    }
    case "project.tool_allowed":
      return store.addToolAllowance(e.scope.id, e.payload.toolKey, e.payload.workerId);

    /* ---------- runners, environments, agent sources (team scope) ---------- */

    case "runner.paired": {
      const p = e.payload;
      const runner: Runner = {
        id: p.runnerId,
        teamId: e.scope.id as Runner["teamId"],
        kind: p.kind,
        name: p.name,
        os: null,
        arch: null,
        runnerVersion: null,
        status: "offline",
        ephemeral: p.ephemeral,
        lastSeenAt: null,
        createdAt: at,
        ...meta,
      };
      return store.putRunner(runner);
    }
    case "runner.connected": {
      const r = await must(store.getRunner(e.payload.runnerId), e);
      return store.putRunner({
        ...r,
        status: r.status === "revoked" ? "revoked" : "online",
        runnerVersion: e.payload.version,
        os: e.payload.os,
        arch: e.payload.arch,
        lastSeenAt: at,
        ...meta,
      });
    }
    case "runner.disconnected": {
      const r = await must(store.getRunner(e.payload.runnerId), e);
      return store.putRunner({ ...r, status: r.status === "revoked" ? "revoked" : "offline", lastSeenAt: at, ...meta });
    }
    case "runner.revoked": {
      const r = await must(store.getRunner(e.payload.runnerId), e);
      return store.putRunner({ ...r, status: "revoked", ...meta });
    }
    case "environment.created": {
      const p = e.payload;
      const env: ExecutionEnvironment = {
        id: p.environmentId,
        teamId: e.scope.id as ExecutionEnvironment["teamId"],
        name: p.name,
        kind: p.kind,
        runnerId: p.runnerId,
        envKey: p.envKey,
        config: p.config,
        allowedRoots: p.allowedRoots,
        capabilities: { agentCommands: {} },
        status: "checking",
        createdAt: at,
        ...meta,
      };
      return store.putEnvironment(env);
    }
    case "environment.checked": {
      const env = await must(store.getEnvironment(e.payload.environmentId), e);
      return store.putEnvironment({
        ...env,
        status: e.payload.status,
        ...(e.payload.allowedRoots ? { allowedRoots: e.payload.allowedRoots } : {}),
        capabilities: e.payload.capabilities,
        ...meta,
      });
    }
    case "environment.removed":
      return store.deleteEnvironment(e.payload.environmentId);
    case "agent_source.created": {
      const p = e.payload;
      const base = { id: p.sourceId, teamId: e.scope.id as AgentSource["teamId"], name: p.name, createdAt: at, ...meta };
      const src: AgentSource = p.kind === "acp" ? { ...base, kind: "acp", config: p.config } : { ...base, kind: "ollama", config: p.config };
      return store.putAgentSource(src);
    }
    case "agent_source.updated": {
      const src = await must(store.getAgentSource(e.payload.sourceId), e);
      return store.putAgentSource({
        ...src,
        ...(e.payload.name !== undefined ? { name: e.payload.name } : {}),
        ...(e.payload.config !== undefined ? { config: { ...src.config, ...e.payload.config } } : {}),
        ...meta,
      } as AgentSource);
    }
    case "agent_source.removed":
      return store.deleteAgentSource(e.payload.sourceId);

    case "access.denied":
      // Audit-only event; no projection.
      return;

    default: {
      const unknownType: never = e;
      throw new Error(`reducer: unhandled event type ${(unknownType as PactEvent).type}`);
    }
  }
}

type ToolCallEntry = Extract<TranscriptEntry, { kind: "tool_call" }>;

/** Derived parent progress (F-07 AC-3); leaves the parent's version and updatedAt alone. */
async function adjustSubtasks(store: ProjectionStore, parentId: string, done: number, total: number) {
  const parent = await store.getTask(parentId);
  if (!parent) return;
  const cur = parent.subtasks ?? { done: 0, total: 0 };
  await store.putTask({ ...parent, subtasks: { done: Math.max(0, cur.done + done), total: Math.max(0, cur.total + total) } });
}

const toolKey = (sessionId: string, toolCallId: string) => `tc:${sessionId}:${toolCallId}`;

/** Later diffs for the same path replace earlier ones (a file written twice shows its latest change). */
function mergeDiffs(prev: Diff[], next: Diff[]): Diff[] {
  const out = prev.filter((d) => !next.some((n) => n.path === d.path));
  return [...out, ...next];
}

function putStatusEntry(store: ProjectionStore, e: PactEvent, runId: string, status: RunStatus, stopReason: string | null) {
  return store.putTranscriptEntry(runId, e.id, e.seq, { kind: "status", id: e.id, sessionId: null, status, stopReason, at: e.occurredAt });
}

async function must<T>(p: Promise<T | null>, e: PactEvent): Promise<T> {
  const v = await p;
  if (!v) throw new Error(`reducer: ${e.type} (seq ${e.seq} in ${e.scope.id}) refers to a missing entity`);
  return v;
}
