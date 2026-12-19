/**
 * The Harness API that uploaded module code sees (spec/05 §4, the `records` and dispatch rows), served
 * inside the command that runs the hook. Every call is checked against what the workspace granted
 * the module at install time:
 *
 * - records: read own collections, or another module's when `collection:<id>` is a granted read;
 *   write own collections only, validated against the collection schema and states.
 * - dispatch: `dispatch:create` / `dispatch:cancel`, and only from actions (a hook reacting to an
 *   event has no person or agent behind it). A module sees and changes only dispatches it created.
 * - llm: `llm:invoke`, and only in actions that declare `requiresCore: ["llm"]`. Those actions run
 *   outside the write transaction (see `detachedHarnessApi`), so a slow model never holds the lock.
 */
import { LlmCompleteRequest, newId, rankBetween, type Actor, type LlmCompleteResponse, type Collection, type Dispatch, type ModuleInstallation, type PactRecord, type Project, type Scope, type Workspace } from "@pactui/protocol";
import { AppError, forbidden, notFound } from "../errors.js";
import type { Caller } from "../core/access.js";
import type { CommandContext, Core } from "../core/core.js";
import type { DispatchServices } from "../core/dispatch-services.js";
import { validateJson } from "./jsonschema.js";
import type { HarnessApi, HarnessMethod } from "./sandbox.js";

export interface HarnessScope {
  ctx: CommandContext;
  workspace: Workspace;
  project: Project | null;
  installation: ModuleInstallation;
  /** null inside event hooks */
  caller: Caller | null;
  dispatches: DispatchServices | null;
  emit: CommandContext["emit"];
  /** Set when the hook queued, changed or cancelled a dispatch (the scheduler needs a kick after commit). */
  touchedDispatch?: boolean;
  /** The workspace's LLM; set only for actions that declare `requiresCore: ["llm"]`. */
  llm?: ((req: unknown) => Promise<LlmCompleteResponse>) | null;
}

const str = (v: unknown, field: string): string => {
  if (typeof v !== "string" || !v) throw new AppError("validation_failed", `${field} must be a non-empty string`, { field });
  return v;
};
const obj = (v: unknown, field: string): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new AppError("validation_failed", `${field} must be an object`, { field });
  return v as Record<string, unknown>;
};

/** What module code gets for a record. */
const view = (r: PactRecord) => ({ id: r.id, collection: r.collectionId, state: r.state, data: r.data, archived: r.archived, seq: r.seq, updatedAt: r.updatedAt });
const dispatchView = (d: Dispatch) => ({
  id: d.id,
  projectId: d.projectId,
  workerId: d.workerId,
  taskId: d.taskId,
  status: d.status,
  runId: d.runId,
  notBefore: d.notBefore,
  error: d.error ? { code: d.error.code, message: d.error.message } : null,
  recordId: d.origin.recordId ?? null,
});

export function harnessApi(s: HarnessScope): HarnessApi {
  const projections = () => s.ctx.tx.projections;
  const moduleId = s.installation.moduleId;
  const fullId = (name: string) => (name.includes(":") ? name : `${moduleId}:${name}`);

  async function collection(name: unknown, write: boolean): Promise<Collection> {
    const id = fullId(str(name, "collection"));
    const own = id.startsWith(`${moduleId}:`);
    if (write && !own) throw forbidden(`${moduleId} can only write its own collections`);
    if (!own && !s.installation.grantedReads.some((r) => r.source === `collection:${id}`)) {
      throw new AppError("capability_not_granted", `the module has no granted read for collection:${id}`, { source: `collection:${id}` });
    }
    const c = await projections().getCollection(s.workspace.id, id);
    if (!c) throw notFound("collection");
    return c;
  }

  function scopeOf(c: Collection): Scope {
    if (c.scope === "workspace") return { kind: "workspace", id: s.workspace.id };
    if (!s.project) throw new AppError("validation_failed", "this collection lives in projects; call it from a project", { reason: "project_required" });
    return { kind: "project", id: s.project.id };
  }

  async function record(id: unknown, write: boolean): Promise<{ r: PactRecord; c: Collection }> {
    const r = await projections().getRecord(str(id, "recordId"));
    if (!r || r.workspaceId !== s.workspace.id) throw notFound("record");
    const c = await collection(r.collectionId, write);
    if (r.scopeId !== scopeOf(c).id) throw notFound("record");
    return { r, c };
  }

  async function check(c: Collection, data: Record<string, unknown>, state: string | null, exceptId?: string) {
    const issues = validateJson(c.schema, data);
    if (issues.length) throw new AppError("validation_failed", "record does not match the collection schema", { issues });
    if (state !== null && c.states && !c.states.includes(state)) {
      throw new AppError("validation_failed", `state must be one of ${c.states.join(", ")}`, { field: "state", states: c.states });
    }
    if (c.uniqueBy && data[c.uniqueBy] !== undefined) {
      const dup = await projections().findRecordBy(s.workspace.id, c.id, scopeOf(c).id, c.uniqueBy, data[c.uniqueBy]);
      if (dup && dup.id !== exceptId && !dup.archived) throw new AppError("conflict", `${c.uniqueBy} must be unique`, { recordId: dup.id });
    }
  }

  function needs(cap: "dispatch:create" | "dispatch:cancel"): Caller {
    if (!s.installation.grantedCapabilities.includes(cap)) throw new AppError("capability_not_granted", `the module was not granted ${cap}`, { capability: cap });
    if (!s.caller || !s.dispatches) throw new AppError("validation_failed", "dispatches can only be changed from an action", { reason: "action_only" });
    return s.caller;
  }

  async function ownDispatch(id: unknown): Promise<Dispatch> {
    const d = await projections().getDispatch(str(id, "dispatchId"));
    if (!d || d.workspaceId !== s.workspace.id || d.origin.moduleId !== moduleId) throw notFound("dispatch");
    return d;
  }

  const input = (o: Record<string, unknown>) =>
    o.input !== undefined ? o.input : typeof o.prompt === "string" ? [{ type: "text", text: o.prompt }] : undefined;

  const methods: Record<HarnessMethod, (args: unknown[]) => Promise<unknown>> = {
    "records.list": async ([q]) => {
      const o = q === undefined ? {} : obj(q, "query");
      const c = await collection(o.collection, false);
      const res = await projections().listRecords(
        s.workspace.id,
        c.id,
        { scopeIds: [scopeOf(c).id], state: typeof o.state === "string" ? o.state : undefined, includeArchived: o.includeArchived === true },
        { limit: Math.min(Number(o.limit ?? 500) || 500, 500) },
      );
      return res.items.map(view);
    },
    "records.get": async ([id]) => {
      try {
        return view((await record(id, false)).r);
      } catch (err) {
        if (err instanceof AppError && err.code === "not_found") return null;
        throw err;
      }
    },
    "records.find": async ([name, field, value]) => {
      const c = await collection(name, false);
      const r = await projections().findRecordBy(s.workspace.id, c.id, scopeOf(c).id, str(field, "field"), value);
      return r ? view(r) : null;
    },
    "records.create": async ([name, data, state]) => {
      const c = await collection(name, true);
      const d = obj(data, "data");
      const st = typeof state === "string" ? state : (c.states?.[0] ?? null);
      await check(c, d, st);
      const recordId = newId("record");
      await s.emit(scopeOf(c), "record.created", { recordId, collectionId: c.id, state: st, data: d });
      return view((await projections().getRecord(recordId))!);
    },
    "records.update": async ([id, patch]) => {
      const { r, c } = await record(id, true);
      const p = obj(patch, "patch");
      await check(c, { ...r.data, ...p }, null, r.id);
      await s.emit(scopeOf(c), "record.updated", { recordId: r.id, collectionId: c.id, data: p });
      return view((await projections().getRecord(r.id))!);
    },
    "records.setState": async ([id, state]) => {
      const { r, c } = await record(id, true);
      const to = str(state, "state");
      await check(c, r.data, to, r.id);
      if (r.state !== to) await s.emit(scopeOf(c), "record.state_changed", { recordId: r.id, collectionId: c.id, from: r.state, to });
      return view((await projections().getRecord(r.id))!);
    },
    "records.archive": async ([id]) => {
      const { r, c } = await record(id, true);
      if (!r.archived) await s.emit(scopeOf(c), "record.archived", { recordId: r.id, collectionId: c.id });
      return { id: r.id, archived: true };
    },
    "dispatch.create": async ([req]) => {
      const caller = needs("dispatch:create");
      if (!s.project) throw new AppError("validation_failed", "dispatches belong to a project", { reason: "project_required" });
      const o = obj(req, "dispatch");
      const id = await s.dispatches!.queueIn(
        s.ctx,
        caller,
        s.workspace.id,
        {
          projectId: s.project.id,
          ...(o.workerId ? { workerId: o.workerId as never } : {}),
          ...(o.taskId ? { taskId: o.taskId as never } : {}),
          input: input(o) as never,
          ...(o.notBefore !== undefined ? { notBefore: o.notBefore as string | null } : {}),
          ...(typeof o.recordId === "string" ? { recordId: o.recordId } : {}),
        },
        { kind: "module", moduleId },
      );
      s.touchedDispatch = true;
      return dispatchView((await projections().getDispatch(id))!);
    },
    "dispatch.update": async ([id, req]) => {
      const caller = needs("dispatch:create");
      const d = await ownDispatch(id);
      const o = obj(req, "changes");
      const body: Record<string, unknown> = {};
      if (o.workerId !== undefined) body.workerId = o.workerId;
      if (o.notBefore !== undefined) body.notBefore = o.notBefore;
      const inp = input(o);
      if (inp !== undefined) body.input = inp;
      await s.dispatches!.updateIn(s.ctx, caller, d.id, body);
      s.touchedDispatch = true;
      return dispatchView((await projections().getDispatch(d.id))!);
    },
    "dispatch.cancel": async ([id]) => {
      const caller = needs("dispatch:cancel");
      const d = await ownDispatch(id);
      await s.dispatches!.cancelIn(s.ctx, caller, d.id);
      return dispatchView((await projections().getDispatch(d.id))!);
    },
    "dispatch.get": async ([id]) => {
      try {
        return dispatchView(await ownDispatch(id));
      } catch (err) {
        if (err instanceof AppError && err.code === "not_found") return null;
        throw err;
      }
    },
    "util.rankBetween": async ([a, b]) => rankBetween(typeof a === "string" ? a : null, typeof b === "string" ? b : null),
    "llm.complete": async ([req]) => {
      if (!s.installation.grantedCapabilities.includes("llm:invoke")) {
        throw new AppError("capability_not_granted", "the module was not granted llm:invoke", { capability: "llm:invoke" });
      }
      if (!s.llm) {
        throw new AppError("validation_failed", 'ctx.llm.complete works only in actions that declare requiresCore: ["llm"]', { reason: "llm_action_only" });
      }
      const parsed = LlmCompleteRequest.safeParse(req);
      if (!parsed.success) throw new AppError("validation_failed", "invalid completion request", { issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
      return s.llm(parsed.data);
    },
  };

  return (method, args) => methods[method](args);
}

/**
 * Harness API for actions that run outside the write transaction (`requiresCore: ["llm"]`, W5-B):
 * every call that touches data commits on its own, so the action is not atomic; an LLM call holds no
 * lock. `onEmit` collects the event ids for the action's response.
 */
export function detachedHarnessApi(
  core: Core,
  actor: Actor,
  base: Omit<HarnessScope, "ctx" | "emit">,
  onEmit: (eventId: string) => void,
): { api: HarnessApi; touched: () => boolean } {
  let touched = false;
  const api: HarnessApi = async (method, args) => {
    if (method === "llm.complete" || method === "util.rankBetween") {
      return harnessApi({ ...base, ctx: null as never, emit: null as never })(method, args);
    }
    const { result } = await core.execute(actor, async (ctx) => {
      const scope: HarnessScope = {
        ...base,
        ctx,
        emit: async (sc, type, payload, opts) => {
          const e = await ctx.emit(sc, type, payload, opts);
          onEmit(e.id);
          return e;
        },
      };
      const r = await harnessApi(scope)(method, args);
      if (scope.touchedDispatch) touched = true;
      return r;
    });
    return result;
  };
  return { api, touched: () => touched };
}
