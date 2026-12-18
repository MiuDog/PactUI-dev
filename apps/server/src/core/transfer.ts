/**
 * Workspace export and import (spec/09 §7.5, WP11): the workspace's own event log (its scope and its
 * projects' scopes) packed as `pactui.workspace-export@1`. No key values (only `secret:` references
 * are ever stored) and no events of other workspaces.
 */
import {
  WORKSPACE_EXPORT_FORMAT,
  WorkspaceExportManifest,
  parseEvent,
  type Module,
  type PactEvent,
  type User,
} from "@pactui/protocol";
import { AppError, forbidden } from "../errors.js";
import { sha256, unzip, zip } from "@pactui/runner/module-kit";
import { actorOf, requireWorkspace } from "./access.js";
import type { Core } from "./core.js";

export interface ExportResult {
  manifest: WorkspaceExportManifest;
  filename: string;
  bytes: Buffer;
}

/** Where uploaded module packages are kept (ModuleServices). */
export interface PackageStore {
  packageBytes(sha: string): Buffer | null;
  storePackage(bytes: Buffer): string | null;
}

export class WorkspaceTransfer {
  constructor(
    readonly core: Core,
    readonly packages: PackageStore | null = null,
  ) {}

  private get store() {
    return this.core.storage.projections;
  }

  async export(user: User, workspaceId: string): Promise<ExportResult> {
    const { workspace } = await requireWorkspace(this.store, user, workspaceId, "manage_members"); // owner only
    const projectIds = new Set<string>();
    // Global append order keeps every scope's seq ascending and replays correctly on import.
    const events: PactEvent[] = [];
    for await (const e of this.core.storage.events.readAll()) {
      if (e.scope.id === workspace.id) {
        events.push(e);
        if (e.type === "workspace.project_listed") projectIds.add((e.payload as { projectId: string }).projectId);
      } else if (e.scope.kind === "project" && (projectIds.has(e.scope.id) || (e.type === "project.created" && e.payload.workspaceId === workspace.id))) {
        projectIds.add(e.scope.id);
        events.push(e);
      }
    }
    const jsonl = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
    const eventsBytes = Buffer.from(jsonl, "utf8");
    // Uploaded modules the workspace installed travel along so the importing server can list them.
    const modules: Module[] = [];
    for (const i of await this.store.listInstallations(workspace.id)) {
      const m = await this.store.getModule(i.moduleId, i.moduleVersion);
      if (m && m.origin === "uploaded") modules.push(m);
    }
    const manifest: WorkspaceExportManifest = {
      format: WORKSPACE_EXPORT_FORMAT,
      workspaceId: workspace.id,
      exportedAt: new Date().toISOString(),
      lastSeq: await this.core.storage.events.headSeq(workspace.id),
      eventCount: events.length,
      blobCount: 0,
      sha256: sha256(eventsBytes),
    };
    // Uploaded modules travel with their packages, so their server code runs on the other side too.
    const packages: Record<string, Buffer> = {};
    for (const m of modules) {
      const b = m.sha256 ? this.packages?.packageBytes(m.sha256) : null;
      if (b) packages[`packages/${m.sha256}.zip`] = b;
    }
    const bytes = zip({
      "manifest.json": JSON.stringify(manifest, null, 2),
      "events.jsonl": eventsBytes,
      "modules.json": JSON.stringify(modules, null, 2),
      ...packages,
    });
    await this.core.execute(actorOf(user), (ctx) =>
      ctx.emit({ kind: "workspace", id: workspace.id }, "workspace.exported", { lastSeq: manifest.lastSeq, sha256: manifest.sha256 }),
    );
    const safe = workspace.name.replace(/[\\/:*?"<>|]/g, "_");
    return { manifest, filename: `${safe}.pactui-workspace.zip`, bytes };
  }

  async import(user: User, bytes: Buffer, sourceServer: string | null = null): Promise<{ workspaceId: string; eventCount: number }> {
    if (user.orgRole !== "owner" && user.orgRole !== "admin") throw forbidden("only an org owner or admin can import a workspace");
    let files: Map<string, Buffer>;
    try {
      files = unzip(bytes);
    } catch (err) {
      throw new AppError("validation_failed", `not a workspace export: ${(err as Error).message}`);
    }
    const parsed = WorkspaceExportManifest.safeParse(JSON.parse(files.get("manifest.json")?.toString("utf8") ?? "null"));
    if (!parsed.success) throw new AppError("validation_failed", "manifest.json is missing or invalid", { issues: parsed.error.issues });
    const manifest = parsed.data;
    const raw = files.get("events.jsonl");
    if (!raw || sha256(raw) !== manifest.sha256) throw new AppError("validation_failed", "events.jsonl does not match the manifest's sha256");
    const events = raw
      .toString("utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => parseEvent(JSON.parse(l)));
    if (events.length !== manifest.eventCount) throw new AppError("validation_failed", "event count does not match the manifest");
    const W = manifest.workspaceId;
    const projectIds = new Set(events.filter((e) => e.type === "project.created").map((e) => e.scope.id));
    for (const e of events) {
      if (e.scope.id !== W && !projectIds.has(e.scope.id)) {
        throw new AppError("validation_failed", "the export contains events of another workspace", { scopeId: e.scope.id });
      }
    }
    if (await this.store.getWorkspace(W)) throw new AppError("workspace_exists", "a workspace with this id already exists", { workspaceId: W });
    for (const p of projectIds) {
      if ((await this.core.storage.events.headSeq(p)) > 0) throw new AppError("conflict", "a project in the export already exists here", { projectId: p });
    }
    const modules = JSON.parse(files.get("modules.json")?.toString("utf8") ?? "[]") as Module[];
    for (const m of modules) {
      const b = m.sha256 ? files.get(`packages/${m.sha256}.zip`) : undefined;
      if (b && sha256(b) === m.sha256) this.packages?.storePackage(b);
    }
    await this.core.importEvents(
      events,
      async (ctx) => {
        for (const m of modules) {
          if (await ctx.tx.projections.getModule(m.id, m.version)) continue;
          await ctx.emit({ kind: "org", id: user.orgId }, "module.published", {
            moduleId: m.id,
            version: m.version,
            origin: "uploaded",
            manifest: m.manifest,
            sha256: m.sha256,
            packageRef: m.packageRef,
          });
        }
        await ctx.emit({ kind: "workspace", id: W }, "workspace.imported", { sourceServer, lastSeq: manifest.lastSeq, orgId: user.orgId });
        const ws = await ctx.tx.projections.getWorkspace(W);
        if (ws && !ws.members.some((m) => m.userId === user.id)) {
          await ctx.emit({ kind: "workspace", id: W }, "workspace.member_added", { userId: user.id, role: "owner" });
        }
      },
      actorOf(user),
    );
    return { workspaceId: W, eventCount: events.length };
  }
}
