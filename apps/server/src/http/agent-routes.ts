import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateAgentSourceRequest,
  CreatePairingCodeRequest,
  CreateRunRequest,
  CreateSessionTokenRequest,
  DecisionStatus,
  ListRunsQuery,
  PairRunnerRequest,
  PostRunMessageRequest,
  ResolveDecisionRequest,
  RunStatus,
  Workspace,
  type Transcript,
} from "@pactui/protocol";
import { requireProject, requireTeam } from "../core/access.js";
import type { AgentServices } from "../core/agent-services.js";
import { AppError, notFound } from "../errors.js";
import type { HarnessEngine } from "../harness/engine.js";
import { listHarnesses } from "../harness/builtin.js";
import { parseInput, requireUser } from "./util.js";

const ListDecisionsQuery = z.object({
  status: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
});

function parseList<T extends z.ZodType>(raw: string | undefined, schema: T): z.infer<T>[] | undefined {
  if (!raw) return undefined;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const r = schema.safeParse(s);
      if (!r.success) throw new AppError("invalid_request", `unknown status "${s}"`);
      return r.data;
    });
}

/** M2 REST routes (spec/03 §2.6, 2.7, 2.12, 2.14), mirroring ENDPOINTS in @pactui/protocol. */
export function registerAgentRoutes(app: FastifyInstance, agents: AgentServices, engine: HarnessEngine) {
  const store = agents.core.storage.projections;

  /* ---------- runs ---------- */

  app.get<{ Params: { projectId: string } }>("/projects/:projectId/runs", async (req) => {
    const user = requireUser(req);
    await requireProject(store, user, req.params.projectId, "read");
    const q = parseInput(ListRunsQuery, req.query);
    return store.listRuns(req.params.projectId, { status: parseList(q.status, RunStatus), taskId: q.taskId }, { limit: q.limit, cursor: q.cursor });
  });

  app.post<{ Params: { projectId: string } }>("/projects/:projectId/runs", async (req, reply) => {
    const user = requireUser(req);
    const run = await engine.createRun(user, req.params.projectId, parseInput(CreateRunRequest, req.body));
    return reply.code(201).send(run);
  });

  const readableRun = async (req: Parameters<typeof requireUser>[0], runId: string) => {
    const user = requireUser(req);
    const run = await store.getRun(runId);
    if (!run) throw notFound("run");
    try {
      await requireProject(store, user, run.projectId, "read");
    } catch (err) {
      if (err instanceof AppError && err.code === "not_found") throw notFound("run");
      throw err;
    }
    return run;
  };

  app.get<{ Params: { runId: string } }>("/runs/:runId", async (req) => readableRun(req, req.params.runId));

  app.get<{ Params: { runId: string } }>("/runs/:runId/transcript", async (req): Promise<Transcript> => {
    const run = await readableRun(req, req.params.runId);
    return { runId: run.id, entries: await store.listTranscript(run.id) };
  });

  app.post<{ Params: { runId: string } }>("/runs/:runId/messages", async (req) => {
    const user = requireUser(req);
    const body = parseInput(PostRunMessageRequest, req.body);
    return engine.postMessage(user, req.params.runId, body.content);
  });

  app.post<{ Params: { runId: string } }>("/runs/:runId/cancel", async (req) => {
    const user = requireUser(req);
    return engine.cancel(user, req.params.runId);
  });

  app.post<{ Params: { projectId: string } }>("/projects/:projectId/session-tokens", async (req, reply) => {
    const user = requireUser(req);
    const body = parseInput(CreateSessionTokenRequest, req.body);
    return reply.code(201).send(await engine.createExternalSession(user, req.params.projectId, body));
  });

  /* ---------- decisions ---------- */

  app.get<{ Params: { projectId: string } }>("/projects/:projectId/decisions", async (req) => {
    const user = requireUser(req);
    await requireProject(store, user, req.params.projectId, "read");
    const q = parseInput(ListDecisionsQuery, req.query);
    return store.listDecisions(req.params.projectId, { status: parseList(q.status, DecisionStatus) }, { limit: q.limit, cursor: q.cursor });
  });

  app.get<{ Params: { decisionId: string } }>("/decisions/:decisionId", async (req) => agents.getDecision(requireUser(req), req.params.decisionId));

  app.post<{ Params: { decisionId: string } }>("/decisions/:decisionId/resolve", async (req) => {
    const user = requireUser(req);
    return agents.resolveDecision(user, req.params.decisionId, parseInput(ResolveDecisionRequest, req.body));
  });

  /* ---------- agent sources & harnesses ---------- */

  app.get<{ Params: { teamId: string } }>("/teams/:teamId/agent-sources", async (req) => agents.listAgentSources(requireUser(req), req.params.teamId));

  app.post<{ Params: { teamId: string } }>("/teams/:teamId/agent-sources", async (req, reply) => {
    const user = requireUser(req);
    return reply.code(201).send(await agents.createAgentSource(user, req.params.teamId, parseInput(CreateAgentSourceRequest, req.body)));
  });

  app.delete<{ Params: { sourceId: string } }>("/agent-sources/:sourceId", async (req, reply) => {
    await agents.deleteAgentSource(requireUser(req), req.params.sourceId);
    return reply.code(204).send();
  });

  app.post<{ Params: { sourceId: string } }>("/agent-sources/:sourceId/check", async (req) => agents.checkAgentSource(requireUser(req), req.params.sourceId));

  app.get<{ Params: { teamId: string } }>("/teams/:teamId/harnesses", async (req) => {
    await requireTeam(store, requireUser(req), req.params.teamId, "read");
    return { items: listHarnesses() };
  });

  /* ---------- runners & environments ---------- */

  app.post<{ Params: { teamId: string } }>("/teams/:teamId/runners/pairing-codes", async (req, reply) => {
    const user = requireUser(req);
    const body = parseInput(CreatePairingCodeRequest, req.body);
    return reply.code(201).send(await agents.createPairingCode(user, req.params.teamId, body.kind));
  });

  app.post("/runners/pair", async (req, reply) => {
    return reply.code(201).send(await agents.pairRunner(parseInput(PairRunnerRequest, req.body)));
  });

  app.get<{ Params: { teamId: string } }>("/teams/:teamId/runners", async (req) => agents.listRunners(requireUser(req), req.params.teamId));

  app.post<{ Params: { runnerId: string } }>("/runners/:runnerId/revoke", async (req) => agents.revokeRunner(requireUser(req), req.params.runnerId));

  app.get<{ Params: { teamId: string } }>("/teams/:teamId/environments", async (req) => agents.listEnvironments(requireUser(req), req.params.teamId));

  app.get<{ Params: { environmentId: string } }>("/environments/:environmentId", async (req) => agents.getEnvironment(requireUser(req), req.params.environmentId));

  app.post<{ Params: { environmentId: string } }>("/environments/:environmentId/check", async (req) =>
    agents.checkEnvironment(requireUser(req), req.params.environmentId),
  );

  app.put<{ Params: { projectId: string } }>("/projects/:projectId/workspace", async (req) => agents.bindWorkspace(requireUser(req), req.params.projectId, parseInput(Workspace, req.body)));
}
