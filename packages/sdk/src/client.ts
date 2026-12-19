import {
  API_BASE,
  WS_PATH,
  type PactEvent,
  type Scope,
  type ServerMessage,
} from "@pactui/protocol";
import {
  PactApiError,
  type ConnectionState,
  type PactClient,
  type PactClientOptions,
  type RealtimeClient,
  type SubscribeOptions,
  type TaskListQuery,
} from "./types.js";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  ifMatch?: number | undefined;
}

const enc = encodeURIComponent;

/** Creates the HTTP + WebSocket client. */
export function createPactClient(options: PactClientOptions): PactClient {
  const base = options.baseUrl.replace(/\/+$/, "");
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);

  async function request<T>(method: Method, path: string, opts: RequestOptions = {}): Promise<T> {
    let url = `${base}${API_BASE}${path}`;
    if (opts.query) {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(opts.query)) if (v !== undefined && v !== "") qs.set(k, String(v));
      const s = qs.toString();
      if (s) url += `?${s}`;
    }
    const headers: Record<string, string> = { accept: "application/json" };
    const token = options.getToken();
    if (token) headers.authorization = `Bearer ${token}`;
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    if (opts.ifMatch !== undefined) headers["if-match"] = String(opts.ifMatch);

    let res: Response;
    try {
      res = await doFetch(url, {
        method,
        headers,
        ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
      });
    } catch (err) {
      throw new PactApiError(0, "network_error", err instanceof Error ? err.message : "network error");
    }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let json: unknown = undefined;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
    }
    if (!res.ok) {
      const err = (json as { error?: { code?: string; message?: string; details?: Record<string, unknown>; requestId?: string } } | undefined)
        ?.error;
      throw new PactApiError(
        res.status,
        err?.code ?? (res.status >= 500 ? "internal" : "invalid_request"),
        err?.message ?? (text || res.statusText),
        err?.details,
        err?.requestId,
      );
    }
    return json as T;
  }

  const taskQuery = (q: TaskListQuery = {}) => ({
    status: q.status?.join(","),
    assignee: q.assignee,
    label: q.label,
    parentId: q.parentId,
    limit: q.limit,
    cursor: q.cursor,
  });

  return {
    status: () => request("GET", "/status"),
    setup: (req) => request("POST", "/setup", { body: req }),
    login: (req) => request("POST", "/auth/login", { body: req }),
    register: (req) => request("POST", "/auth/register", { body: req }),
    logout: () => request("POST", "/auth/logout"),
    me: () => request("GET", "/me"),

    tokens: {
      create: (req) => request("POST", "/tokens", { body: req }),
      list: () => request("GET", "/tokens"),
      revoke: (tokenId) => request("DELETE", `/tokens/${enc(tokenId)}`),
    },

    admin: {
      overview: () => request("GET", "/admin/overview"),
      users: {
        list: () => request("GET", "/admin/users"),
        create: (req) => request("POST", "/admin/users", { body: req }),
        update: (userId, req) => request("PATCH", `/admin/users/${enc(userId)}`, { body: req }),
        resetPassword: (userId, req) => request("POST", `/admin/users/${enc(userId)}/password`, { body: req }),
        revokeSessions: (userId) => request("POST", `/admin/users/${enc(userId)}/revoke-sessions`),
      },
      workspaces: () => request("GET", "/admin/workspaces"),
      settings: {
        get: () => request("GET", "/admin/settings"),
        update: (req) => request("PATCH", "/admin/settings", { body: req }),
      },
    },

    workspaces: {
      list: (q = {}) => request("GET", "/workspaces", { query: { status: q.status?.join(",") } }),
      create: (req) => request("POST", "/workspaces", { body: req }),
      get: (id) => request("GET", `/workspaces/${enc(id)}`),
      update: (id, req, opts) => request("PATCH", `/workspaces/${enc(id)}`, { body: req, ifMatch: opts?.ifMatch }),
      archive: (id) => request("POST", `/workspaces/${enc(id)}/archive`),
      reopen: (id) => request("POST", `/workspaces/${enc(id)}/reopen`),
      addMember: (id, req) => request("POST", `/workspaces/${enc(id)}/members`, { body: req }),
      changeMemberRole: (id, userId, role) => request("PATCH", `/workspaces/${enc(id)}/members/${enc(userId)}`, { body: { role } }),
      removeMember: (id, userId) => request("DELETE", `/workspaces/${enc(id)}/members/${enc(userId)}`),
      export: (id) => request("POST", `/workspaces/${enc(id)}/export`),
      import: (packageBase64) => request("POST", "/workspaces/import", { body: { packageBase64 } }),
    },

    core: {
      get: (id) => request("GET", `/workspaces/${enc(id)}/core`),
      put: (id, req) => request("PUT", `/workspaces/${enc(id)}/core`, { body: req }),
    },

    context: {
      get: (id, q = {}) => request("GET", `/workspaces/${enc(id)}/context`, { query: q }),
    },

    llmEndpoints: {
      list: (id) => request("GET", `/workspaces/${enc(id)}/llm-endpoints`),
      create: (id, req) => request("POST", `/workspaces/${enc(id)}/llm-endpoints`, { body: req }),
      get: (endpointId) => request("GET", `/llm-endpoints/${enc(endpointId)}`),
      update: (endpointId, req) => request("PATCH", `/llm-endpoints/${enc(endpointId)}`, { body: req }),
      remove: (endpointId) => request("DELETE", `/llm-endpoints/${enc(endpointId)}`),
      check: (endpointId) => request("POST", `/llm-endpoints/${enc(endpointId)}/check`),
    },

    workers: {
      list: (id, q = {}) => request("GET", `/workspaces/${enc(id)}/workers`, { query: { projectId: q.projectId, status: q.status?.join(",") } }),
      create: (id, req) => request("POST", `/workspaces/${enc(id)}/workers`, { body: req }),
      get: (workerId) => request("GET", `/workers/${enc(workerId)}`),
      update: (workerId, req) => request("PATCH", `/workers/${enc(workerId)}`, { body: req }),
      rebind: (workerId, binding) => request("POST", `/workers/${enc(workerId)}/rebind`, { body: binding }),
      pause: (workerId) => request("POST", `/workers/${enc(workerId)}/pause`),
      resume: (workerId) => request("POST", `/workers/${enc(workerId)}/resume`),
      retire: (workerId) => request("POST", `/workers/${enc(workerId)}/retire`),
      queue: (workerId) => request("GET", `/workers/${enc(workerId)}/queue`),
    },

    dispatches: {
      list: (id, q = {}) => request("GET", `/workspaces/${enc(id)}/dispatches`, { query: { status: q.status?.join(","), limit: q.limit, cursor: q.cursor } }),
      listForProject: (projectId, q = {}) =>
        request("GET", `/projects/${enc(projectId)}/dispatches`, { query: { status: q.status?.join(","), limit: q.limit, cursor: q.cursor } }),
      create: (id, req) => request("POST", `/workspaces/${enc(id)}/dispatches`, { body: req }),
      get: (dispatchId) => request("GET", `/dispatches/${enc(dispatchId)}`),
      update: (dispatchId, req) => request("PATCH", `/dispatches/${enc(dispatchId)}`, { body: req }),
      cancel: (dispatchId) => request("POST", `/dispatches/${enc(dispatchId)}/cancel`),
    },

    modules: {
      publish: (packageBase64) => request("POST", "/modules", { body: { packageBase64 } }),
      catalogue: (q = {}) => request("GET", "/modules", { query: { origin: q.origin?.join(",") } }),
      version: (moduleId, version) => request("GET", `/modules/${enc(moduleId)}/versions/${version}`),
      file: (moduleId, version, path) => request("GET", `/modules/${enc(moduleId)}/versions/${version}/files`, { query: { path } }),
      installed: (id) => request("GET", `/workspaces/${enc(id)}/modules`),
      install: (id, req) => request("POST", `/workspaces/${enc(id)}/modules`, { body: req }),
      updateInstallation: (id, moduleId, req) => request("PATCH", `/workspaces/${enc(id)}/modules/${enc(moduleId)}`, { body: req }),
      uninstall: (id, moduleId) => request("DELETE", `/workspaces/${enc(id)}/modules/${enc(moduleId)}`),
      attached: (projectId) => request("GET", `/projects/${enc(projectId)}/modules`),
      attach: (projectId, req) => request("POST", `/projects/${enc(projectId)}/modules`, { body: req }),
      updateAttachment: (projectId, moduleId, req) => request("PATCH", `/projects/${enc(projectId)}/modules/${enc(moduleId)}`, { body: req }),
      detach: (projectId, moduleId) => request("DELETE", `/projects/${enc(projectId)}/modules/${enc(moduleId)}`),
      data: (id, moduleId, source, q = {}) => request("GET", `/workspaces/${enc(id)}/modules/${enc(moduleId)}/data/${enc(source)}`, { query: q }),
    },

    interfaces: {
      list: (id) => request("GET", `/workspaces/${enc(id)}/interfaces`),
      add: (id, req) => request("POST", `/workspaces/${enc(id)}/interfaces`, { body: req }),
      update: (itemId, req) => request("PATCH", `/workspace-interfaces/${enc(itemId)}`, { body: req }),
      remove: (itemId) => request("DELETE", `/workspace-interfaces/${enc(itemId)}`),
    },

    records: {
      collections: (scope) =>
        "projectId" in scope
          ? request("GET", `/projects/${enc(scope.projectId)}/collections`)
          : request("GET", `/workspaces/${enc(scope.workspaceId)}/collections`),
      list: (collectionId, q) =>
        request("GET", `/collections/${enc(collectionId)}/records`, {
          query: {
            workspaceId: q.workspaceId,
            scopeId: q.scopeId,
            state: q.state,
            sinceSeq: q.sinceSeq,
            includeArchived: q.includeArchived ? "true" : undefined,
            limit: q.limit,
            cursor: q.cursor,
          },
        }),
    },

    actions: {
      invoke: (actionId, req) => request("POST", `/actions/${enc(actionId)}/invoke`, { body: req }),
    },

    teams: {
      list: () => request("GET", "/teams"),
      create: (req) => request("POST", "/teams", { body: req }),
      get: (teamId) => request("GET", `/teams/${enc(teamId)}`),
      update: (teamId, req) => request("PATCH", `/teams/${enc(teamId)}`, { body: req }),
    },

    projects: {
      list: (id) => request("GET", `/workspaces/${enc(id)}/projects`),
      create: (id, req) => request("POST", `/workspaces/${enc(id)}/projects`, { body: req }),
      get: (projectId) => request("GET", `/projects/${enc(projectId)}`),
      update: (projectId, req) => request("PATCH", `/projects/${enc(projectId)}`, { body: req }),
      archive: (projectId) => request("POST", `/projects/${enc(projectId)}/archive`),
      reopen: (projectId) => request("POST", `/projects/${enc(projectId)}/reopen`),
      bindWorkdir: (projectId, workdir) => request("PUT", `/projects/${enc(projectId)}/workdir`, { body: workdir }),
    },

    tasks: {
      list: (projectId, query) => request("GET", `/projects/${enc(projectId)}/tasks`, { query: taskQuery(query) }),
      create: (projectId, req) => request("POST", `/projects/${enc(projectId)}/tasks`, { body: req }),
      get: (taskId) => request("GET", `/tasks/${enc(taskId)}`),
      update: (taskId, req, opts) => request("PATCH", `/tasks/${enc(taskId)}`, { body: req, ifMatch: opts?.ifMatch }),
      transition: (taskId, req, opts) =>
        request("POST", `/tasks/${enc(taskId)}/transition`, { body: req, ifMatch: opts?.ifMatch }),
      assign: (taskId, req) => request("POST", `/tasks/${enc(taskId)}/assign`, { body: req }),
      unassign: (taskId) => request("POST", `/tasks/${enc(taskId)}/unassign`),
    },

    runs: {
      list: (projectId, q = {}) =>
        request("GET", `/projects/${enc(projectId)}/runs`, { query: { status: q.status?.join(","), taskId: q.taskId, limit: q.limit, cursor: q.cursor } }),
      create: (projectId, req) => request("POST", `/projects/${enc(projectId)}/runs`, { body: req }),
      get: (runId) => request("GET", `/runs/${enc(runId)}`),
      postMessage: (runId, req) => request("POST", `/runs/${enc(runId)}/messages`, { body: req }),
      cancel: (runId) => request("POST", `/runs/${enc(runId)}/cancel`),
      transcript: (runId) => request("GET", `/runs/${enc(runId)}/transcript`),
      createSessionToken: (projectId, req) => request("POST", `/projects/${enc(projectId)}/session-tokens`, { body: req }),
    },

    decisions: {
      list: (projectId, q = {}) =>
        request("GET", `/projects/${enc(projectId)}/decisions`, { query: { status: q.status?.join(","), limit: q.limit, cursor: q.cursor } }),
      get: (decisionId) => request("GET", `/decisions/${enc(decisionId)}`),
      resolve: (decisionId, req) => request("POST", `/decisions/${enc(decisionId)}/resolve`, { body: req }),
    },

    agentSources: {
      list: (id) => request("GET", `/workspaces/${enc(id)}/agent-sources`),
      create: (id, req) => request("POST", `/workspaces/${enc(id)}/agent-sources`, { body: req }),
      remove: (sourceId) => request("DELETE", `/agent-sources/${enc(sourceId)}`),
      check: (sourceId) => request("POST", `/agent-sources/${enc(sourceId)}/check`),
    },

    runners: {
      createPairingCode: (id, req = {}) => request("POST", `/workspaces/${enc(id)}/runners/pairing-codes`, { body: req }),
      list: (id) => request("GET", `/workspaces/${enc(id)}/runners`),
      revoke: (runnerId) => request("POST", `/runners/${enc(runnerId)}/revoke`),
    },

    environments: {
      list: (id) => request("GET", `/workspaces/${enc(id)}/environments`),
      get: (environmentId) => request("GET", `/environments/${enc(environmentId)}`),
      check: (environmentId) => request("POST", `/environments/${enc(environmentId)}/check`),
    },

    realtime: createRealtime(base, options),
  };
}

/* ---------------- realtime ---------------- */

interface Sub {
  id: string;
  scope: Scope;
  opts: SubscribeOptions;
  /** Last seq seen; resubscribe resumes after it. Undefined until the first ack / event. */
  lastSeq: number | undefined;
}

const BACKOFF_MIN_MS = 500;
const BACKOFF_MAX_MS = 30_000;
const PING_MS = 25_000;

function wsUrl(base: string, token: string): string {
  let origin = base;
  if (!origin) {
    const loc = (globalThis as { location?: { protocol: string; host: string } }).location;
    if (!loc) throw new Error("baseUrl is empty and there is no window.location");
    origin = `${loc.protocol}//${loc.host}`;
  }
  const u = new URL(WS_PATH, origin.replace(/^http/, "ws"));
  u.searchParams.set("token", token);
  return u.toString();
}

function createRealtime(base: string, options: PactClientOptions): RealtimeClient {
  const WS = options.WebSocket ?? globalThis.WebSocket;
  const subs = new Map<string, Sub>();
  const listeners = new Set<(s: ConnectionState) => void>();
  let state: ConnectionState = "closed";
  let socket: WebSocket | null = null;
  let attempts = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let closedByUser = false;
  let counter = 0;

  const setState = (s: ConnectionState) => {
    if (s === state) return;
    state = s;
    for (const l of [...listeners]) l(s);
  };

  const send = (msg: unknown) => {
    if (socket && socket.readyState === WS.OPEN) socket.send(JSON.stringify(msg));
  };

  const sendSubscribe = (sub: Sub) => {
    const afterSeq = sub.lastSeq ?? sub.opts.afterSeq;
    send({
      op: "subscribe",
      id: sub.id,
      scope: sub.scope,
      ...(afterSeq !== undefined ? { afterSeq } : {}),
      ...(sub.opts.types ? { types: sub.opts.types } : {}),
    });
  };

  const onMessage = (raw: unknown) => {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(String(raw)) as ServerMessage;
    } catch {
      return;
    }
    switch (msg.op) {
      case "event": {
        const sub = subs.get(msg.sub);
        if (!sub) return;
        const ev = msg.event as PactEvent;
        if (sub.lastSeq !== undefined && ev.seq <= sub.lastSeq) return; // duplicate after reconnect
        sub.lastSeq = ev.seq;
        sub.opts.onEvent(ev);
        return;
      }
      case "subscribed": {
        const sub = subs.get(msg.id);
        if (sub && (sub.lastSeq === undefined || sub.lastSeq < msg.headSeq)) sub.lastSeq = msg.headSeq;
        return;
      }
      case "chunk": {
        const sub = subs.get(msg.sub);
        sub?.opts.onChunk?.({ runId: msg.runId, sessionId: msg.sessionId, kind: msg.kind, text: msg.text });
        return;
      }
      case "resync_required": {
        const sub = subs.get(msg.sub);
        if (!sub) return;
        sub.lastSeq = undefined; // the following `subscribed` ack sets it to the head
        sub.opts.onResync?.(msg.reason);
        return;
      }
      case "error": {
        const sub = msg.id ? subs.get(msg.id) : undefined;
        if (!sub) return;
        if (msg.error.code === "forbidden") subs.delete(sub.id); // do not resubscribe
        sub.opts.onError?.(msg.error);
        return;
      }
      default:
        return;
    }
  };

  const clearTimers = () => {
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (pingTimer) clearInterval(pingTimer);
    reconnectTimer = null;
    pingTimer = null;
  };

  const scheduleReconnect = () => {
    if (closedByUser || subs.size === 0 || reconnectTimer) return;
    const delay = Math.min(BACKOFF_MAX_MS, BACKOFF_MIN_MS * 2 ** attempts) * (0.75 + Math.random() * 0.5);
    attempts++;
    setState("connecting");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const connect = () => {
    if (socket || closedByUser || subs.size === 0) return;
    const token = options.getToken();
    if (!token) {
      setState("closed");
      return;
    }
    setState("connecting");
    let ws: WebSocket;
    try {
      ws = new WS(wsUrl(base, token));
    } catch {
      scheduleReconnect();
      return;
    }
    socket = ws;
    ws.onopen = () => {
      attempts = 0;
      setState("open");
      for (const sub of subs.values()) sendSubscribe(sub);
      pingTimer = setInterval(() => send({ op: "ping" }), PING_MS);
    };
    ws.onmessage = (e: MessageEvent) => onMessage(e.data);
    ws.onclose = () => {
      if (socket === ws) socket = null;
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = null;
      if (closedByUser || subs.size === 0) setState("closed");
      else scheduleReconnect();
    };
    ws.onerror = () => {
      // onclose follows and handles reconnection.
    };
  };

  return {
    subscribe(scope, opts) {
      closedByUser = false;
      const sub: Sub = { id: `s${++counter}`, scope, opts, lastSeq: opts.afterSeq };
      subs.set(sub.id, sub);
      if (socket && socket.readyState === WS.OPEN) sendSubscribe(sub);
      else if (!socket && !reconnectTimer) connect();
      return () => {
        if (!subs.delete(sub.id)) return;
        send({ op: "unsubscribe", id: sub.id });
        if (subs.size === 0) {
          clearTimers();
          socket?.close(1000, "no subscriptions");
          socket = null;
          setState("closed");
        }
      };
    },

    onStateChange(cb) {
      listeners.add(cb);
      cb(state);
      return () => listeners.delete(cb);
    },

    close() {
      closedByUser = true;
      clearTimers();
      subs.clear();
      socket?.close(1000, "client closed");
      socket = null;
      setState("closed");
    },
  };
}
