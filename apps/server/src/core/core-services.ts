/**
 * Core capabilities of a workspace (spec/09 §6.5, §7.3, §7.4, §8.3): the core view, LLM endpoints
 * with their connection check, the server-side completion call (W5-B: keys never leave the
 * server), and the assembled context.
 */
import {
  CreateLlmEndpointRequest,
  EMPTY_CORE,
  LlmCompleteRequest,
  UpdateLlmEndpointRequest,
  newId,
  type AgentSource,
  type CoreCapabilities,
  type CoreKind,
  type CoreView,
  type LlmCheckResponse,
  type LlmCompleteResponse,
  type LlmEndpoint,
  type PutCoreRequest,
  type User,
  type WorkspaceContext,
} from "@pactui/protocol";
import type { z } from "zod";
import { AppError, notFound } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import { actorOf, isRunPrincipal, requireProjectFor, requireWorkspace, type Caller } from "./access.js";
import type { AgentServices } from "./agent-services.js";
import type { Core } from "./core.js";

/** Server-side value of a `secret:<NAME>` reference; never returned or stored. */
export function secretValue(keyRef: string | null): string | undefined {
  if (!keyRef?.startsWith("secret:")) return undefined;
  const name = keyRef.slice("secret:".length).replace(/[^A-Za-z0-9_]/g, "_").toUpperCase();
  const v = process.env[`PACTUI_SECRET_${name}`];
  return v ? v : undefined;
}

const DEFAULT_BASE: Record<LlmEndpoint["provider"], string | null> = {
  anthropic: "https://api.anthropic.com",
  openai: "https://api.openai.com/v1",
  ollama: "http://127.0.0.1:11434",
  openai_compatible: null,
};

/**
 * One minimal request per provider: list models (OpenAI-style, Ollama) or a 1-token message
 * (Anthropic). A missing key is reported without any network call.
 */
export async function probeLlm(e: LlmEndpoint, timeoutMs = 5000): Promise<LlmCheckResponse> {
  const key = secretValue(e.keyRef);
  const keyPresent = !!key;
  const needsKey = e.provider === "anthropic" || e.provider === "openai";
  if (needsKey && !keyPresent) return { status: "error", latencyMs: null, error: "key_missing", keyPresent };
  const base = (e.baseUrl ?? DEFAULT_BASE[e.provider])?.replace(/\/+$/, "");
  if (!base) return { status: "error", latencyMs: null, error: "base_url_missing", keyPresent };
  const started = Date.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    let res: Response;
    if (e.provider === "anthropic") {
      res = await fetch(`${base}/v1/messages`, {
        method: "POST",
        signal: ctl.signal,
        headers: { "content-type": "application/json", "x-api-key": key!, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: e.model, max_tokens: 1, messages: [{ role: "user", content: "ping" }] }),
      });
    } else if (e.provider === "ollama") {
      res = await fetch(`${base}/api/tags`, { signal: ctl.signal });
      if (res.ok) {
        const body = (await res.json()) as { models?: { name: string }[] };
        const names = (body.models ?? []).map((m) => m.name);
        const found = names.some((n) => n === e.model || n === `${e.model}:latest` || n.split(":")[0] === e.model);
        if (!found) return { status: "error", latencyMs: Date.now() - started, error: "model_not_found", keyPresent };
      }
    } else {
      res = await fetch(`${base}/models`, { signal: ctl.signal, headers: key ? { authorization: `Bearer ${key}` } : {} });
    }
    const latencyMs = Date.now() - started;
    if (!res.ok) return { status: "error", latencyMs, error: `http_${res.status}`, keyPresent };
    return { status: "ok", latencyMs, error: null, keyPresent };
  } catch (err) {
    return { status: "error", latencyMs: null, error: (err as Error).name === "AbortError" ? "timeout" : "unreachable", keyPresent };
  } finally {
    clearTimeout(timer);
  }
}

/** Upper bound of one completion call (W5-B). */
export const LLM_TIMEOUT_MS = 60_000;

const llmFail = (reason: string, message: string, extra: Record<string, unknown> = {}) => new AppError("llm_failed", message, { reason, ...extra });

/**
 * One non-streaming completion against an endpoint (W5-B). Anthropic Messages, OpenAI-style chat
 * completions (openai, openai_compatible) and Ollama /api/chat. The key is read from the server
 * env and never returned; provider error bodies are not passed through.
 */
export async function completeLlm(e: LlmEndpoint, input: z.input<typeof LlmCompleteRequest>, timeoutMs = LLM_TIMEOUT_MS): Promise<LlmCompleteResponse> {
  const req = LlmCompleteRequest.parse(input);
  const key = secretValue(e.keyRef);
  if ((e.provider === "anthropic" || e.provider === "openai") && !key) throw llmFail("key_missing", `the key ${e.keyRef ?? "(none)"} is not set on the server`);
  const base = (e.baseUrl ?? DEFAULT_BASE[e.provider])?.replace(/\/+$/, "");
  if (!base) throw llmFail("base_url_missing", "the endpoint has no base URL");
  const maxTokens = req.maxTokens ?? e.options.maxTokens ?? 1024;
  const temperature = req.temperature ?? e.options.temperature;
  const started = Date.now();
  const post = async (url: string, headers: Record<string, string>, body: unknown): Promise<Record<string, unknown>> => {
    let res: Response;
    try {
      res = await fetch(url, { method: "POST", signal: AbortSignal.timeout(timeoutMs), headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    } catch (err) {
      const name = (err as Error).name;
      throw llmFail(name === "TimeoutError" || name === "AbortError" ? "timeout" : "unreachable", `the LLM endpoint did not answer (${name})`);
    }
    if (!res.ok) throw llmFail(`http_${res.status}`, `the LLM endpoint answered HTTP ${res.status}`, { status: res.status });
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      throw llmFail("bad_response", "the LLM endpoint did not return JSON");
    }
  };
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
  let text: string;
  let stopReason: string | null;
  let usage: LlmCompleteResponse["usage"];
  if (e.provider === "anthropic") {
    const body = await post(
      `${base}/v1/messages`,
      { "x-api-key": key!, "anthropic-version": "2023-06-01" },
      { model: e.model, max_tokens: maxTokens, ...(req.system ? { system: req.system } : {}), ...(temperature !== undefined ? { temperature } : {}), messages: req.messages },
    );
    const content = Array.isArray(body.content) ? (body.content as { type?: string; text?: string }[]) : [];
    text = content.filter((c) => c.type === "text" && typeof c.text === "string").map((c) => c.text).join("");
    stopReason = typeof body.stop_reason === "string" ? body.stop_reason : null;
    const u = (body.usage ?? {}) as Record<string, unknown>;
    usage = { inputTokens: num(u.input_tokens), outputTokens: num(u.output_tokens) };
  } else if (e.provider === "ollama") {
    const messages = [...(req.system ? [{ role: "system", content: req.system }] : []), ...req.messages];
    const body = await post(`${base}/api/chat`, {}, { model: e.model, messages, stream: false, options: { num_predict: maxTokens, ...(temperature !== undefined ? { temperature } : {}) } });
    const msg = (body.message ?? {}) as { content?: unknown };
    text = typeof msg.content === "string" ? msg.content : "";
    stopReason = typeof body.done_reason === "string" ? body.done_reason : null;
    usage = { inputTokens: num(body.prompt_eval_count), outputTokens: num(body.eval_count) };
  } else {
    const messages = [...(req.system ? [{ role: "system", content: req.system }] : []), ...req.messages];
    const body = await post(`${base}/chat/completions`, key ? { authorization: `Bearer ${key}` } : {}, {
      model: e.model,
      messages,
      max_tokens: maxTokens,
      ...(temperature !== undefined ? { temperature } : {}),
    });
    const choice = (Array.isArray(body.choices) ? body.choices[0] : undefined) as { message?: { content?: unknown }; finish_reason?: unknown } | undefined;
    text = typeof choice?.message?.content === "string" ? choice.message.content : "";
    stopReason = typeof choice?.finish_reason === "string" ? choice.finish_reason : null;
    const u = (body.usage ?? {}) as Record<string, unknown>;
    usage = { inputTokens: num(u.prompt_tokens), outputTokens: num(u.completion_tokens) };
  }
  return { text, stopReason, usage, endpointId: e.id, provider: e.provider, model: e.model, latencyMs: Date.now() - started };
}

/** The workspace's core LLM endpoint, or 422 core_missing. */
export async function coreLlmEndpoint(store: ProjectionStore, workspaceId: string): Promise<LlmEndpoint> {
  const ws = await store.getWorkspace(workspaceId);
  if (!ws) throw notFound("workspace");
  const id = ws.core?.llmEndpointId ?? null;
  const e = id ? await store.getLlmEndpoint(id) : null;
  if (!e) throw new AppError("core_missing", "the workspace has no LLM endpoint set", { missing: ["llm"] });
  return e;
}

/** Builds the core view (§8.3): references resolved, no key values, `missing` filled. */
export async function buildCoreView(store: ProjectionStore, agents: AgentServices, workspaceId: string): Promise<CoreView> {
  const ws = await store.getWorkspace(workspaceId);
  if (!ws) throw notFound("workspace");
  const core: CoreCapabilities = { ...EMPTY_CORE, ...ws.core };
  const envs = await store.listEnvironments(ws.id);
  const llmE = core.llmEndpointId ? await store.getLlmEndpoint(core.llmEndpointId) : null;
  const llm: CoreView["llm"] = llmE
    ? {
        endpointId: llmE.id,
        name: llmE.name,
        provider: llmE.provider,
        model: llmE.model,
        baseUrl: llmE.baseUrl,
        keyRef: llmE.keyRef,
        keyPresent: !!secretValue(llmE.keyRef),
        status: llmE.check.status,
        checkedAt: llmE.check.at,
      }
    : null;
  const sources = (await Promise.all(core.agentSourceIds.map((id) => store.getAgentSource(id)))).filter((s): s is AgentSource => !!s);
  const availabilityOf = (s: AgentSource): "available" | "unavailable" | "unknown" => {
    const list = agents.availability(s, envs);
    if (list.some((a) => a.status === "available")) return "available";
    if (list.every((a) => a.status === "unavailable")) return "unavailable";
    return "unknown";
  };
  const agentItems: CoreView["agents"] = sources.map((s) => ({
    sourceId: s.id,
    name: s.name,
    kind: s.kind,
    registryId: s.kind === "acp" ? (s.config.registryId ?? null) : null,
    availability: availabilityOf(s),
  }));
  const env = core.defaultEnvironmentId ? envs.find((e) => e.id === core.defaultEnvironmentId) : undefined;
  const runtime: CoreView["runtime"] = env ? { environmentId: env.id, name: env.name, kind: env.kind, status: env.status } : null;
  const workers = (await store.listWorkers(ws.id)).filter((w) => w.status !== "retired");
  const items = await Promise.all(
    workers.map(async (w) => ({ id: w.id, name: w.name, isDefault: w.isDefault, status: w.status, queued: (await store.listQueue(w.id)).length })),
  );
  const def = workers.find((w) => w.isDefault);
  const defSource = def?.binding.agentSourceId ? await store.getAgentSource(def.binding.agentSourceId) : null;
  const missing: CoreKind[] = [];
  if (!llm) missing.push("llm");
  if (agentItems.length === 0) missing.push("agents");
  if (!runtime) missing.push("runtime");
  // The default executor counts as missing when its agent source is not set or not usable.
  if (!def || !defSource || availabilityOf(defSource) === "unavailable") missing.push("workers");
  return {
    workspaceId: ws.id,
    version: ws.version,
    llm,
    agents: agentItems,
    runtime,
    workers: { defaultWorkerId: def?.id ?? null, count: workers.length, items },
    missing,
  };
}

export class CoreServices {
  constructor(
    readonly core: Core,
    readonly agents: AgentServices,
  ) {}

  private get store() {
    return this.core.storage.projections;
  }

  async getCore(caller: Caller, workspaceId: string): Promise<CoreView> {
    await this.requireRead(caller, workspaceId);
    return buildCoreView(this.store, this.agents, workspaceId);
  }

  /** Read access for users (member) and run principals (their project's workspace only). */
  private async requireRead(caller: Caller, workspaceId: string) {
    if (isRunPrincipal(caller)) {
      const p = await this.store.getProject(caller.projectId);
      if (!p || p.workspaceId !== workspaceId) throw notFound("workspace");
      return;
    }
    await requireWorkspace(this.store, caller, workspaceId, "read");
  }

  async putCore(user: User, workspaceId: string, req: PutCoreRequest): Promise<CoreView> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "manage_workspace");
      const bad = (field: string) => new AppError("validation_failed", `${field} not found in this workspace`, { field });
      if (req.llmEndpointId) {
        const e = await store.getLlmEndpoint(req.llmEndpointId);
        if (!e || e.workspaceId !== workspace.id) throw bad("llmEndpointId");
      }
      for (const id of req.agentSourceIds) {
        const s = await store.getAgentSource(id);
        if (!s || s.workspaceId !== workspace.id) throw bad("agentSourceIds");
      }
      if (new Set(req.agentSourceIds).size !== req.agentSourceIds.length) throw new AppError("validation_failed", "duplicate agent source", { field: "agentSourceIds" });
      if (req.defaultEnvironmentId) {
        const env = await store.getEnvironment(req.defaultEnvironmentId);
        if (!env || env.workspaceId !== workspace.id) throw bad("defaultEnvironmentId");
      }
      const from = { ...EMPTY_CORE, ...workspace.core };
      const to: CoreCapabilities = { ...from, llmEndpointId: req.llmEndpointId, agentSourceIds: req.agentSourceIds, defaultEnvironmentId: req.defaultEnvironmentId };
      if (JSON.stringify(from) === JSON.stringify(to)) return;
      await ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.core_changed", { from, to });
    });
    return buildCoreView(this.store, this.agents, workspaceId);
  }

  /* ---------------- LLM endpoints (§7.4) ---------------- */

  async listLlmEndpoints(user: User, workspaceId: string): Promise<LlmEndpoint[]> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return (await this.store.listLlmEndpoints(workspaceId)).map(withKeyPresent);
  }

  private async requireEndpoint(user: User, endpointId: string, action: "read" | "write_task" | "manage_workspace") {
    const e = await this.store.getLlmEndpoint(endpointId);
    if (!e) throw notFound("llm endpoint");
    try {
      await requireWorkspace(this.store, user, e.workspaceId, action);
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("llm endpoint");
      throw err;
    }
    return e;
  }

  async getLlmEndpoint(user: User, endpointId: string): Promise<LlmEndpoint> {
    return withKeyPresent(await this.requireEndpoint(user, endpointId, "read"));
  }

  async createLlmEndpoint(user: User, workspaceId: string, input: z.input<typeof CreateLlmEndpointRequest>): Promise<LlmEndpoint> {
    const req = CreateLlmEndpointRequest.parse(input);
    checkBaseUrl(req.provider, req.baseUrl);
    const endpointId = newId("llmEndpoint");
    await this.core.execute(actorOf(user), async (ctx) => {
      const { workspace } = await requireWorkspace(ctx.tx.projections, user, workspaceId, "manage_workspace");
      if (req.environmentId) {
        const env = await ctx.tx.projections.getEnvironment(req.environmentId);
        if (!env || env.workspaceId !== workspace.id) throw new AppError("validation_failed", "environment not found in this workspace", { field: "environmentId" });
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "llm_endpoint.created", { endpointId, ...req });
    });
    return withKeyPresent((await this.store.getLlmEndpoint(endpointId))!);
  }

  async updateLlmEndpoint(user: User, endpointId: string, input: z.input<typeof UpdateLlmEndpointRequest>): Promise<LlmEndpoint> {
    const req = UpdateLlmEndpointRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const e = await this.requireEndpoint(user, endpointId, "manage_workspace");
      if (req.baseUrl !== undefined) checkBaseUrl(e.provider, req.baseUrl);
      const changes = Object.fromEntries(Object.entries(req).filter(([, v]) => v !== undefined));
      if (Object.keys(changes).length === 0) return;
      await ctx.emit({ kind: "workspace", id: e.workspaceId }, "llm_endpoint.updated", { endpointId: e.id, ...changes });
    });
    return withKeyPresent((await this.store.getLlmEndpoint(endpointId))!);
  }

  async deleteLlmEndpoint(user: User, endpointId: string): Promise<void> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const e = await this.requireEndpoint(user, endpointId, "manage_workspace");
      const ws = await ctx.tx.projections.getWorkspace(e.workspaceId);
      if (ws?.core.llmEndpointId === e.id) throw new AppError("in_use", "the core capabilities use this LLM endpoint", { core: true });
      await ctx.emit({ kind: "workspace", id: e.workspaceId }, "llm_endpoint.removed", { endpointId: e.id });
    });
  }

  async checkLlmEndpoint(user: User, endpointId: string): Promise<LlmCheckResponse> {
    const e = await this.requireEndpoint(user, endpointId, "manage_workspace");
    const r = await probeLlm(e);
    await this.core.execute(actorOf(user), async (ctx) => {
      await ctx.emit({ kind: "workspace", id: e.workspaceId }, "llm_endpoint.checked", {
        endpointId: e.id,
        status: r.status,
        error: r.error,
        keyPresent: r.keyPresent,
      });
    });
    return r;
  }

  /** POST /llm-endpoints/{id}/complete: members who can write in the endpoint's workspace. */
  async completeWithEndpoint(user: User, endpointId: string, req: z.input<typeof LlmCompleteRequest>): Promise<LlmCompleteResponse> {
    const e = await this.requireEndpoint(user, endpointId, "write_task");
    return completeLlm(e, req);
  }

  /** POST /workspaces/{W}/llm/complete: the workspace's core LLM. */
  async completeWithCore(user: User, workspaceId: string, req: z.input<typeof LlmCompleteRequest>): Promise<LlmCompleteResponse> {
    await requireWorkspace(this.store, user, workspaceId, "write_task");
    return completeLlm(await coreLlmEndpoint(this.store, workspaceId), req);
  }

  /* ---------------- context (§8.1, same shape as MCP pactui_get_context) ---------------- */

  async getContext(caller: Caller, workspaceId: string, q: { projectId?: string | undefined; taskId?: string | undefined }): Promise<WorkspaceContext> {
    await this.requireRead(caller, workspaceId);
    const ws = (await this.store.getWorkspace(workspaceId))!;
    let projectId = q.projectId;
    let task = null;
    if (q.taskId) {
      task = await this.store.getTask(q.taskId);
      if (!task) throw notFound("task");
      projectId = projectId ?? task.projectId;
      if (task.projectId !== projectId) throw notFound("task");
    }
    let project = null;
    if (projectId) {
      ({ project } = await requireProjectFor(this.store, caller, projectId, "read"));
      if (project.workspaceId !== ws.id) throw notFound("project");
    }
    const decisions = project
      ? (await this.store.listDecisions(project.id, { status: ["open"] }, { limit: 50 })).items
          .filter((d) => !task || d.taskId === task.id)
          .map((d) => ({ id: d.id, kind: d.kind, question: d.question, taskId: d.taskId, options: d.options }))
      : [];
    return {
      workspace: { id: ws.id, name: ws.name },
      core: await buildCoreView(this.store, this.agents, ws.id),
      project,
      modules: project?.modules ?? [],
      workdir: project?.workdir ?? null,
      task,
      decisions,
    };
  }
}

function withKeyPresent(e: LlmEndpoint): LlmEndpoint {
  return { ...e, check: { ...e.check, keyPresent: !!secretValue(e.keyRef) } };
}

/** https only, except Ollama (local or runner hosts may be plain http). */
function checkBaseUrl(provider: LlmEndpoint["provider"], url: string | null | undefined) {
  if (!url) return;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new AppError("validation_failed", "baseUrl is not a URL", { field: "baseUrl" });
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && (provider === "ollama" || local))) {
    throw new AppError("validation_failed", "baseUrl must use https", { field: "baseUrl" });
  }
}
