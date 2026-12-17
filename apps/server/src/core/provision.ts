/**
 * Workspace provisioning (spec/09 §6.7, §7.3, §9.1): built-in modules in the org catalogue, installed
 * into every workspace with their collections registered, a default executor (W11-A), and the default
 * rail. Idempotent: run for new workspaces and, at start-up, for workspaces migrated from teams.
 */
import { ModuleManifest, newId, rankBetween, type Actor, type ModuleManifest as Manifest, type Workspace } from "@pactui/protocol";
import { BUILTIN_MODULES, DEFAULT_RAIL } from "../modules/builtin.js";
import type { CommandContext, Core } from "./core.js";

export const BUILTIN_MANIFESTS: Manifest[] = BUILTIN_MODULES.map((m) => ModuleManifest.parse(m));

/** Publishes any built-in module version missing from the org catalogue. */
export async function publishBuiltins(ctx: CommandContext, orgId: string): Promise<void> {
  for (const m of BUILTIN_MANIFESTS) {
    if (await ctx.tx.projections.getModule(m.id, m.version)) continue;
    await ctx.emit({ kind: "org", id: orgId as `org_${string}` }, "module.published", {
      moduleId: m.id,
      version: m.version,
      origin: "builtin",
      manifest: m,
      sha256: null,
      packageRef: null,
    });
  }
}

/** Registers a module's collections in a workspace (skips ones already registered). */
export async function registerCollections(ctx: CommandContext, workspaceId: Workspace["id"], m: Manifest, opts: { causationId?: string | null } = {}) {
  for (const c of m.collections) {
    const id = `${m.id}:${c.name}`;
    if (await ctx.tx.projections.getCollection(workspaceId, id)) continue;
    await ctx.emit(
      { kind: "workspace", id: workspaceId },
      "collection.registered",
      {
        collectionId: id,
        moduleId: m.id,
        name: c.name,
        scope: c.scope,
        contract: c.contract ?? null,
        schema: c.schema,
        states: c.states ?? null,
        uniqueBy: c.uniqueBy ?? null,
      },
      { causationId: opts.causationId ?? null },
    );
  }
}

/**
 * Installs built-ins, creates the default worker and (when the rail is empty) the default rail.
 * `causationId` points at the event that caused it (the team.created of a migrated workspace).
 */
export async function provisionWorkspace(ctx: CommandContext, workspaceId: Workspace["id"], opts: { causationId?: string | null } = {}) {
  const store = ctx.tx.projections;
  const scope = { kind: "workspace", id: workspaceId } as const;
  const causationId = opts.causationId ?? null;
  for (const m of BUILTIN_MANIFESTS) {
    if (!(await store.getInstallation(workspaceId, m.id))) {
      await ctx.emit(
        scope,
        "module.installed",
        {
          installationId: newId("moduleInstallation"),
          moduleId: m.id,
          version: m.version,
          grantedCapabilities: m.capabilities,
          grantedReads: m.reads,
          config: {},
        },
        { causationId },
      );
    }
    await registerCollections(ctx, workspaceId, m, { causationId });
  }
  const workers = await store.listWorkers(workspaceId);
  if (!workers.some((w) => w.isDefault)) {
    const sources = await store.listAgentSources(workspaceId);
    await ctx.emit(
      scope,
      "worker.created",
      {
        workerId: newId("worker"),
        projectId: null,
        name: "預設執行者",
        responsibility: "",
        binding: { agentSourceId: sources[0]?.id ?? null, environmentId: null, harnessId: null, harnessVersion: null, config: {} },
        isDefault: true,
      },
      { causationId },
    );
  }
  if ((await store.listInterfaces(workspaceId)).length === 0) {
    let last: string | null = null;
    for (const r of DEFAULT_RAIL) {
      const rank = rankBetween(last, null);
      await ctx.emit(
        scope,
        "interface.added",
        { interfaceItemId: newId("workspaceInterface"), moduleId: r.moduleId, interfaceId: r.interfaceId, rank, label: null },
        { causationId },
      );
      last = rank;
    }
  }
}

/**
 * Start-up backfill: built-ins in the catalogue and every workspace provisioned (spec/09 §9.1). The
 * written events use actor `system`; each points at its workspace's `workspace.created` event.
 */
export async function backfillWorkspaces(core: Core): Promise<number> {
  const store = core.storage.projections;
  const org = await store.getDefaultOrg();
  if (!org) return 0;
  const system: Actor = { kind: "system", id: "migration" };
  let n = 0;
  await core.execute(system, async (ctx) => publishBuiltins(ctx, org.id));
  for (const w of await store.listAllWorkspaces()) {
    const needs =
      !w.core.defaultWorkerId ||
      (await Promise.all(BUILTIN_MANIFESTS.map((m) => store.getInstallation(w.id, m.id)))).some((i) => !i) ||
      (await store.listInterfaces(w.id)).length === 0;
    if (!needs) continue;
    const [created] = await core.storage.events.readScope(w.id, 0, 1, ["workspace.created", "team.created"]);
    await core.execute(system, async (ctx) => provisionWorkspace(ctx, w.id, { causationId: created?.id ?? null }));
    n++;
  }
  return n;
}
