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
  TranscriptEntry,
  User,
  Workspace,
  Worker,
  Dispatch,
  Module,
  PactRecord,
} from "@pactui/protocol";
import { EMPTY_CORE } from "@pactui/protocol";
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
        status: "active",
        createdAt: at,
        ...meta,
      };
      return store.putUser(user);
    }
    case "org.settings_changed": {
      const org = await must(store.getOrg(e.scope.id), e);
      return store.putOrg({ ...org, settings: { ...org.settings, ...e.payload.settings }, ...meta });
    }
    case "user.role_changed": {
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, orgRole: e.payload.to, ...meta });
    }
    case "user.disabled":
    case "user.enabled": {
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, status: e.type === "user.disabled" ? "disabled" : "active", ...meta });
    }
    case "user.profile_changed": {
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, displayName: e.payload.displayName, ...meta });
    }
    case "user.password_reset": {
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, ...meta });
    }
    case "user.theme_changed": {
      // Theme preference is not part of the User read model yet; still bump the user's version.
      const user = await must(store.getUser(e.payload.userId), e);
      return store.putUser({ ...user, ...meta });
    }

    /* ---------- workspace scope ---------- */
    case "workspace.created": {
      const w: Workspace = {
        id: e.scope.id as Workspace["id"],
        orgId: e.payload.orgId,
        name: e.payload.name,
        description: e.payload.description,
        icon: e.payload.icon,
        status: "active",
        members: [],
        core: { ...EMPTY_CORE },
        settings: {},
        templateRef: e.payload.templateRef,
        createdAt: at,
        ...meta,
      };
      return store.putWorkspace(w);
    }
    case "workspace.updated": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      return store.putWorkspace({ ...w, ...defined(e.payload), ...meta });
    }
    case "workspace.archived":
    case "workspace.reopened": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      return store.putWorkspace({ ...w, status: e.type === "workspace.archived" ? "archived" : "active", ...meta });
    }
    case "workspace.settings_changed": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      return store.putWorkspace({ ...w, settings: { ...w.settings, ...e.payload.settings }, ...meta });
    }
    case "workspace.member_added": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      const members = w.members.filter((m) => m.userId !== e.payload.userId);
      members.push({ userId: e.payload.userId, role: e.payload.role });
      return store.putWorkspace({ ...w, members, ...meta });
    }
    case "workspace.member_role_changed": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      const members = w.members.map((m) => (m.userId === e.payload.userId ? { ...m, role: e.payload.to } : m));
      return store.putWorkspace({ ...w, members, ...meta });
    }
    case "workspace.member_removed": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      const members = w.members.filter((m) => m.userId !== e.payload.userId);
      return store.putWorkspace({ ...w, members, ...meta });
    }
    case "workspace.project_listed":
      // Workspace-side catalogue pointer; the project projection is built from its own scope.
      return;
    case "workspace.core_changed": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      return store.putWorkspace({ ...w, core: e.payload.to, ...meta });
    }
    case "workspace.imported": {
      const w = await must(store.getWorkspace(e.scope.id), e);
      if (e.payload.orgId) await store.putWorkspace({ ...w, orgId: e.payload.orgId, ...meta });
      return;
    }
    case "workspace.exported":
    case "action.invoked":
    case "action.failed":
      // Audit only.
      return;

    /* ---------- LLM endpoints (workspace scope) ---------- */
    case "llm_endpoint.created": {
      const p = e.payload;
      return store.putLlmEndpoint({
        id: p.endpointId,
        workspaceId: e.scope.id as Workspace["id"],
        name: p.name,
        provider: p.provider,
        model: p.model,
        baseUrl: p.baseUrl,
        keyRef: p.keyRef,
        options: p.options,
        environmentId: p.environmentId,
        check: { status: "unchecked", at: null, error: null, keyPresent: false },
        createdAt: at,
        ...meta,
      });
    }
    case "llm_endpoint.updated": {
      const l = await must(store.getLlmEndpoint(e.payload.endpointId), e);
      const { endpointId: _id, ...changes } = e.payload;
      const touchesConnection = changes.model !== undefined || changes.baseUrl !== undefined || changes.keyRef !== undefined;
      return store.putLlmEndpoint({
        ...l,
        ...defined(changes),
        ...(touchesConnection ? { check: { status: "unchecked" as const, at: null, error: null, keyPresent: l.check.keyPresent } } : {}),
        ...meta,
      });
    }
    case "llm_endpoint.removed":
      return store.deleteLlmEndpoint(e.payload.endpointId);
    case "llm_endpoint.checked": {
      const l = await must(store.getLlmEndpoint(e.payload.endpointId), e);
      return store.putLlmEndpoint({
        ...l,
        check: { status: e.payload.status, at, error: e.payload.error, keyPresent: e.payload.keyPresent },
        ...meta,
      });
    }

    /* ---------- modules ---------- */
    case "module.published": {
      const p = e.payload;
      const m: Module = {
        id: p.moduleId,
        version: p.version,
        origin: p.origin,
        manifest: p.manifest,
        packageRef: p.packageRef,
        sha256: p.sha256,
        publishedBy: e.actor,
        createdAt: at,
      };
      return store.putModule(m);
    }
    case "module.installed": {
      const p = e.payload;
      return store.putInstallation({
        id: p.installationId,
        workspaceId: e.scope.id as Workspace["id"],
        moduleId: p.moduleId,
        moduleVersion: p.version,
        status: "enabled",
        grantedCapabilities: p.grantedCapabilities,
        grantedReads: p.grantedReads,
        config: p.config,
        installedBy: e.actor,
        createdAt: at,
        ...meta,
      });
    }
    case "module.upgraded": {
      const i = await must(store.getInstallation(e.scope.id, e.payload.moduleId), e);
      await store.putInstallation({
        ...i,
        moduleVersion: e.payload.to,
        grantedCapabilities: e.payload.grantedCapabilities,
        grantedReads: e.payload.grantedReads,
        ...meta,
      });
      // Attached projects move with the installation (§6.4).
      for (const a of await store.listAttachmentsOfModule(e.scope.id, e.payload.moduleId)) {
        await store.putAttachment({ ...a, moduleVersion: e.payload.to });
        const p = await store.getProject(a.projectId);
        if (p) await store.putProject({ ...p, modules: p.modules.map((m) => (m.id === a.moduleId ? { ...m, version: e.payload.to } : m)) });
      }
      return;
    }
    case "module.enabled":
    case "module.disabled": {
      const i = await must(store.getInstallation(e.scope.id, e.payload.moduleId), e);
      return store.putInstallation({ ...i, status: e.type === "module.enabled" ? "enabled" : "disabled", ...meta });
    }
    case "module.config_changed": {
      const i = await must(store.getInstallation(e.scope.id, e.payload.moduleId), e);
      return store.putInstallation({ ...i, config: e.payload.config, ...meta });
    }
    case "module.uninstalled":
      return store.deleteInstallation(e.scope.id, e.payload.moduleId);
    case "module.attached": {
      const p = await must(store.getProject(e.scope.id), e);
      const prev = await store.getAttachment(p.id, e.payload.moduleId);
      const inst = await store.getInstallation(p.workspaceId, e.payload.moduleId);
      const suffix = e.id.slice(e.id.indexOf("_") + 1);
      await store.putAttachment({
        id: prev?.id ?? e.payload.attachmentId ?? (`mda_${suffix}` as `mda_${string}`),
        installationId: e.payload.installationId ?? inst?.id ?? (`mdi_${suffix}` as `mdi_${string}`),
        workspaceId: p.workspaceId,
        projectId: p.id,
        moduleId: e.payload.moduleId,
        moduleVersion: e.payload.version,
        status: "attached",
        config: e.payload.config,
        createdAt: prev?.createdAt ?? at,
        ...meta,
      });
      const modules = p.modules.filter((m) => m.id !== e.payload.moduleId);
      modules.push({ id: e.payload.moduleId, version: e.payload.version });
      return store.putProject({ ...p, modules, ...meta });
    }
    case "module.detached": {
      const p = await must(store.getProject(e.scope.id), e);
      const a = await store.getAttachment(p.id, e.payload.moduleId);
      if (a) await store.putAttachment({ ...a, status: "detached", ...meta });
      return store.putProject({ ...p, modules: p.modules.filter((m) => m.id !== e.payload.moduleId), ...meta });
    }
    case "module.attachment_config_changed": {
      const a = await must(store.getAttachment(e.scope.id, e.payload.moduleId), e);
      return store.putAttachment({ ...a, config: e.payload.config, ...meta });
    }

    /* ---------- rail ---------- */
    case "interface.added": {
      const p = e.payload;
      return store.putInterface({
        id: p.interfaceItemId,
        workspaceId: e.scope.id as Workspace["id"],
        moduleId: p.moduleId,
        interfaceId: p.interfaceId,
        rank: p.rank,
        label: p.label,
        createdAt: at,
        ...meta,
      });
    }
    case "interface.moved": {
      const i = await must(store.getInterface(e.payload.interfaceItemId), e);
      return store.putInterface({ ...i, rank: e.payload.rank, ...meta });
    }
    case "interface.renamed": {
      const i = await must(store.getInterface(e.payload.interfaceItemId), e);
      return store.putInterface({ ...i, label: e.payload.label, ...meta });
    }
    case "interface.removed":
      return store.deleteInterface(e.payload.interfaceItemId);

    /* ---------- workers & dispatches (workspace scope) ---------- */
    case "worker.created": {
      const p = e.payload;
      const w: Worker = {
        id: p.workerId,
        workspaceId: e.scope.id as Workspace["id"],
        projectId: p.projectId,
        name: p.name,
        responsibility: p.responsibility,
        binding: p.binding,
        isDefault: p.isDefault,
        status: "idle",
        concurrency: 1,
        createdAt: at,
        ...meta,
      };
      await store.putWorker(w);
      if (p.isDefault) {
        const ws = await must(store.getWorkspace(e.scope.id), e);
        await store.putWorkspace({ ...ws, core: { ...ws.core, defaultWorkerId: p.workerId }, ...meta });
      }
      return;
    }
    case "worker.updated": {
      const w = await must(store.getWorker(e.payload.workerId), e);
      const { workerId: _id, ...changes } = e.payload;
      return store.putWorker({ ...w, ...defined(changes), ...meta });
    }
    case "worker.rebound": {
      const w = await must(store.getWorker(e.payload.workerId), e);
      return store.putWorker({ ...w, binding: e.payload.binding, ...meta });
    }
    case "worker.status_changed": {
      const w = await must(store.getWorker(e.payload.workerId), e);
      return store.putWorker({ ...w, status: e.payload.to, ...meta });
    }
    case "worker.retired": {
      const w = await must(store.getWorker(e.payload.workerId), e);
      return store.putWorker({ ...w, status: "retired", ...meta });
    }
    case "dispatch.queued": {
      const p = e.payload;
      const d: Dispatch = {
        id: p.dispatchId,
        workspaceId: e.scope.id as Workspace["id"],
        projectId: p.projectId,
        workerId: p.workerId,
        taskId: p.taskId,
        input: p.input,
        notBefore: p.notBefore,
        origin: p.origin,
        status: "queued",
        runId: null,
        queuedAt: at,
        startedAt: null,
        endedAt: null,
        error: null,
        createdAt: at,
        ...meta,
      };
      return store.putDispatch(d);
    }
    case "dispatch.updated": {
      const d = await must(store.getDispatch(e.payload.dispatchId), e);
      const { dispatchId: _id, ...changes } = e.payload;
      return store.putDispatch({ ...d, ...defined(changes), ...meta });
    }
    case "dispatch.started": {
      const d = await must(store.getDispatch(e.payload.dispatchId), e);
      return store.putDispatch({ ...d, status: "running", runId: e.payload.runId, startedAt: at, ...meta });
    }
    case "dispatch.finished": {
      const d = await must(store.getDispatch(e.payload.dispatchId), e);
      return store.putDispatch({ ...d, status: "finished", endedAt: at, ...meta });
    }
    case "dispatch.failed": {
      const d = await must(store.getDispatch(e.payload.dispatchId), e);
      return store.putDispatch({ ...d, status: "failed", error: e.payload.error, endedAt: at, ...meta });
    }
    case "dispatch.cancelled": {
      const d = await must(store.getDispatch(e.payload.dispatchId), e);
      return store.putDispatch({ ...d, status: "cancelled", endedAt: at, ...meta });
    }

    /* ---------- collections & records ---------- */
    case "collection.registered": {
      const p = e.payload;
      return store.putCollection({
        id: p.collectionId,
        moduleId: p.moduleId,
        workspaceId: e.scope.id as Workspace["id"],
        name: p.name,
        scope: p.scope,
        contract: p.contract,
        schema: p.schema,
        states: p.states,
        uniqueBy: p.uniqueBy,
        createdAt: at,
        ...meta,
      });
    }
    case "record.created": {
      const workspaceId = await workspaceOf(store, e);
      const r: PactRecord = {
        id: e.payload.recordId,
        collectionId: e.payload.collectionId,
        workspaceId: workspaceId as PactRecord["workspaceId"],
        scopeId: e.scope.id,
        state: e.payload.state,
        data: e.payload.data,
        archived: false,
        seq: e.seq,
        createdAt: at,
        ...meta,
      };
      return store.putRecord(r);
    }
    case "record.updated": {
      const r = await must(store.getRecord(e.payload.recordId), e);
      return store.putRecord({ ...r, data: { ...r.data, ...e.payload.data }, seq: e.seq, ...meta });
    }
    case "record.state_changed": {
      const r = await must(store.getRecord(e.payload.recordId), e);
      return store.putRecord({ ...r, state: e.payload.to, seq: e.seq, ...meta });
    }
    case "record.archived": {
      const r = await must(store.getRecord(e.payload.recordId), e);
      return store.putRecord({ ...r, archived: true, seq: e.seq, ...meta });
    }

    /* ---------- project scope ---------- */
    case "project.created": {
      const project: Project = {
        id: e.scope.id as Project["id"],
        workspaceId: e.payload.workspaceId,
        name: e.payload.name,
        goal: e.payload.goal,
        status: "active",
        workdir: null,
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
    case "project.workdir_bound": {
      const p = await must(store.getProject(e.scope.id), e);
      return store.putProject({ ...p, workdir: e.payload.workdir, ...meta });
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

    /* ---------- runners, environments, agent sources (workspace scope) ---------- */

    case "runner.paired": {
      const p = e.payload;
      const runner: Runner = {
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
        workspaceId: e.scope.id as ExecutionEnvironment["workspaceId"],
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
      const base = { id: p.sourceId, workspaceId: e.scope.id as AgentSource["workspaceId"], name: p.name, createdAt: at, ...meta };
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

/** Drop undefined values so a partial update keeps the existing fields. */
function defined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** The workspace an event belongs to: its own scope, or its project's workspace. */
async function workspaceOf(store: ProjectionStore, e: PactEvent): Promise<string> {
  if (e.scope.kind === "workspace") return e.scope.id;
  if (e.scope.kind === "project") return (await must(store.getProject(e.scope.id), e)).workspaceId;
  throw new Error(`reducer: ${e.type} has no workspace`);
}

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
