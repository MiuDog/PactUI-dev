/**
 * M2.5 entities (spec/09 §6–§8): LLM endpoints, the module contract with declared reads, module
 * installations and attachments, rail items, collections and records, workers and dispatches, and the
 * core-capability view. Workspace itself lives in entities.ts.
 */
import { z } from "zod";
import { idSchema } from "./ids.js";
import { Actor, IsoDateTime, WorkspaceRole } from "./common.js";
import { ContentBlock } from "./agents.js";

const Meta = {
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  version: z.number().int().nonnegative(),
};

/* ---------- LlmEndpoint (§7.4) ---------- */

export const LlmProvider = z.enum(["anthropic", "openai", "ollama", "openai_compatible"]);
export type LlmProvider = z.infer<typeof LlmProvider>;
/** `secret:<NAME>`; the value comes from the server env `PACTUI_SECRET_<NAME>` and is never stored or returned. */
export const KeyRef = z.string().regex(/^secret:[A-Z0-9_]{1,64}$/, "expected secret:<NAME> (A-Z, 0-9, _)");

export const LlmCheck = z.object({
  status: z.enum(["unchecked", "ok", "error"]),
  at: IsoDateTime.nullable(),
  error: z.string().nullable(),
  keyPresent: z.boolean(),
});
export type LlmCheck = z.infer<typeof LlmCheck>;

export const LlmEndpoint = z.object({
  id: idSchema("llmEndpoint"),
  workspaceId: idSchema("workspace"),
  name: z.string().min(1).max(80),
  provider: LlmProvider,
  model: z.string().min(1).max(120),
  baseUrl: z.string().nullable(),
  keyRef: KeyRef.nullable(),
  options: z.object({ temperature: z.number().optional(), maxTokens: z.number().int().positive().optional() }).default({}),
  environmentId: idSchema("environment").nullable(),
  check: LlmCheck,
  ...Meta,
});
export type LlmEndpoint = z.infer<typeof LlmEndpoint>;

/* ---------- module manifest (§6.2) ---------- */

export const READ_SOURCES = ["workspace", "core", "project", "task", "decision", "run", "worker", "dispatch", "member"] as const;
export const ReadSource = z.union([z.enum(READ_SOURCES), z.string().regex(/^collection:[a-z0-9_.-]+:[a-z0-9_]+$/)]);
export type ReadSource = z.infer<typeof ReadSource>;

/** Declared readable fields (D-0028 §4). Paths only: no wildcards. */
export const FieldRead = z.object({
  source: ReadSource,
  fields: z
    .array(z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*(\[\])?(\.[A-Za-z_][A-Za-z0-9_]*(\[\])?)*$/, "field path without wildcards"))
    .min(1),
  scope: z.enum(["workspace", "project"]),
  where: z.record(z.string(), z.unknown()).optional(),
});
export type FieldRead = z.infer<typeof FieldRead>;

/**
 * Fields no module may declare (§6.5a): key references, member e-mail and login data, run / session
 * tokens, sensitive worker binding config. Matched as `source:path` prefixes.
 */
export const UNREADABLE_FIELDS = [
  "core:llm.keyRef",
  "member:email",
  "member:password",
  "member:passwordHash",
  "member:tokens",
  "run:token",
  "run:sessionToken",
  "worker:binding.config",
] as const;

/** Readable fields per source; anything else is `field_not_readable` (unknown field). Collections are schema-driven. */
export const READABLE_FIELDS: Record<(typeof READ_SOURCES)[number], readonly string[]> = {
  workspace: ["id", "name", "description", "icon", "status", "settings", "createdAt", "updatedAt", "version"],
  core: [
    "workspaceId", "version", "missing",
    "llm", "llm.endpointId", "llm.name", "llm.provider", "llm.model", "llm.baseUrl", "llm.keyPresent", "llm.status", "llm.checkedAt",
    "agents", "agents[].sourceId", "agents[].name", "agents[].kind", "agents[].registryId", "agents[].availability",
    "runtime", "runtime.environmentId", "runtime.name", "runtime.kind", "runtime.status",
    "workers", "workers.defaultWorkerId", "workers.count", "workers.items", "workers.items[].id", "workers.items[].name",
    "workers.items[].isDefault", "workers.items[].status", "workers.items[].queued",
  ],
  project: ["id", "workspaceId", "name", "goal", "status", "modules", "modules[].id", "modules[].version", "createdAt", "updatedAt", "version"],
  task: [
    "id", "projectId", "number", "title", "description", "status", "assignee", "assignee.kind", "assignee.id", "parentId", "labels", "rank",
    "blockedBy", "subtasks", "subtasks.done", "subtasks.total",
    "acceptanceCriteria", "acceptanceCriteria[].id", "acceptanceCriteria[].text", "acceptanceCriteria[].met",
    "acceptanceCriteria[].level", "acceptanceCriteria[].evidence", "createdAt", "updatedAt", "version",
  ],
  decision: ["id", "projectId", "runId", "taskId", "kind", "question", "options", "status", "resolution", "expiresAt", "createdAt", "updatedAt", "version"],
  run: ["id", "projectId", "taskId", "workerId", "title", "status", "origin", "agentSourceId", "environmentId", "usage", "startedAt", "endedAt", "createdAt", "updatedAt", "version"],
  worker: [
    "id", "workspaceId", "projectId", "name", "responsibility", "isDefault", "status", "concurrency",
    "binding", "binding.agentSourceId", "binding.environmentId", "binding.harnessId", "binding.harnessVersion", "createdAt", "updatedAt", "version",
  ],
  dispatch: [
    "id", "workspaceId", "projectId", "workerId", "taskId", "input", "notBefore", "origin", "origin.kind", "origin.moduleId", "origin.recordId",
    "status", "runId", "queuedAt", "startedAt", "endedAt", "error", "error.code", "error.message", "createdAt", "updatedAt", "version",
  ],
  member: ["userId", "role", "displayName"],
};

export const Capability = z.enum([
  "task:write", "decision:answer", "run:control",
  "task:read", "decision:read", "run:read", // legacy: whole non-sensitive entity, kept one version
  "memory:read", "memory:write", "message:read", "message:write",
  "action:invoke", "subscribe:project",
  "context:read", "storage:module",
  "worker:manage", "dispatch:create", "dispatch:cancel",
  "llm:invoke",
]);
export type Capability = z.infer<typeof Capability>;

export const CoreKind = z.enum(["llm", "agents", "runtime", "workers"]);
export type CoreKind = z.infer<typeof CoreKind>;

const JsonSchema = z.record(z.string(), z.unknown());
const ModuleIdRe = /^[a-z0-9]+(\.[a-z0-9-]+)+$/;
export const ModuleId = z.string().regex(ModuleIdRe, "reverse-domain id, e.g. acme.timeline").max(120);

/* ---------- module UI layer (D-0031, spec/11): declarative views, iframe apps, modals ---------- */

const UiId = z.string().regex(/^[a-z0-9_-]+$/).max(40);
const ActionName = z.string().regex(/^[a-z0-9_]+$/).max(60);
/** A field of the record's `data` (dot path), or `id`, `state`, `createdAt`, `updatedAt`. */
export const ViewField = z.string().regex(/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/).max(80);
/**
 * Where a view reads: `collection:<name>` for one of the module's own collections, or a source the
 * module declares in `reads` (`task`, `project`, …; `collection:<module>:<name>` for another module's).
 */
export const ViewSource = z.string().regex(/^(collection:[a-z0-9.:_-]+|[a-z]+)$/).max(160);
/** A button: run an action of this module, or open one of its modals. */
export const ViewButton = z
  .object({ label: z.string().min(1).max(24), action: ActionName.optional(), openModal: UiId.optional() })
  .refine((b) => !!b.action !== !!b.openModal, { message: "a button has exactly one of action or openModal" });
export type ViewButton = z.infer<typeof ViewButton>;
const OnSelect = z.object({ openModal: UiId });

export const ListView = z.object({
  kind: z.literal("list"),
  source: ViewSource,
  title: ViewField,
  subtitle: ViewField.optional(),
  meta: ViewField.optional(),
  /** Only records in these states (collections with states). */
  states: z.array(z.string()).optional(),
  onSelect: OnSelect.optional(),
  toolbar: z.array(ViewButton).max(4).optional(),
  empty: z.string().max(120).optional(),
});
export const BoardView = z.object({
  kind: z.literal("board"),
  /** A collection with `states`; columns are its states unless `columns` picks some. */
  source: ViewSource,
  title: ViewField,
  subtitle: ViewField.optional(),
  columns: z.array(z.string()).optional(),
  /** Dragging a card to a column calls this action with `{ recordId, to }`. */
  onMove: z.object({ action: ActionName }).optional(),
  onSelect: OnSelect.optional(),
  toolbar: z.array(ViewButton).max(4).optional(),
});
export const FormField = z.object({ name: z.string().regex(/^[A-Za-z0-9_]+$/).max(60), label: z.string().max(40).optional(), multiline: z.boolean().optional() });
export const FormView = z.object({
  kind: z.literal("form"),
  /** Submitting calls this action; fields come from its input schema (or `fields`). */
  action: ActionName,
  fields: z.array(FormField).max(20).optional(),
  submitLabel: z.string().max(24).optional(),
});
export const DetailView = z.object({
  kind: z.literal("detail"),
  /** The record is `params.recordId` of the modal that shows this view. */
  source: ViewSource,
  fields: z.array(z.object({ field: ViewField, label: z.string().max(40).optional() })).min(1).max(30),
  /** Buttons; an action gets `{ recordId }` merged into its input. */
  actions: z.array(ViewButton).max(6).optional(),
});
export const ViewSpec = z.discriminatedUnion("kind", [ListView, BoardView, FormView, DetailView]);
export type ViewSpec = z.infer<typeof ViewSpec>;
/** An HTML page from the package, run in a sandboxed iframe and talking to PactUI only through the Host Bridge. */
export const AppSpec = z.object({ kind: z.literal("app"), entry: z.string().regex(/^[A-Za-z0-9_./-]+\.html$/).max(200) });
export type AppSpec = z.infer<typeof AppSpec>;
/** Pre-UI-layer form: a view name only PactUI knows (built-in modules; `"board"` draws the default board). */
export const NamedView = z.object({ view: z.string() });
export const StageSpec = z.union([ViewSpec, AppSpec, NamedView]);
export type StageSpec = z.infer<typeof StageSpec>;
export const ModalDecl = z.object({
  id: UiId,
  title: z.string().min(1).max(40),
  size: z.enum(["sm", "md", "lg", "full"]).default("md"),
  body: z.union([ViewSpec, AppSpec]),
});
export type ModalDecl = z.infer<typeof ModalDecl>;

export const InterfaceContribution = z.object({
  id: z.string().regex(/^[a-z0-9_-]+$/).max(40),
  label: z.string().min(1).max(12),
  icon: z.string().max(4000).default(""),
  stage: StageSpec,
  /** Declarative only (U2): the sidebar doubles as a drawer on narrow screens. */
  sidebar: z.union([ViewSpec, NamedView]).optional(),
  needsProject: z.boolean(),
  badge: z.enum(["none", "count", "dot"]).default("none"),
  mobile: z.object({ priority: z.enum(["high", "normal", "low"]) }).optional(),
});
export type InterfaceContribution = z.infer<typeof InterfaceContribution>;

export const CollectionDecl = z.object({
  name: z.string().regex(/^[a-z0-9_]+$/).max(60),
  scope: z.enum(["workspace", "project"]),
  contract: z.string().optional(),
  schema: JsonSchema,
  states: z.array(z.string()).optional(),
  /** Field that must be unique within a scope (e.g. sop task_state.taskId). */
  uniqueBy: z.string().optional(),
});
export type CollectionDecl = z.infer<typeof CollectionDecl>;

export const ActionDecl = z.object({
  name: z.string().regex(/^[a-z0-9_]+$/).max(60),
  description: z.string().max(500).optional(),
  inputSchema: JsonSchema,
  outputSchema: JsonSchema.optional(),
  exposeTo: z.array(z.enum(["ui", "agent", "api"])).min(1),
  effect: z.enum(["read", "write_internal", "external"]),
  roles: z.array(WorkspaceRole).optional(),
  /** Core abilities the action needs; missing ones → 422 core_missing. */
  requiresCore: z.array(CoreKind).optional(),
});
export type ActionDecl = z.infer<typeof ActionDecl>;

export const ModuleManifest = z.object({
  specVersion: z.literal(2),
  id: ModuleId,
  version: z.number().int().positive(),
  displayVersion: z.string().optional(),
  name: z.string().min(1).max(40),
  description: z.string().max(500).optional(),
  author: z.object({ kind: z.enum(["user", "agent"]), name: z.string(), runId: idSchema("run").optional() }),
  requiresCore: z.array(CoreKind).default([]),
  interfaces: z.array(InterfaceContribution).default([]),
  /** Centered modals the module's views and app can open (replaces the inspector; only its own). */
  modals: z.array(ModalDecl).default([]),
  panels: z.array(z.record(z.string(), z.unknown())).default([]),
  collections: z.array(CollectionDecl).default([]),
  actions: z.array(ActionDecl).default([]),
  harness: z
    .array(z.object({ layer: z.enum(["context", "command", "loop"]), entry: z.string(), provides: z.array(z.string()).optional() }))
    .default([]),
  requires: z
    .object({
      contracts: z.array(z.string()).optional(),
      modules: z.array(z.object({ id: ModuleId, minVersion: z.number().int().positive() })).optional(),
    })
    .default({}),
  reads: z.array(FieldRead).default([]),
  capabilities: z.array(Capability).default([]),
  configSchema: JsonSchema.optional(),
  entry: z.string().optional(),
  migrations: z.array(z.object({ from: z.number().int(), to: z.number().int(), entry: z.string() })).default([]),
});
export type ModuleManifest = z.infer<typeof ModuleManifest>;
export type ModuleManifestInput = z.input<typeof ModuleManifest>;

/** One problem found by `checkManifest`. */
export type ManifestIssue = { code: "field_not_readable" | "validation_failed"; path: string; message: string };

function fieldAllowed(source: string, field: string): "ok" | "sensitive" | "unknown" {
  const key = `${source}:${field}`;
  if (UNREADABLE_FIELDS.some((u) => key === u || key.startsWith(`${u}.`) || key.startsWith(`${u}[`))) return "sensitive";
  if (source.startsWith("collection:")) return "ok";
  const allowed = READABLE_FIELDS[source as keyof typeof READABLE_FIELDS];
  if (!allowed) return "unknown";
  return allowed.includes(field) ? "ok" : "unknown";
}

/**
 * Validate a manifest beyond its schema (§6.3 `module check`): declared reads must be readable and
 * not sensitive, actions/interfaces/collections must have unique names, and states must be distinct.
 */
export function checkManifest(input: unknown): { manifest: ModuleManifest | null; issues: ManifestIssue[] } {
  const parsed = ModuleManifest.safeParse(input);
  if (!parsed.success) {
    return {
      manifest: null,
      issues: parsed.error.issues.map((i) => ({ code: "validation_failed" as const, path: i.path.join("."), message: i.message })),
    };
  }
  const m = parsed.data;
  const issues: ManifestIssue[] = [];
  m.reads.forEach((r, i) =>
    r.fields.forEach((f, j) => {
      const verdict = fieldAllowed(r.source, f);
      if (verdict !== "ok") {
        issues.push({
          code: "field_not_readable",
          path: `reads.${i}.fields.${j}`,
          message: verdict === "sensitive" ? `${r.source}.${f} is sensitive and cannot be read` : `${r.source}.${f} is not a readable field`,
        });
      }
    }),
  );
  const dup = (names: string[], path: string) => {
    const seen = new Set<string>();
    names.forEach((n, i) => {
      if (seen.has(n)) issues.push({ code: "validation_failed", path: `${path}.${i}`, message: `duplicate name ${n}` });
      seen.add(n);
    });
  };
  dup(m.interfaces.map((x) => x.id), "interfaces");
  dup(m.collections.map((x) => x.name), "collections");
  dup(m.actions.map((x) => x.name), "actions");
  dup(m.modals.map((x) => x.id), "modals");
  issues.push(...uiIssues(m));
  return { manifest: m, issues };
}

const RECORD_META_FIELDS = ["id", "state", "createdAt", "updatedAt"];

/** The UI layer's bindings (D-0031): sources, fields, actions and modals must exist and be allowed. */
function uiIssues(m: ModuleManifest): ManifestIssue[] {
  const out: ManifestIssue[] = [];
  const bad = (path: string, message: string) => out.push({ code: "validation_failed", path, message });
  const modalIds = new Set(m.modals.map((x) => x.id));
  const uiAction = (name: string, path: string) => {
    const a = m.actions.find((x) => x.name === name);
    if (!a) bad(path, `unknown action ${name}`);
    else if (!a.exposeTo.includes("ui")) bad(path, `action ${name} is not exposed to ui`);
    return a;
  };
  const source = (src: string, path: string, needCollection: boolean): CollectionDecl | undefined => {
    if (src.startsWith("collection:") && !src.slice(11).includes(":")) {
      const c = m.collections.find((x) => x.name === src.slice(11));
      if (!c) bad(path, `unknown collection ${src.slice(11)}`);
      return c;
    }
    if (!m.reads.some((r) => r.source === src)) bad(path, `${src} is not declared in reads`);
    if (needCollection && !src.startsWith("collection:")) bad(path, "this view needs a collection");
    return undefined;
  };
  const field = (c: CollectionDecl | undefined, f: string | undefined, path: string) => {
    if (!c || !f || RECORD_META_FIELDS.includes(f)) return;
    const props = (c.schema as { properties?: Record<string, unknown> }).properties;
    if (props && !(f.split(".")[0]! in props)) bad(path, `${f} is not a field of ${c.name}`);
  };
  const modal = (id: string | undefined, path: string) => {
    if (id && !modalIds.has(id)) bad(path, `unknown modal ${id}`);
  };
  const button = (b: ViewButton, path: string) => {
    if (b.action) uiAction(b.action, `${path}.action`);
    modal(b.openModal, `${path}.openModal`);
  };
  const states = (c: CollectionDecl | undefined, list: string[] | undefined, path: string) => {
    if (!c || !list) return;
    list.forEach((st, i) => {
      if (!c.states?.includes(st)) bad(`${path}.${i}`, `${st} is not a state of ${c.name}`);
    });
  };
  const view = (v: ViewSpec, path: string, where: "stage" | "sidebar" | "modal") => {
    switch (v.kind) {
      case "list": {
        const c = source(v.source, `${path}.source`, false);
        field(c, v.title, `${path}.title`);
        field(c, v.subtitle, `${path}.subtitle`);
        field(c, v.meta, `${path}.meta`);
        states(c, v.states, `${path}.states`);
        modal(v.onSelect?.openModal, `${path}.onSelect.openModal`);
        v.toolbar?.forEach((b, i) => button(b, `${path}.toolbar.${i}`));
        break;
      }
      case "board": {
        const c = source(v.source, `${path}.source`, true);
        if (c && !c.states?.length) bad(`${path}.source`, `board needs a collection with states; ${c.name} has none`);
        field(c, v.title, `${path}.title`);
        field(c, v.subtitle, `${path}.subtitle`);
        states(c, v.columns, `${path}.columns`);
        if (v.onMove) uiAction(v.onMove.action, `${path}.onMove.action`);
        modal(v.onSelect?.openModal, `${path}.onSelect.openModal`);
        v.toolbar?.forEach((b, i) => button(b, `${path}.toolbar.${i}`));
        break;
      }
      case "form": {
        const a = uiAction(v.action, `${path}.action`);
        const props = (a?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties;
        v.fields?.forEach((f, i) => {
          if (props && !(f.name in props)) bad(`${path}.fields.${i}.name`, `${f.name} is not an input of ${v.action}`);
        });
        break;
      }
      case "detail": {
        if (where !== "modal") bad(path, "a detail view shows one record and can only be the body of a modal");
        const c = source(v.source, `${path}.source`, false);
        v.fields.forEach((f, i) => field(c, f.field, `${path}.fields.${i}.field`));
        v.actions?.forEach((b, i) => button(b, `${path}.actions.${i}`));
        break;
      }
    }
  };
  m.interfaces.forEach((itf, i) => {
    if ("kind" in itf.stage && itf.stage.kind !== "app") view(itf.stage, `interfaces.${i}.stage`, "stage");
    if (itf.sidebar && "kind" in itf.sidebar) view(itf.sidebar, `interfaces.${i}.sidebar`, "sidebar");
  });
  m.modals.forEach((md, i) => {
    if (md.body.kind !== "app") view(md.body, `modals.${i}.body`, "modal");
  });
  return out;
}

/** Package files an app view needs: every `kind: "app"` entry. */
export function appEntries(m: ModuleManifest): string[] {
  const out: string[] = [];
  for (const i of m.interfaces) if ("kind" in i.stage && i.stage.kind === "app") out.push(i.stage.entry);
  for (const md of m.modals) if (md.body.kind === "app") out.push(md.body.entry);
  return [...new Set(out)];
}

/* ---------- Module catalogue, installation, attachment (§7.6) ---------- */

export const Module = z.object({
  id: ModuleId,
  version: z.number().int().positive(),
  origin: z.enum(["builtin", "uploaded"]),
  manifest: ModuleManifest,
  packageRef: z.string().nullable(),
  sha256: z.string().nullable(),
  publishedBy: Actor,
  createdAt: IsoDateTime,
});
export type Module = z.infer<typeof Module>;

export const ModuleInstallation = z.object({
  id: idSchema("moduleInstallation"),
  workspaceId: idSchema("workspace"),
  moduleId: ModuleId,
  /** Installed module version (`version` is the entity version, as everywhere). */
  moduleVersion: z.number().int().positive(),
  status: z.enum(["enabled", "disabled"]),
  grantedCapabilities: z.array(Capability),
  grantedReads: z.array(FieldRead),
  config: z.record(z.string(), z.unknown()).default({}),
  installedBy: Actor,
  ...Meta,
});
export type ModuleInstallation = z.infer<typeof ModuleInstallation>;

export const ModuleAttachment = z.object({
  id: idSchema("moduleAttachment"),
  installationId: idSchema("moduleInstallation"),
  workspaceId: idSchema("workspace"),
  projectId: idSchema("project"),
  moduleId: ModuleId,
  moduleVersion: z.number().int().positive(),
  status: z.enum(["attached", "detached"]),
  config: z.record(z.string(), z.unknown()).default({}),
  ...Meta,
});
export type ModuleAttachment = z.infer<typeof ModuleAttachment>;

/* ---------- rail (§7.7) ---------- */

export const WorkspaceInterface = z.object({
  id: idSchema("workspaceInterface"),
  workspaceId: idSchema("workspace"),
  moduleId: ModuleId,
  interfaceId: z.string(),
  rank: z.string(),
  label: z.string().max(12).nullable(),
  ...Meta,
});
export type WorkspaceInterface = z.infer<typeof WorkspaceInterface>;

/* ---------- collections & records (§7.8, minimal) ---------- */

export const Collection = z.object({
  /** `<moduleId>:<name>` */
  id: z.string(),
  moduleId: ModuleId,
  workspaceId: idSchema("workspace"),
  name: z.string(),
  scope: z.enum(["workspace", "project"]),
  contract: z.string().nullable(),
  schema: JsonSchema,
  states: z.array(z.string()).nullable(),
  uniqueBy: z.string().nullable(),
  ...Meta,
});
export type Collection = z.infer<typeof Collection>;

export const PactRecord = z.object({
  id: idSchema("record"),
  collectionId: z.string(),
  workspaceId: idSchema("workspace"),
  /** Workspace or project the record lives in. */
  scopeId: z.string(),
  state: z.string().nullable(),
  data: z.record(z.string(), z.unknown()),
  archived: z.boolean(),
  /** Event seq of the record's last change in its scope (for `sinceSeq` reads). */
  seq: z.number().int().nonnegative(),
  ...Meta,
});
export type PactRecord = z.infer<typeof PactRecord>;

/* ---------- Worker (§7.6a) & Dispatch (§7.6b) ---------- */

export const WorkerBinding = z.object({
  agentSourceId: idSchema("agentSource").nullable(),
  environmentId: idSchema("environment").nullable().default(null),
  harnessId: z.string().nullable().default(null),
  harnessVersion: z.number().int().positive().nullable().default(null),
  config: z.record(z.string(), z.unknown()).default({}),
});
export type WorkerBinding = z.infer<typeof WorkerBinding>;

export const WorkerStatus = z.enum(["idle", "running", "paused", "retired"]);
export type WorkerStatus = z.infer<typeof WorkerStatus>;

export const Worker = z.object({
  id: idSchema("worker"),
  workspaceId: idSchema("workspace"),
  projectId: idSchema("project").nullable(),
  name: z.string().min(1).max(40),
  responsibility: z.string().max(4000).default(""),
  binding: WorkerBinding,
  isDefault: z.boolean(),
  status: WorkerStatus,
  concurrency: z.literal(1),
  ...Meta,
});
export type Worker = z.infer<typeof Worker>;

export const DispatchStatus = z.enum(["queued", "running", "finished", "failed", "cancelled"]);
export type DispatchStatus = z.infer<typeof DispatchStatus>;
export const DISPATCH_TERMINAL: readonly DispatchStatus[] = ["finished", "failed", "cancelled"];

export const DispatchOrigin = z.object({
  kind: z.enum(["user", "module", "agent"]),
  userId: z.string().optional(),
  moduleId: z.string().optional(),
  recordId: z.string().optional(),
  runId: z.string().optional(),
});
export type DispatchOrigin = z.infer<typeof DispatchOrigin>;

export const Dispatch = z.object({
  id: idSchema("dispatch"),
  workspaceId: idSchema("workspace"),
  projectId: idSchema("project"),
  workerId: idSchema("worker"),
  taskId: idSchema("task").nullable(),
  input: z.array(ContentBlock),
  notBefore: IsoDateTime.nullable(),
  origin: DispatchOrigin,
  status: DispatchStatus,
  runId: idSchema("run").nullable(),
  queuedAt: IsoDateTime,
  startedAt: IsoDateTime.nullable(),
  endedAt: IsoDateTime.nullable(),
  error: z.object({ code: z.string(), message: z.string() }).nullable(),
  /** Place in the worker's queue (1 = next); null once started. Computed on read. */
  position: z.number().int().positive().nullable().optional(),
  ...Meta,
});
export type Dispatch = z.infer<typeof Dispatch>;

/* ---------- core capability view (§8.3) ---------- */

export const CoreView = z.object({
  workspaceId: idSchema("workspace"),
  version: z.number().int().nonnegative(),
  llm: z
    .object({
      endpointId: idSchema("llmEndpoint"),
      name: z.string(),
      provider: LlmProvider,
      model: z.string(),
      baseUrl: z.string().nullable(),
      keyRef: z.string().nullable(),
      keyPresent: z.boolean(),
      status: LlmCheck.shape.status,
      checkedAt: IsoDateTime.nullable(),
    })
    .nullable(),
  agents: z.array(
    z.object({
      sourceId: idSchema("agentSource"),
      name: z.string(),
      kind: z.enum(["acp", "ollama"]),
      registryId: z.string().nullable(),
      availability: z.enum(["available", "unavailable", "unknown"]),
    }),
  ),
  runtime: z
    .object({
      environmentId: idSchema("environment"),
      name: z.string(),
      kind: z.enum(["local", "ssh", "runner"]),
      status: z.enum(["available", "unavailable", "checking"]),
    })
    .nullable(),
  workers: z.object({
    defaultWorkerId: idSchema("worker").nullable(),
    count: z.number().int().nonnegative(),
    items: z.array(z.object({ id: idSchema("worker"), name: z.string(), isDefault: z.boolean(), status: WorkerStatus, queued: z.number().int().nonnegative() })),
  }),
  missing: z.array(CoreKind),
});
export type CoreView = z.infer<typeof CoreView>;

/* ---------- workspace export (§7.5) ---------- */

export const WORKSPACE_EXPORT_FORMAT = "pactui.workspace-export@1";
export const WorkspaceExportManifest = z.object({
  format: z.literal(WORKSPACE_EXPORT_FORMAT),
  workspaceId: idSchema("workspace"),
  exportedAt: IsoDateTime,
  lastSeq: z.number().int().nonnegative(),
  eventCount: z.number().int().nonnegative(),
  blobCount: z.number().int().nonnegative(),
  /** SHA-256 of events.jsonl. */
  sha256: z.string(),
});
export type WorkspaceExportManifest = z.infer<typeof WorkspaceExportManifest>;
