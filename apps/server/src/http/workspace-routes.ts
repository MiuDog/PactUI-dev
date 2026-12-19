/** M2.5 workspace routes (spec/09 §8.1): core capabilities, LLM endpoints, context. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  AddInterfaceRequest,
  AttachModuleRequest,
  CreateDispatchRequest,
  CreateWorkerRequest,
  DispatchStatus,
  ListWorkersQuery,
  UpdateDispatchRequest,
  UpdateWorkerRequest,
  WorkerBinding,
  CreateLlmEndpointRequest,
  InstallModuleRequest,
  InvokeActionRequest,
  LlmCompleteRequest,
  ListRecordsQuery,
  ModuleDataQuery,
  ModuleFileQuery,
  PutCoreRequest,
  UpdateInstallationRequest,
  UpdateInterfaceRequest,
  UpdateLlmEndpointRequest,
} from "@pactui/protocol";
import type { CoreServices } from "../core/core-services.js";
import type { ModuleServices } from "../modules/module-services.js";
import { MAX_PACKAGE_BYTES } from "@pactui/runner/module-kit";
import type { DispatchServices } from "../core/dispatch-services.js";
import type { WorkspaceTransfer } from "../core/transfer.js";
import { parseInput, requireUser } from "./util.js";

const ContextQuery = z.object({ projectId: z.string().optional(), taskId: z.string().optional() });

const UploadBody = z.object({ packageBase64: z.string().min(1) });
const CatalogueQuery = z.object({ origin: z.string().optional() });
const RecordsQuery = ListRecordsQuery.extend({ workspaceId: z.string().optional() });
const AttachmentConfig = z.object({ config: z.record(z.string(), z.unknown()) });

const DispatchListQuery = z.object({
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});
const statuses = (raw: string | undefined) =>
  raw
    ?.split(",")
    .filter(Boolean)
    .map((s) => parseInput(DispatchStatus, s));

export function registerWorkspaceRoutes(app: FastifyInstance, svc: CoreServices, mods: ModuleServices, disp: DispatchServices, transfer: WorkspaceTransfer) {
  /* ---------- export / import (§7.5, WP11) ---------- */
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/export", async (req) => {
    const r = await transfer.export(requireUser(req), req.params.workspaceId);
    const packageBase64 = r.bytes.toString("base64");
    return { manifest: r.manifest, filename: r.filename, packageBase64, download: `data:application/zip;base64,${packageBase64}` };
  });
  app.post("/workspaces/import", { bodyLimit: 200 * 1024 * 1024 }, async (req, reply) => {
    const user = requireUser(req);
    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.from(parseInput(UploadBody, req.body).packageBase64, "base64");
    return reply.code(201).send(await transfer.import(user, bytes));
  });

  /* ---------- workers (§7.6a) ---------- */
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/workers", async (req) => {
    const q = parseInput(ListWorkersQuery, req.query);
    return disp.listWorkers(requireUser(req), req.params.workspaceId, { projectId: q.projectId, status: q.status?.split(",").filter(Boolean) });
  });
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/workers", async (req, reply) =>
    reply.code(201).send(await disp.createWorker(requireUser(req), req.params.workspaceId, parseInput(CreateWorkerRequest, req.body))),
  );
  app.get<{ Params: { workerId: string } }>("/workers/:workerId", async (req) => disp.getWorker(requireUser(req), req.params.workerId));
  app.patch<{ Params: { workerId: string } }>("/workers/:workerId", async (req) =>
    disp.updateWorker(requireUser(req), req.params.workerId, parseInput(UpdateWorkerRequest, req.body)),
  );
  app.post<{ Params: { workerId: string } }>("/workers/:workerId/rebind", async (req) =>
    disp.rebindWorker(requireUser(req), req.params.workerId, parseInput(WorkerBinding, req.body)),
  );
  app.post<{ Params: { workerId: string } }>("/workers/:workerId/pause", async (req) => disp.setPaused(requireUser(req), req.params.workerId, true));
  app.post<{ Params: { workerId: string } }>("/workers/:workerId/resume", async (req) => disp.setPaused(requireUser(req), req.params.workerId, false));
  app.post<{ Params: { workerId: string } }>("/workers/:workerId/retire", async (req) => disp.retireWorker(requireUser(req), req.params.workerId));
  app.get<{ Params: { workerId: string } }>("/workers/:workerId/queue", async (req) => disp.workerQueue(requireUser(req), req.params.workerId));

  /* ---------- dispatches (§7.6b) ---------- */
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/dispatches", async (req) => {
    const q = parseInput(DispatchListQuery, req.query);
    return disp.listDispatches(requireUser(req), req.params.workspaceId, statuses(q.status), { limit: q.limit, cursor: q.cursor });
  });
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/dispatches", async (req, reply) =>
    reply.code(201).send(await disp.createDispatch(requireUser(req), req.params.workspaceId, parseInput(CreateDispatchRequest, req.body))),
  );
  app.get<{ Params: { projectId: string } }>("/projects/:projectId/dispatches", async (req) => {
    const q = parseInput(DispatchListQuery, req.query);
    return disp.listProjectDispatches(requireUser(req), req.params.projectId, statuses(q.status), { limit: q.limit, cursor: q.cursor });
  });
  app.get<{ Params: { dispatchId: string } }>("/dispatches/:dispatchId", async (req) => disp.getDispatch(requireUser(req), req.params.dispatchId));
  app.patch<{ Params: { dispatchId: string } }>("/dispatches/:dispatchId", async (req) =>
    disp.updateDispatch(requireUser(req), req.params.dispatchId, parseInput(UpdateDispatchRequest, req.body)),
  );
  app.post<{ Params: { dispatchId: string } }>("/dispatches/:dispatchId/cancel", async (req) => disp.cancelDispatch(requireUser(req), req.params.dispatchId));

  /* ---------- modules (§6.4, §7.6) ---------- */
  // Package upload: the zip as the body (application/zip), or JSON {packageBase64} (spec says multipart; W8).
  app.addContentTypeParser(["application/zip", "application/octet-stream"], { parseAs: "buffer", bodyLimit: MAX_PACKAGE_BYTES }, (_req, body, done) => done(null, body));
  app.post("/modules", { bodyLimit: MAX_PACKAGE_BYTES * 2 }, async (req, reply) => {
    const user = requireUser(req);
    const bytes = Buffer.isBuffer(req.body) ? req.body : Buffer.from(parseInput(UploadBody, req.body).packageBase64, "base64");
    return reply.code(201).send(await mods.publishPackage(user, bytes));
  });
  app.get("/modules", async (req) => {
    const q = parseInput(CatalogueQuery, req.query);
    const origin = q.origin?.split(",").filter((o): o is "builtin" | "uploaded" => o === "builtin" || o === "uploaded");
    return mods.catalogue(requireUser(req), origin?.length ? origin : undefined);
  });
  app.get<{ Params: { moduleId: string; version: string } }>("/modules/:moduleId/versions/:version", async (req) =>
    mods.moduleVersion(requireUser(req), req.params.moduleId, Number(req.params.version)),
  );
  app.get<{ Params: { moduleId: string; version: string } }>("/modules/:moduleId/versions/:version/files", async (req) =>
    mods.moduleFile(requireUser(req), req.params.moduleId, Number(req.params.version), parseInput(ModuleFileQuery, req.query).path),
  );
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/modules", async (req) => mods.installed(requireUser(req), req.params.workspaceId));
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/modules", async (req, reply) =>
    reply.code(201).send(await mods.install(requireUser(req), req.params.workspaceId, parseInput(InstallModuleRequest, req.body))),
  );
  app.patch<{ Params: { workspaceId: string; moduleId: string } }>("/workspaces/:workspaceId/modules/:moduleId", async (req) =>
    mods.updateInstallation(requireUser(req), req.params.workspaceId, req.params.moduleId, parseInput(UpdateInstallationRequest, req.body)),
  );
  app.delete<{ Params: { workspaceId: string; moduleId: string } }>("/workspaces/:workspaceId/modules/:moduleId", async (req, reply) => {
    await mods.uninstall(requireUser(req), req.params.workspaceId, req.params.moduleId);
    return reply.code(204).send();
  });
  app.get<{ Params: { workspaceId: string; moduleId: string; source: string } }>("/workspaces/:workspaceId/modules/:moduleId/data/:source", async (req) =>
    mods.moduleData(requireUser(req), req.params.workspaceId, req.params.moduleId, req.params.source, parseInput(ModuleDataQuery, req.query)),
  );
  app.get<{ Params: { projectId: string } }>("/projects/:projectId/modules", async (req) => mods.attached(requireUser(req), req.params.projectId));
  app.post<{ Params: { projectId: string } }>("/projects/:projectId/modules", async (req, reply) =>
    reply.code(201).send(await mods.attach(requireUser(req), req.params.projectId, parseInput(AttachModuleRequest, req.body))),
  );
  app.patch<{ Params: { projectId: string; moduleId: string } }>("/projects/:projectId/modules/:moduleId", async (req) =>
    mods.updateAttachment(requireUser(req), req.params.projectId, req.params.moduleId, parseInput(AttachmentConfig, req.body).config),
  );
  app.delete<{ Params: { projectId: string; moduleId: string } }>("/projects/:projectId/modules/:moduleId", async (req, reply) => {
    await mods.detach(requireUser(req), req.params.projectId, req.params.moduleId);
    return reply.code(204).send();
  });

  /* ---------- rail (§7.7) ---------- */
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/interfaces", async (req) => mods.interfaces(requireUser(req), req.params.workspaceId));
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/interfaces", async (req, reply) =>
    reply.code(201).send(await mods.addInterface(requireUser(req), req.params.workspaceId, parseInput(AddInterfaceRequest, req.body))),
  );
  app.patch<{ Params: { itemId: string } }>("/workspace-interfaces/:itemId", async (req) =>
    mods.updateInterface(requireUser(req), req.params.itemId, parseInput(UpdateInterfaceRequest, req.body)),
  );
  app.delete<{ Params: { itemId: string } }>("/workspace-interfaces/:itemId", async (req, reply) => {
    await mods.removeInterface(requireUser(req), req.params.itemId);
    return reply.code(204).send();
  });

  /* ---------- collections, records, actions (§7.8) ---------- */
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/collections", async (req) =>
    mods.workspaceCollections(requireUser(req), req.params.workspaceId),
  );
  app.get<{ Params: { projectId: string } }>("/projects/:projectId/collections", async (req) => mods.projectCollections(requireUser(req), req.params.projectId));
  app.get<{ Params: { collectionId: string } }>("/collections/:collectionId/records", async (req) => {
    const q = parseInput(RecordsQuery, req.query);
    return mods.records(requireUser(req), req.params.collectionId, q, { limit: q.limit, cursor: q.cursor });
  });
  app.post<{ Params: { actionId: string } }>("/actions/:actionId/invoke", async (req) => {
    const body = parseInput(InvokeActionRequest, req.body);
    return mods.invoke(requireUser(req), req.params.actionId, body.scope, body.input);
  });

  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/core", async (req) => svc.getCore(requireUser(req), req.params.workspaceId));
  app.put<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/core", async (req) =>
    svc.putCore(requireUser(req), req.params.workspaceId, parseInput(PutCoreRequest, req.body)),
  );
  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/context", async (req) =>
    svc.getContext(requireUser(req), req.params.workspaceId, parseInput(ContextQuery, req.query)),
  );

  app.get<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/llm-endpoints", async (req) => ({
    items: await svc.listLlmEndpoints(requireUser(req), req.params.workspaceId),
    nextCursor: null,
  }));
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/llm-endpoints", async (req, reply) =>
    reply.code(201).send(await svc.createLlmEndpoint(requireUser(req), req.params.workspaceId, parseInput(CreateLlmEndpointRequest, req.body))),
  );
  app.get<{ Params: { endpointId: string } }>("/llm-endpoints/:endpointId", async (req) => svc.getLlmEndpoint(requireUser(req), req.params.endpointId));
  app.patch<{ Params: { endpointId: string } }>("/llm-endpoints/:endpointId", async (req) =>
    svc.updateLlmEndpoint(requireUser(req), req.params.endpointId, parseInput(UpdateLlmEndpointRequest, req.body)),
  );
  app.delete<{ Params: { endpointId: string } }>("/llm-endpoints/:endpointId", async (req, reply) => {
    await svc.deleteLlmEndpoint(requireUser(req), req.params.endpointId);
    return reply.code(204).send();
  });
  app.post<{ Params: { endpointId: string } }>("/llm-endpoints/:endpointId/check", async (req) => svc.checkLlmEndpoint(requireUser(req), req.params.endpointId));
  /* W5-B: completion on the server; keys never leave it */
  app.post<{ Params: { endpointId: string } }>("/llm-endpoints/:endpointId/complete", async (req) =>
    svc.completeWithEndpoint(requireUser(req), req.params.endpointId, parseInput(LlmCompleteRequest, req.body)),
  );
  app.post<{ Params: { workspaceId: string } }>("/workspaces/:workspaceId/llm/complete", async (req) =>
    svc.completeWithCore(requireUser(req), req.params.workspaceId, parseInput(LlmCompleteRequest, req.body)),
  );
}
