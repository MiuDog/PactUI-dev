/**
 * Modules in a workspace (spec/09 §6.4 to §6.6, §7.6 to §7.8, §8.1): the org catalogue, installation,
 * attachment to projects, the rail, shared collections and records, action invocation, and the
 * declared-field data endpoint (§6.5a).
 */
import {
  AddInterfaceRequest,
  AttachModuleRequest,
  InstallModuleRequest,
  UpdateInterfaceRequest,
  UpdateInstallationRequest,
  newId,
  rankBetween,
  type ActionDecl,
  type Capability,
  type Collection,
  type CoreKind,
  type EventPayload,
  type EventType,
  type FieldRead,
  type InvokeActionResponse,
  type Module,
  type ModuleFile,
  type ModuleAttachment,
  type ModuleInstallation,
  type ModuleManifest,
  type PactEvent,
  type PactRecord,
  type Project,
  type Scope,
  type User,
  type Workspace,
  type WorkspaceInterface,
  type WorkspaceRole,
} from "@pactui/protocol";
import type { z } from "zod";
import { AppError, conflict, forbidden, notFound } from "../errors.js";
import type { PageRequest, PageResult, ProjectionStore } from "../storage/types.js";
import { actorOf, isRunPrincipal, requireProject, requireProjectFor, requireWorkspace, roleAllows, type Caller } from "../core/access.js";
import type { AgentServices } from "../core/agent-services.js";
import { buildCoreView, completeLlm, coreLlmEndpoint } from "../core/core-services.js";
import type { CommandContext, Core } from "../core/core.js";
import { registerCollections } from "../core/provision.js";
import { validateJson } from "./jsonschema.js";
import { MANIFEST_FILE, readPackage, serverEntry, sha256, unzip } from "@pactui/runner/module-kit";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { DispatchServices } from "../core/dispatch-services.js";
import { detachedHarnessApi, harnessApi, type HarnessScope } from "./harness-api.js";
import { LLM_ACTION_TIMEOUT_MS, ModuleSandbox, SandboxError } from "./sandbox.js";
import { ErrorCode } from "@pactui/protocol";
import path from "node:path";

/** Server-side handler of a module action (built-in modules only in this version, §7.8). */
export type ActionHandler = (h: ActionContext, input: Record<string, unknown>) => Promise<unknown>;

export interface ActionContext {
  ctx: CommandContext;
  workspace: Workspace;
  project: Project | null;
  scope: Scope;
  module: ModuleManifest;
  /** Emits an event and records its id for the invoke response. */
  emit<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>): Promise<PactEvent<T>>;
  collection(name: string): Promise<Collection>;
}

const SOP_COLLECTION = "pactui.sop:task_state";

async function sopRecord(h: ActionContext, taskId: string): Promise<PactRecord | null> {
  if (!h.project) throw new AppError("validation_failed", "this action needs a project scope", { reason: "project_required" });
  return h.ctx.tx.projections.findRecordBy(h.workspace.id, SOP_COLLECTION, h.project.id, "taskId", taskId);
}

async function sopTask(h: ActionContext, taskId: string) {
  const task = await h.ctx.tx.projections.getTask(taskId);
  if (!task || task.projectId !== h.project?.id) throw new AppError("validation_failed", "task not found in this project", { field: "taskId" });
  return task;
}

/** pactui.sop actions (§7.8): classify, advance (one step at a time), reset. One record per task. */
const BUILTIN_HANDLERS: Record<string, ActionHandler> = {
  "pactui.sop.classify": async (h, input) => {
    const taskId = String(input.taskId);
    await sopTask(h, taskId);
    const existing = await sopRecord(h, taskId);
    const scope = h.scope;
    if (!existing) {
      const data = { taskId, type: input.type, step: 1, exampleRef: (input.exampleRef as number | null | undefined) ?? null };
      await assertRecord(h, data);
      const recordId = newId("record");
      await h.emit(scope, "record.created", { recordId, collectionId: SOP_COLLECTION, state: null, data });
      return { recordId, ...data };
    }
    const change: Record<string, unknown> = { type: input.type };
    if (input.exampleRef !== undefined) change.exampleRef = input.exampleRef;
    await assertRecord(h, { ...existing.data, ...change });
    await h.emit(scope, "record.updated", { recordId: existing.id, collectionId: SOP_COLLECTION, data: change });
    return { recordId: existing.id, ...existing.data, ...change };
  },
  "pactui.sop.advance": async (h, input) => {
    const taskId = String(input.taskId);
    await sopTask(h, taskId);
    const rec = await sopRecord(h, taskId);
    if (!rec) throw new AppError("validation_failed", "classify the task first", { reason: "not_classified" });
    const step = Number(rec.data.step);
    const to = input.to !== undefined ? Number(input.to) : step + (input.direction === "back" ? -1 : 1);
    if (Math.abs(to - step) !== 1 || to < 1 || to > 8) {
      throw new AppError("validation_failed", "a step can only move forward or back by one", { from: step, to });
    }
    await h.emit(h.scope, "record.updated", { recordId: rec.id, collectionId: SOP_COLLECTION, data: { step: to } });
    return { recordId: rec.id, ...rec.data, step: to };
  },
  "pactui.sop.reset": async (h, input) => {
    const taskId = String(input.taskId);
    const rec = await sopRecord(h, taskId);
    if (!rec) return { recordId: null };
    await h.emit(h.scope, "record.archived", { recordId: rec.id, collectionId: SOP_COLLECTION });
    return { recordId: rec.id, archived: true };
  },
};

async function assertRecord(h: ActionContext, data: Record<string, unknown>) {
  const c = await h.collection("task_state");
  const issues = validateJson(c.schema, data);
  if (issues.length) throw new AppError("validation_failed", "record does not match the collection schema", { issues });
}

/* ---------------- declared-field trimming (§6.5a) ---------------- */

/** Keeps only the declared paths (`a`, `a.b`, `a[].b`). A declared parent keeps its whole value. */
export function pickFields(value: unknown, fields: readonly string[]): unknown {
  if (Array.isArray(value)) return value.map((v) => pickFields(v, fields));
  if (!value || typeof value !== "object") return value;
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const groups = new Map<string, string[]>();
  for (const f of fields) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)(\[\])?(?:\.(.*))?$/.exec(f);
    if (!m) continue;
    const [, head, , rest] = m;
    const list = groups.get(head!) ?? [];
    list.push(rest ?? "");
    groups.set(head!, list);
  }
  for (const [head, rests] of groups) {
    if (!(head in obj)) continue;
    if (rests.includes("")) out[head] = obj[head];
    else out[head] = pickFields(obj[head], rests);
  }
  return out;
}

/* ---------------- service ---------------- */

export class ModuleServices {
  /** Called after attach/detach so MCP sessions of that project can send `tools/list_changed`. */
  onToolsChanged: (projectId: string) => void = () => {};
  private unlisten: (() => void) | null = null;
  /** Set by the app once the dispatch service exists (module code may queue dispatches). */
  dispatches: DispatchServices | null = null;
  /** Packages by sha256, so in-memory servers (tests) can run uploaded code too. */
  private packages = new Map<string, Buffer>();
  readonly sandbox = new ModuleSandbox((id, v) => this.loadCode(id, v));
  private hookChain: Promise<void> = Promise.resolve();

  constructor(
    readonly core: Core,
    readonly agents: AgentServices,
    /** Where uploaded packages are kept (`<dataDir>/modules`); null keeps none (in-memory tests). */
    readonly packageDir: string | null = null,
  ) {
    // An agent's publish waits for a human to approve its decision (§6.3).
    this.unlisten = core.bus.subscribeAll((e) => {
      if (e.type === "decision.resolved") void this.publishApproved(e.payload.decisionId);
      // Uploaded modules react to events through their `on` hooks (spec/05 §3), one at a time.
      if (e.actor.kind !== "harness") this.hookChain = this.hookChain.then(() => this.deliver(e)).catch(() => {});
    });
  }

  close() {
    this.unlisten?.();
    this.sandbox.close();
  }

  /** Package bytes of an uploaded module (export, sandbox). */
  packageBytes(sha: string): Buffer | null {
    const mem = this.packages.get(sha);
    if (mem) return mem;
    if (!this.packageDir) return null;
    const file = path.join(this.packageDir, `${sha}.zip`);
    return existsSync(file) ? readFileSync(file) : null;
  }

  /** Keeps package bytes (publish, workspace import). */
  storePackage(bytes: Buffer): string | null {
    return this.savePackage(bytes, sha256(bytes));
  }

  private async loadCode(moduleId: string, version: number): Promise<{ code: string; filename: string } | null> {
    const mod = await this.store.getModule(moduleId, version);
    if (!mod || mod.origin !== "uploaded" || !mod.sha256) return null;
    const entry = serverEntry(mod.manifest);
    const bytes = entry ? this.packageBytes(mod.sha256) : null;
    if (!entry || !bytes) return null;
    const file = unzip(bytes).get(entry);
    return file ? { code: file.toString("utf8"), filename: `${moduleId}@${version}/${entry}` } : null;
  }

  /** Runs `on[event.type]` of every uploaded module attached to the event's project that subscribes. */
  private async deliver(e: PactEvent) {
    let projectId: string | null = e.scope.kind === "project" ? e.scope.id : null;
    if (!projectId && e.type.startsWith("dispatch.")) {
      const d = await this.store.getDispatch((e.payload as { dispatchId: string }).dispatchId);
      projectId = d?.projectId ?? null;
    }
    if (!projectId) return;
    const project = await this.store.getProject(projectId);
    if (!project) return;
    for (const a of await this.store.listAttachments(projectId)) {
      if (a.status !== "attached") continue;
      const inst = await this.store.getInstallation(project.workspaceId, a.moduleId);
      if (!inst || inst.status !== "enabled" || !inst.grantedCapabilities.includes("subscribe:project")) continue;
      const mod = await this.store.getModule(a.moduleId, inst.moduleVersion);
      if (!mod || mod.origin !== "uploaded" || !serverEntry(mod.manifest)) continue;
      try {
        const hooks = await this.sandbox.describe(a.moduleId, inst.moduleVersion);
        if (!hooks?.on.includes(e.type)) continue;
        let kick = false;
        await this.core.execute({ kind: "harness", id: a.moduleId }, async (ctx) => {
          const workspace = (await ctx.tx.projections.getWorkspace(project.workspaceId))!;
          const fresh = (await ctx.tx.projections.getProject(project.id))!;
          const scope: HarnessScope = { ctx, workspace, project: fresh, installation: inst, caller: null, dispatches: this.dispatches, emit: (s, t, p) => ctx.emit(s, t, p, { causationId: e.id }) };
          await this.sandbox.event(a.moduleId, inst.moduleVersion, e.type, { id: e.id, type: e.type, payload: e.payload, scope: e.scope }, hookInfo(workspace, fresh), harnessApi(scope));
          kick = !!scope.touchedDispatch;
        });
        if (kick) void this.dispatches?.kick();
      } catch {
        // A failing hook does not affect the event that triggered it.
      }
    }
  }

  /* ----- publishing (§6.3, WP8) ----- */

  private savePackage(bytes: Buffer, sha: string): string | null {
    this.packages.set(sha, bytes);
    if (!this.packageDir) return null;
    mkdirSync(this.packageDir, { recursive: true });
    const file = path.join(this.packageDir, `${sha}.zip`);
    if (!existsSync(file)) writeFileSync(file, bytes);
    this.packages.delete(sha);
    return `modules/${sha}.zip`;
  }

  private checked(bytes: Buffer): ModuleManifest {
    const { manifest, issues } = readPackage(bytes);
    if (issues.some((i) => i.code === "field_not_readable")) {
      throw new AppError("field_not_readable", "the manifest declares fields that cannot be read", { issues });
    }
    if (!manifest || issues.length) throw new AppError("validation_failed", "the package does not pass module check", { issues });
    if (manifest.id.startsWith("pactui.")) throw new AppError("validation_failed", "pactui.* ids are reserved for built-in modules", { field: "id" });
    return manifest;
  }

  /** POST /modules: Org owner or admin (Personal: the owner). */
  async publishPackage(user: User, bytes: Buffer): Promise<Module> {
    if (user.orgRole !== "owner" && user.orgRole !== "admin") throw forbidden("only an org owner or admin can publish modules");
    const manifest = this.checked(bytes);
    const sha = sha256(bytes);
    if (await this.store.getModule(manifest.id, manifest.version)) throw conflict("this module version is already published", { moduleId: manifest.id, version: manifest.version });
    const packageRef = this.savePackage(bytes, sha);
    await this.core.execute(actorOf(user), async (ctx) => {
      await ctx.emit({ kind: "org", id: user.orgId }, "module.published", { moduleId: manifest.id, version: manifest.version, origin: "uploaded", manifest, sha256: sha, packageRef });
    });
    return (await this.store.getModule(manifest.id, manifest.version))!;
  }

  /** `pactui_module_publish`: an approval Decision first; the catalogue entry is written on approve. */
  async requestAgentPublish(caller: Caller, projectId: string, bytes: Buffer): Promise<{ decisionId: string; moduleId: string; version: number; sha256: string }> {
    const checked = this.checked(bytes);
    if (await this.store.getModule(checked.id, checked.version)) throw conflict("this module version is already published", { moduleId: checked.id, version: checked.version });
    const sha = sha256(bytes);
    const packageRef = this.savePackage(bytes, sha);
    const actor = actorOf(caller);
    const runId = isRunPrincipal(caller) ? caller.runId : undefined;
    const manifest: ModuleManifest = { ...checked, author: { kind: "agent", name: actor.id, ...(runId ? { runId: runId as never } : {}) } };
    const d = await this.agents.requestDecision(caller, projectId, {
      kind: "approval",
      question: `發布模組「${manifest.name}」（${manifest.id} 第 ${manifest.version} 版）到組織目錄？`,
      context: { modulePublish: { manifest, sha256: sha, packageRef } },
    });
    return { decisionId: d.id, moduleId: manifest.id, version: manifest.version, sha256: sha };
  }

  private async publishApproved(decisionId: string) {
    const d = await this.store.getDecision(decisionId);
    const pub = d?.context.modulePublish as { manifest: ModuleManifest; sha256: string; packageRef: string | null } | undefined;
    if (!d || !pub || d.resolution?.optionId !== "approve") return;
    if (await this.store.getModule(pub.manifest.id, pub.manifest.version)) return;
    const org = await this.store.getDefaultOrg();
    if (!org) return;
    await this.core
      .execute(d.resolution.by, async (ctx) => {
        await ctx.emit(
          { kind: "org", id: org.id },
          "module.published",
          { moduleId: pub.manifest.id, version: pub.manifest.version, origin: "uploaded", manifest: pub.manifest, sha256: pub.sha256, packageRef: pub.packageRef },
          { causationId: null },
        );
      })
      .catch(() => {});
  }

  private get store(): ProjectionStore {
    return this.core.storage.projections;
  }

  /* ----- catalogue ----- */

  async catalogue(user: User, origin?: Module["origin"][]): Promise<{ items: Module[]; nextCursor: null }> {
    void user;
    const all = await this.store.listModules(origin);
    const latest = new Map<string, Module>();
    for (const m of all) if ((latest.get(m.id)?.version ?? 0) < m.version) latest.set(m.id, m);
    return { items: [...latest.values()].sort((a, b) => a.id.localeCompare(b.id)), nextCursor: null };
  }

  async moduleVersion(user: User, moduleId: string, version: number): Promise<Module> {
    void user;
    const m = await this.store.getModule(moduleId, version);
    if (!m) throw notFound("module");
    return m;
  }

  /** A file of a module package (UI layer apps, D-0031). Same visibility as the catalogue entry. */
  async moduleFile(user: User, moduleId: string, version: number, filePath: string): Promise<ModuleFile> {
    const m = await this.moduleVersion(user, moduleId, version);
    const bytes = m.sha256 ? this.packageBytes(m.sha256) : null;
    const file = bytes ? unzip(bytes).get(filePath) : undefined;
    if (!file || filePath === MANIFEST_FILE) throw notFound("module file");
    const ext = path.extname(filePath).toLowerCase();
    const contentType = FILE_TYPES[ext] ?? "application/octet-stream";
    const text = contentType.startsWith("text/") || contentType.endsWith("json") || contentType.endsWith("javascript") || contentType.endsWith("svg+xml");
    return { moduleId, version, path: filePath, contentType, encoding: text ? "utf8" : "base64", size: file.length, content: file.toString(text ? "utf8" : "base64") };
  }

  /* ----- installation ----- */

  async installed(user: User, workspaceId: string): Promise<{ items: ModuleInstallation[]; nextCursor: null }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return { items: await this.store.listInstallations(workspaceId), nextCursor: null };
  }

  async install(user: User, workspaceId: string, input: z.input<typeof InstallModuleRequest>): Promise<ModuleInstallation> {
    const req = InstallModuleRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "manage_workspace");
      const mod = await store.getModule(req.moduleId, req.version);
      if (!mod) throw notFound("module");
      if (await store.getInstallation(workspace.id, mod.id)) throw conflict("module is already installed", { moduleId: mod.id });
      await this.checkRequires(store, workspace.id, mod.manifest);
      checkGrants(mod.manifest, req.grantedCapabilities, req.grantedReads);
      checkConfig(mod.manifest, req.config);
      await ctx.emit({ kind: "workspace", id: workspace.id }, "module.installed", {
        installationId: newId("moduleInstallation"),
        moduleId: mod.id,
        version: mod.version,
        grantedCapabilities: req.grantedCapabilities,
        grantedReads: req.grantedReads,
        config: req.config,
      });
      await registerCollections(ctx, workspace.id, mod.manifest);
    });
    return (await this.store.getInstallation(workspaceId, req.moduleId))!;
  }

  /** `requires.modules` installed at a high enough version; `requires.contracts` provided by an installed module. */
  private async checkRequires(store: ProjectionStore, workspaceId: string, m: ModuleManifest) {
    const installed = await store.listInstallations(workspaceId);
    const missing: { module?: string; contract?: string }[] = [];
    for (const r of m.requires.modules ?? []) {
      const i = installed.find((x) => x.moduleId === r.id);
      if (!i || i.moduleVersion < r.minVersion) missing.push({ module: r.id });
    }
    const contractsOf = async (id: string, version: number) => {
      const mod = await store.getModule(id, version);
      return (mod?.manifest.collections ?? []).map((c) => c.contract).filter(Boolean) as string[];
    };
    const provided = new Set<string>();
    for (const i of installed) for (const c of await contractsOf(i.moduleId, i.moduleVersion)) provided.add(c);
    for (const c of m.requires.contracts ?? []) if (!provided.has(c)) missing.push({ contract: c });
    if (missing.length === 0) return;
    const providers: { moduleId: string; version: number; provides: string }[] = [];
    for (const mod of await store.listModules()) {
      for (const miss of missing) {
        if (miss.module === mod.id) providers.push({ moduleId: mod.id, version: mod.version, provides: mod.id });
        if (miss.contract && mod.manifest.collections.some((c) => c.contract === miss.contract)) {
          providers.push({ moduleId: mod.id, version: mod.version, provides: miss.contract });
        }
      }
    }
    throw new AppError("module_dependency_missing", "a required module or contract is not installed", { missing, providers });
  }

  async updateInstallation(user: User, workspaceId: string, moduleId: string, input: z.input<typeof UpdateInstallationRequest>): Promise<ModuleInstallation> {
    const req = UpdateInstallationRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "manage_workspace");
      const inst = await store.getInstallation(workspace.id, moduleId);
      if (!inst) throw notFound("module installation");
      const scope = { kind: "workspace", id: workspace.id } as const;
      const toVersion = req.version ?? inst.moduleVersion;
      const grantsChanged = req.grantedCapabilities !== undefined || req.grantedReads !== undefined;
      if (toVersion !== inst.moduleVersion || grantsChanged) {
        const mod = await store.getModule(moduleId, toVersion);
        if (!mod) throw notFound("module version");
        const caps = req.grantedCapabilities ?? inst.grantedCapabilities.filter((c) => mod.manifest.capabilities.includes(c));
        const reads = req.grantedReads ?? inst.grantedReads;
        // A new version asking for more than was granted needs a fresh approval (§6.4).
        const newCaps = mod.manifest.capabilities.filter((c) => !inst.grantedCapabilities.includes(c));
        if (toVersion !== inst.moduleVersion && newCaps.length && req.grantedCapabilities === undefined) {
          throw new AppError("capability_not_granted", "the new version asks for capabilities that need approval", { capabilities: newCaps });
        }
        checkGrants(mod.manifest, caps, reads);
        await this.checkRequires(store, workspace.id, mod.manifest);
        await ctx.emit(scope, "module.upgraded", { moduleId, from: inst.moduleVersion, to: toVersion, grantedCapabilities: caps, grantedReads: reads });
        if (toVersion !== inst.moduleVersion) await registerCollections(ctx, workspace.id, mod.manifest);
      }
      if (req.config !== undefined) {
        const mod = await store.getModule(moduleId, toVersion);
        checkConfig(mod!.manifest, req.config);
        await ctx.emit(scope, "module.config_changed", { moduleId, config: req.config });
      }
      if (req.status && req.status !== inst.status) {
        await ctx.emit(scope, req.status === "enabled" ? "module.enabled" : "module.disabled", { moduleId });
      }
    });
    return (await this.store.getInstallation(workspaceId, moduleId))!;
  }

  /** Detaches from every project and removes rail items first (§6.4); records stay readable. */
  async uninstall(user: User, workspaceId: string, moduleId: string): Promise<void> {
    const touched: string[] = [];
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "manage_workspace");
      if (!(await store.getInstallation(workspace.id, moduleId))) throw notFound("module installation");
      for (const a of await store.listAttachmentsOfModule(workspace.id, moduleId)) {
        if (a.status !== "attached") continue;
        await ctx.emit({ kind: "project", id: a.projectId }, "module.detached", { moduleId });
        touched.push(a.projectId);
      }
      for (const i of await store.listInterfaces(workspace.id)) {
        if (i.moduleId === moduleId) await ctx.emit({ kind: "workspace", id: workspace.id }, "interface.removed", { interfaceItemId: i.id });
      }
      await ctx.emit({ kind: "workspace", id: workspace.id }, "module.uninstalled", { moduleId });
    });
    for (const p of touched) this.onToolsChanged(p);
  }

  /* ----- attachment ----- */

  async attached(user: User, projectId: string): Promise<{ items: ModuleAttachment[]; nextCursor: null }> {
    await requireProject(this.store, user, projectId, "read");
    return { items: (await this.store.listAttachments(projectId)).filter((a) => a.status === "attached"), nextCursor: null };
  }

  async attach(user: User, projectId: string, input: z.input<typeof AttachModuleRequest>): Promise<ModuleAttachment> {
    const req = AttachModuleRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { project, workspace } = await requireProject(store, user, projectId, "manage_project");
      const inst = await store.getInstallation(workspace.id, req.moduleId);
      if (!inst) throw new AppError("validation_failed", "the module is not installed in this workspace", { reason: "not_installed", moduleId: req.moduleId });
      if (inst.status === "disabled") throw new AppError("module_disabled", "the module is disabled", { moduleId: req.moduleId });
      const prev = await store.getAttachment(project.id, req.moduleId);
      if (prev?.status === "attached") throw conflict("module is already attached", { moduleId: req.moduleId });
      await ctx.emit({ kind: "project", id: project.id }, "module.attached", {
        moduleId: inst.moduleId,
        version: inst.moduleVersion,
        attachmentId: prev?.id ?? newId("moduleAttachment"),
        installationId: inst.id,
        config: req.config,
      });
    });
    this.onToolsChanged(projectId);
    return (await this.store.getAttachment(projectId, req.moduleId))!;
  }

  async updateAttachment(user: User, projectId: string, moduleId: string, config: Record<string, unknown>): Promise<ModuleAttachment> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "manage_project");
      const a = await ctx.tx.projections.getAttachment(project.id, moduleId);
      if (!a || a.status !== "attached") throw notFound("module attachment");
      await ctx.emit({ kind: "project", id: project.id }, "module.attachment_config_changed", { moduleId, config });
    });
    return (await this.store.getAttachment(projectId, moduleId))!;
  }

  async detach(user: User, projectId: string, moduleId: string): Promise<void> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const { project } = await requireProject(ctx.tx.projections, user, projectId, "manage_project");
      const a = await ctx.tx.projections.getAttachment(project.id, moduleId);
      if (!a || a.status !== "attached") throw notFound("module attachment");
      await ctx.emit({ kind: "project", id: project.id }, "module.detached", { moduleId });
    });
    this.onToolsChanged(projectId);
  }

  /* ----- rail (§7.7) ----- */

  async interfaces(user: User, workspaceId: string): Promise<{ items: WorkspaceInterface[]; nextCursor: null }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return { items: await this.sortedRail(this.store, workspaceId), nextCursor: null };
  }

  private async sortedRail(store: ProjectionStore, workspaceId: string) {
    return (await store.listInterfaces(workspaceId)).sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.id.localeCompare(b.id)));
  }

  async addInterface(user: User, workspaceId: string, input: z.input<typeof AddInterfaceRequest>): Promise<WorkspaceInterface> {
    const req = AddInterfaceRequest.parse(input);
    const id = newId("workspaceInterface");
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const { workspace } = await requireWorkspace(store, user, workspaceId, "write_task");
      const inst = await store.getInstallation(workspace.id, req.moduleId);
      if (!inst) throw new AppError("validation_failed", "the module is not installed in this workspace", { reason: "not_installed" });
      const mod = await store.getModule(inst.moduleId, inst.moduleVersion);
      if (!mod?.manifest.interfaces.some((i) => i.id === req.interfaceId)) {
        throw new AppError("validation_failed", "the module has no such interface", { field: "interfaceId" });
      }
      const rail = await this.sortedRail(store, workspace.id);
      if (rail.some((i) => i.moduleId === req.moduleId && i.interfaceId === req.interfaceId)) throw conflict("already on the rail");
      const rank = railRank(rail, { after: req.after });
      await ctx.emit({ kind: "workspace", id: workspace.id }, "interface.added", {
        interfaceItemId: id,
        moduleId: req.moduleId,
        interfaceId: req.interfaceId,
        rank,
        label: null,
      });
    });
    return (await this.store.getInterface(id))!;
  }

  async updateInterface(user: User, itemId: string, input: z.input<typeof UpdateInterfaceRequest>): Promise<WorkspaceInterface> {
    const req = UpdateInterfaceRequest.parse(input);
    await this.core.execute(actorOf(user), async (ctx) => {
      const store = ctx.tx.projections;
      const item = await store.getInterface(itemId);
      if (!item) throw notFound("interface");
      await requireWorkspace(store, user, item.workspaceId, "write_task").catch((err) => {
        throw err instanceof AppError && err.code === "not_found" ? notFound("interface") : err;
      });
      const scope = { kind: "workspace", id: item.workspaceId } as const;
      if (req.label !== undefined && req.label !== item.label) {
        await ctx.emit(scope, "interface.renamed", { interfaceItemId: item.id, label: req.label || null });
      }
      if (req.before !== undefined || req.after !== undefined) {
        const rail = (await this.sortedRail(store, item.workspaceId)).filter((i) => i.id !== item.id);
        const rank = railRank(rail, { before: req.before, after: req.after });
        if (rank !== item.rank) await ctx.emit(scope, "interface.moved", { interfaceItemId: item.id, rank });
      }
    });
    return (await this.store.getInterface(itemId))!;
  }

  async removeInterface(user: User, itemId: string): Promise<void> {
    await this.core.execute(actorOf(user), async (ctx) => {
      const item = await ctx.tx.projections.getInterface(itemId);
      if (!item) throw notFound("interface");
      await requireWorkspace(ctx.tx.projections, user, item.workspaceId, "write_task").catch((err) => {
        throw err instanceof AppError && err.code === "not_found" ? notFound("interface") : err;
      });
      await ctx.emit({ kind: "workspace", id: item.workspaceId }, "interface.removed", { interfaceItemId: item.id });
    });
  }

  /* ----- collections & records (§7.8) ----- */

  async workspaceCollections(user: User, workspaceId: string): Promise<{ items: Collection[]; nextCursor: null }> {
    await requireWorkspace(this.store, user, workspaceId, "read");
    return { items: await this.store.listCollections(workspaceId, "workspace"), nextCursor: null };
  }

  async projectCollections(user: User, projectId: string): Promise<{ items: Collection[]; nextCursor: null }> {
    const { project } = await requireProject(this.store, user, projectId, "read");
    const attached = new Set((await this.store.listAttachments(project.id)).filter((a) => a.status === "attached").map((a) => a.moduleId));
    const all = await this.store.listCollections(project.workspaceId, "project");
    return { items: all.filter((c) => attached.has(c.moduleId)), nextCursor: null };
  }

  async records(
    caller: Caller,
    collectionId: string,
    q: { workspaceId?: string | undefined; scopeId?: string | undefined; state?: string | undefined; sinceSeq?: number | undefined; includeArchived?: boolean | undefined },
    page: PageRequest,
  ): Promise<PageResult<PactRecord>> {
    let workspaceId = q.workspaceId;
    let scopeIds: string[] | undefined;
    if (q.scopeId?.startsWith("prj_")) {
      const { project } = await requireProjectFor(this.store, caller, q.scopeId, "read");
      workspaceId = project.workspaceId;
      scopeIds = [project.id];
    } else if (isRunPrincipal(caller)) {
      const p = (await this.store.getProject(caller.projectId))!;
      if (workspaceId && workspaceId !== p.workspaceId) throw notFound("collection");
      workspaceId = p.workspaceId;
      scopeIds = [p.id];
    } else {
      workspaceId = workspaceId ?? q.scopeId;
      if (!workspaceId) throw new AppError("invalid_request", "workspaceId or scopeId is required");
      await requireWorkspace(this.store, caller, workspaceId, "read");
      if (q.scopeId) scopeIds = [q.scopeId];
    }
    if (!(await this.store.getCollection(workspaceId, collectionId))) throw notFound("collection");
    return this.store.listRecords(workspaceId, collectionId, { scopeIds, state: q.state, sinceSeq: q.sinceSeq, includeArchived: q.includeArchived }, page);
  }

  /* ----- actions ----- */

  /** Actions of attached modules exposed to agents in a project (for MCP tools/list). */
  async agentActions(projectId: string): Promise<{ actionId: string; module: ModuleManifest; action: ActionDecl }[]> {
    const out: { actionId: string; module: ModuleManifest; action: ActionDecl }[] = [];
    const project = await this.store.getProject(projectId);
    if (!project) return out;
    for (const a of await this.store.listAttachments(projectId)) {
      if (a.status !== "attached") continue;
      const inst = await this.store.getInstallation(project.workspaceId, a.moduleId);
      if (!inst || inst.status !== "enabled") continue;
      const mod = await this.store.getModule(a.moduleId, inst.moduleVersion);
      for (const action of mod?.manifest.actions ?? []) {
        if (action.exposeTo.includes("agent")) out.push({ actionId: `${a.moduleId}.${action.name}`, module: mod!.manifest, action });
      }
    }
    return out;
  }

  async invoke(caller: Caller, actionId: string, scopeIn: { kind: "workspace" | "project"; id: string }, input: unknown, via: "api" | "agent" = "api"): Promise<InvokeActionResponse> {
    const dot = actionId.lastIndexOf(".");
    if (dot <= 0) throw notFound("action");
    const moduleId = actionId.slice(0, dot);
    const name = actionId.slice(dot + 1);
    const events: string[] = [];
    let kick = false;
    let detached: { workspace: Workspace; project: Project | null; inst: ModuleInstallation; scope: Scope } | null = null;
    const { result } = await this.core.execute(actorOf(caller), async (ctx) => {
      const store = ctx.tx.projections;
      let workspace: Workspace;
      let project: Project | null = null;
      let role: WorkspaceRole | null = null;
      if (scopeIn.kind === "project") {
        const r = await requireProjectFor(store, caller, scopeIn.id, "write_task");
        project = r.project;
        role = r.role;
        workspace = (await store.getWorkspace(project.workspaceId))!;
      } else {
        if (isRunPrincipal(caller)) throw notFound("workspace");
        const r = await requireWorkspace(store, caller, scopeIn.id, "write_task");
        workspace = r.workspace;
        role = r.role;
      }
      const inst = await store.getInstallation(workspace.id, moduleId);
      if (!inst) throw notFound("action");
      const mod = await store.getModule(moduleId, inst.moduleVersion);
      const action = mod?.manifest.actions.find((a) => a.name === name);
      if (!mod || !action) throw notFound("action");
      if (!action.exposeTo.includes(via) && !(via === "api" && action.exposeTo.includes("ui"))) throw notFound("action");
      if (inst.status === "disabled") throw new AppError("module_disabled", "the module is disabled", { moduleId });
      if (project) {
        const a = await store.getAttachment(project.id, moduleId);
        if (a?.status !== "attached") throw new AppError("module_not_attached", "the module is not attached to this project", { moduleId, projectId: project.id });
      }
      if (action.roles?.length && role && !action.roles.includes(role)) throw forbidden(`role "${role}" cannot invoke ${actionId}`);
      if (action.effect !== "read" && role && !roleAllows(role, "write_task")) throw forbidden();
      if (action.requiresCore?.length) {
        const view = await buildCoreView(store, this.agents, workspace.id);
        const missing = action.requiresCore.filter((k: CoreKind) => view.missing.includes(k));
        if (missing.length) throw new AppError("core_missing", "the action needs core capabilities that are not set", { missing });
      }
      const issues = validateJson(action.inputSchema, input);
      if (issues.length) throw new AppError("validation_failed", "input does not match the action's inputSchema", { issues });
      const scope: Scope = project ? { kind: "project", id: project.id } : { kind: "workspace", id: workspace.id };
      const handler = BUILTIN_HANDLERS[`${moduleId}.${name}`];
      if (!handler && mod.origin === "uploaded" && serverEntry(mod.manifest) && action.requiresCore?.includes("llm")) {
        // W5-B: runs after this transaction, so LLM calls hold no write lock.
        detached = { workspace, project, inst, scope };
        return null;
      }
      if (!handler && mod.origin === "uploaded" && serverEntry(mod.manifest)) {
        const hs: HarnessScope = {
          ctx,
          workspace,
          project,
          installation: inst,
          caller,
          dispatches: this.dispatches,
          emit: async (s, type, payload, opts) => {
            const e = await ctx.emit(s, type, payload, opts);
            events.push(e.id);
            return e;
          },
        };
        let res: unknown;
        try {
          res = await this.sandbox.action(moduleId, inst.moduleVersion, name, input, { ...hookInfo(workspace, project), caller: actorOf(caller) }, harnessApi(hs));
        } catch (err) {
          throw moduleError(err, actionId);
        }
        kick = !!hs.touchedDispatch;
        const ev = await ctx.emit(scope, "action.invoked", { actionId, input, result: res ?? null });
        events.push(ev.id);
        return res ?? null;
      }
      if (!handler) throw new AppError("validation_failed", "this action has no server handler in this version", { reason: "no_handler", actionId });
      const h: ActionContext = {
        ctx,
        workspace,
        project,
        scope,
        module: mod.manifest,
        emit: async (s, type, payload) => {
          const e = await ctx.emit(s, type, payload);
          events.push(e.id);
          return e;
        },
        collection: async (n) => {
          const c = await store.getCollection(workspace.id, `${moduleId}:${n}`);
          if (!c) throw new AppError("internal", `collection ${moduleId}:${n} is not registered`);
          return c;
        },
      };
      const res = await handler(h, input as Record<string, unknown>);
      const ev = await ctx.emit(scope, "action.invoked", { actionId, input, result: res });
      events.push(ev.id);
      return res;
    });
    if (detached) return this.invokeDetached(caller, actionId, name, input, detached);
    if (kick) void this.dispatches?.kick();
    return { result, events };
  }

  /** An uploaded action that declares `requiresCore: ["llm"]` (W5-B): outside the write transaction. */
  private async invokeDetached(
    caller: Caller,
    actionId: string,
    name: string,
    input: unknown,
    d: { workspace: Workspace; project: Project | null; inst: ModuleInstallation; scope: Scope },
  ): Promise<InvokeActionResponse> {
    const events: string[] = [];
    const actor = actorOf(caller);
    const endpoint = await coreLlmEndpoint(this.store, d.workspace.id);
    const { api, touched } = detachedHarnessApi(
      this.core,
      actor,
      { workspace: d.workspace, project: d.project, installation: d.inst, caller, dispatches: this.dispatches, llm: (req) => completeLlm(endpoint, req as never) },
      (id) => events.push(id),
    );
    let res: unknown;
    try {
      res = await this.sandbox.action(d.inst.moduleId, d.inst.moduleVersion, name, input, { ...hookInfo(d.workspace, d.project), caller: actor }, api, LLM_ACTION_TIMEOUT_MS);
    } catch (err) {
      if (touched()) void this.dispatches?.kick();
      throw moduleError(err, actionId);
    }
    const { events: done } = await this.core.execute(actor, async (ctx) => {
      await ctx.emit(d.scope, "action.invoked", { actionId, input, result: res ?? null });
    });
    events.push(...done.map((e) => e.id));
    if (touched()) void this.dispatches?.kick();
    return { result: res ?? null, events };
  }

  /* ----- declared-field data (§6.5a, §8.1) ----- */

  async moduleData(
    user: User,
    workspaceId: string,
    moduleId: string,
    source: string,
    q: { projectId?: string | undefined; sinceSeq?: number | undefined; limit: number; cursor?: string | undefined },
  ): Promise<{ items: unknown[]; nextCursor: string | null }> {
    const { workspace } = await requireWorkspace(this.store, user, workspaceId, "read");
    const inst = await this.store.getInstallation(workspace.id, moduleId);
    if (!inst) throw notFound("module installation");
    if (inst.status === "disabled") throw new AppError("module_disabled", "the module is disabled", { moduleId });
    const grants = inst.grantedReads.filter((r: FieldRead) => r.source === source);
    if (grants.length === 0) throw new AppError("capability_not_granted", `the module has no granted reads for ${source}`, { source });
    const fields = [...new Set(grants.flatMap((g) => g.fields))];
    const projectScoped = grants.every((g) => g.scope === "project");
    // Project-scoped data only from projects the module is attached to.
    const attached = (await this.store.listAttachmentsOfModule(workspace.id, moduleId)).filter((a) => a.status === "attached").map((a) => a.projectId as string);
    let projectIds: string[] = projectScoped ? attached : (await this.store.listProjects(workspace.id, { limit: 500 })).items.map((p) => p.id);
    if (q.projectId) {
      if (!projectIds.includes(q.projectId)) throw new AppError("module_not_attached", "the module is not attached to this project", { projectId: q.projectId });
      projectIds = [q.projectId];
    }
    const page = { limit: q.limit, cursor: q.cursor };
    const trim = (items: unknown[], nextCursor: string | null = null) => ({ items: items.map((i) => pickFields(i, fields)), nextCursor });
    const s = this.store;
    switch (source) {
      case "workspace":
        return trim([workspace]);
      case "core":
        return trim([await buildCoreView(s, this.agents, workspace.id)]);
      case "member": {
        const out = [];
        for (const m of workspace.members) {
          const u = await s.getUser(m.userId);
          out.push({ userId: m.userId, role: m.role, displayName: u?.displayName ?? "" });
        }
        return trim(out);
      }
      case "project":
        return trim((await Promise.all(projectIds.map((id) => s.getProject(id)))).filter(Boolean));
      case "task":
        return trim(await collect(projectIds, (id) => s.listTasks(id, {}, { limit: q.limit })));
      case "decision":
        return trim(await collect(projectIds, (id) => s.listDecisions(id, {}, { limit: q.limit })));
      case "run":
        return trim(await collect(projectIds, (id) => s.listRuns(id, {}, { limit: q.limit })));
      case "worker":
        return trim((await s.listWorkers(workspace.id)).filter((w) => !projectScoped || w.projectId === null || projectIds.includes(w.projectId)));
      case "dispatch": {
        const all = await collect(projectIds, (id) => s.listDispatches({ projectId: id }, { limit: q.limit }));
        return trim(all);
      }
      default: {
        const m = /^collection:(.+):([a-z0-9_]+)$/.exec(source);
        if (!m) throw new AppError("validation_failed", "unknown data source", { source });
        const collectionId = `${m[1]}:${m[2]}`;
        const c = await s.getCollection(workspace.id, collectionId);
        if (!c) throw notFound("collection");
        const res = await s.listRecords(workspace.id, collectionId, { scopeIds: c.scope === "project" ? projectIds : [workspace.id], sinceSeq: q.sinceSeq }, page);
        return trim(res.items, res.nextCursor);
      }
    }
  }
}

const FILE_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/** What module code knows about where it runs. */
function hookInfo(workspace: Workspace, project: Project | null) {
  return { workspaceId: workspace.id, projectId: project?.id ?? null, defaultWorkerId: workspace.core.defaultWorkerId ?? null };
}

/** Errors from module code keep their API code when it is one; anything else is the module failing. */
function moduleError(err: unknown, actionId: string): AppError {
  if (err instanceof AppError) return err;
  const e = err as { code?: string; message?: string; details?: unknown };
  if (err instanceof SandboxError && err.code === "no_handler") {
    return new AppError("validation_failed", "this action has no server handler", { reason: "no_handler", actionId });
  }
  if (e?.code === "no_handler") return new AppError("validation_failed", "the module does not handle this action", { reason: "no_handler", actionId });
  if (e?.code && ErrorCode.safeParse(e.code).success && e.code !== "internal") {
    return new AppError(e.code as ErrorCode, e.message ?? "module action failed", { actionId, ...(e.details && typeof e.details === "object" ? (e.details as Record<string, unknown>) : {}) });
  }
  const reason = err instanceof SandboxError ? err.code : "hook_failed";
  return new AppError("internal", `module action failed: ${e?.message ?? String(err)}`, { reason, actionId });
}

async function collect<T>(ids: string[], fn: (id: string) => Promise<PageResult<T>>): Promise<T[]> {
  const out: T[] = [];
  for (const id of ids) out.push(...(await fn(id)).items);
  return out;
}

/** Granted capabilities and reads must be ones the manifest asks for. */
function checkGrants(m: ModuleManifest, caps: Capability[], reads: FieldRead[]) {
  const extra = caps.filter((c) => !m.capabilities.includes(c));
  if (extra.length) throw new AppError("validation_failed", "granted capabilities the module does not ask for", { capabilities: extra });
  for (const r of reads) {
    const decl = m.reads.find((d) => d.source === r.source && d.scope === r.scope);
    const extraFields = r.fields.filter((f) => !decl?.fields.includes(f));
    if (extraFields.length) throw new AppError("field_not_readable", "granted reads the module does not declare", { source: r.source, fields: extraFields });
  }
}

function checkConfig(m: ModuleManifest, config: Record<string, unknown>) {
  if (!m.configSchema) return;
  const issues = validateJson(m.configSchema, config);
  if (issues.length) throw new AppError("validation_failed", "config does not match the module's configSchema", { issues });
}

function railRank(rail: WorkspaceInterface[], at: { before?: string | undefined; after?: string | undefined }): string {
  if (at.after) {
    const i = rail.findIndex((x) => x.id === at.after);
    if (i < 0) throw new AppError("validation_failed", "after: no such rail item", { field: "after" });
    return rankBetween(rail[i]!.rank, rail[i + 1]?.rank ?? null);
  }
  if (at.before) {
    const i = rail.findIndex((x) => x.id === at.before);
    if (i < 0) throw new AppError("validation_failed", "before: no such rail item", { field: "before" });
    return rankBetween(rail[i - 1]?.rank ?? null, rail[i]!.rank);
  }
  return rankBetween(rail.at(-1)?.rank ?? null, null);
}
