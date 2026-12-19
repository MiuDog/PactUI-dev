import { existsSync } from "node:fs";
import path from "node:path";
import Fastify, { LogController, type FastifyError, type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import { API_BASE, API_VERSION, MCP_PATH, RUNNER_WS_PATH, WS_PATH, newId, type ApiError } from "@pactui/protocol";
import { authenticate, hashToken } from "./auth/auth.js";
import type { ServerConfig } from "./config.js";
import { AgentServices } from "./core/agent-services.js";
import { Core } from "./core/core.js";
import { backfillWorkspaces } from "./core/provision.js";
import { Services } from "./core/services.js";
import { AppError } from "./errors.js";
import { HarnessEngine } from "./harness/engine.js";
import { registerAgentRoutes } from "./http/agent-routes.js";
import { registerRoutes } from "./http/routes.js";
import { registerAdminRoutes } from "./http/admin-routes.js";
import { AdminServices } from "./core/admin-services.js";
import { registerWorkspaceRoutes } from "./http/workspace-routes.js";
import { CoreServices } from "./core/core-services.js";
import { ModuleServices } from "./modules/module-services.js";
import { DispatchServices } from "./core/dispatch-services.js";
import { WorkspaceTransfer } from "./core/transfer.js";
import { registerMcpRoute } from "./mcp/route.js";
import { RunnerHub } from "./runners/hub.js";
import { SqliteStorage } from "./storage/sqlite.js";
import type { Storage } from "./storage/types.js";
import { RealtimeHub } from "./ws/realtime.js";

export interface PactServer {
  app: FastifyInstance;
  core: Core;
  services: Services;
  storage: Storage;
  hub: RealtimeHub;
  runners: RunnerHub;
  agents: AgentServices;
  coreServices: CoreServices;
  modules: ModuleServices;
  dispatches: DispatchServices;
  engine: HarnessEngine;
}

/** Routes reachable before setup (F-03 AC-1). */
const PRE_SETUP = new Set([`${API_BASE}/status`, `${API_BASE}/setup`]);
/** Routes reachable without a bearer token. */
const PUBLIC = new Set([`${API_BASE}/status`, `${API_BASE}/setup`, `${API_BASE}/auth/login`, `${API_BASE}/auth/register`, `${API_BASE}/runners/pair`]);
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

function bearer(header: string | undefined): string | null {
  if (!header) return null;
  const m = /^Bearer\s+(.+)$/i.exec(header);
  return m ? m[1]!.trim() : null;
}

function errorBody(code: ApiError["error"]["code"], message: string, requestId: string, details?: Record<string, unknown>): ApiError {
  return { error: { code, message, ...(details ? { details } : {}), requestId } };
}

export async function buildServer(config: ServerConfig, opts: { storage?: Storage } = {}): Promise<PactServer> {
  const storage = opts.storage ?? new SqliteStorage(config.dataDir);
  const core = new Core(storage);
  const services = new Services(core);

  const app = Fastify({
    logger: { level: config.logLevel },
    genReqId: () => newId("request"),
    requestIdHeader: false,
    logController: new LogController({ requestIdLogLabel: "requestId" }),
  });
  const runners = new RunnerHub(core, app.log, {
    ...(config.runnerHeartbeatMs ? { heartbeatMs: config.runnerHeartbeatMs } : {}),
    ...(config.runnerOfflineAfterMs ? { offlineAfterMs: config.runnerOfflineAfterMs } : {}),
  });
  const agents = new AgentServices(core, runners);
  agents.startExpirySweep();
  const coreServices = new CoreServices(core, agents);
  const modules = new ModuleServices(core, agents, config.dataDir === ":memory:" ? null : path.join(config.dataDir, "modules"));
  const engine = new HarnessEngine(core, services, runners, app.log, {
    publicUrl: () => {
      if (config.publicUrl) return config.publicUrl;
      const addr = app.server.address();
      const port = addr && typeof addr === "object" ? addr.port : config.port;
      return `http://localhost:${port}`;
    },
    concurrency: config.runConcurrency,
    cancelGraceMs: config.cancelGraceMs,
    version: config.version,
  });
  // M2.5 migration (spec/09 §7.14, §9.1): rebuild dropped projections from the untouched event log,
  // then give every workspace its built-in modules, default executor and rail.
  if (storage.needsRebuild) {
    const n = await core.rebuildProjections();
    app.log.info({ events: n }, "projections rebuilt after schema migration");
  }
  const provisioned = await backfillWorkspaces(core);
  if (provisioned) app.log.info({ workspaces: provisioned }, "workspaces provisioned");
  await engine.init();
  const dispatches = new DispatchServices(core, engine, app.log);
  modules.dispatches = dispatches;
  await dispatches.init();

  app.decorateRequest("principal", null);
  app.decorateRequest("idempotency", null);

  // Accept empty JSON bodies (POST /archive, /logout …) instead of failing with 400.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_req, body, done) => {
    const text = typeof body === "string" ? body : body.toString("utf8");
    if (text.trim() === "") return done(null, undefined);
    try {
      done(null, JSON.parse(text));
    } catch {
      done(new AppError("invalid_request", "malformed JSON body"), undefined);
    }
  });

  const allowedOrigins = new Set(config.corsOrigins);
  await app.register(cors, {
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.has(origin)),
    credentials: false,
    allowedHeaders: ["Authorization", "Content-Type", "If-Match", "Idempotency-Key", "PactUI-Expected-Seq"],
    exposedHeaders: ["PactUI-API-Version", "PactUI-Request-Id", "Idempotent-Replayed"],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  });

  app.addHook("onRequest", async (req, reply) => {
    reply.header("PactUI-API-Version", API_VERSION);
    reply.header("PactUI-Request-Id", req.id);
  });

  app.setErrorHandler((err: FastifyError | AppError, req, reply) => {
    if (err instanceof AppError) {
      if (err.status >= 500) req.log.error({ err }, "request failed");
      return reply.code(err.status).send(errorBody(err.code, err.message, req.id, err.details));
    }
    const status = typeof err.statusCode === "number" ? err.statusCode : 500;
    if (status >= 500) {
      req.log.error({ err }, "unhandled error");
      return reply.code(500).send(errorBody("internal", "internal server error", req.id));
    }
    const code = status === 401 ? "unauthenticated" : status === 403 ? "forbidden" : status === 404 ? "not_found" : status === 429 ? "rate_limited" : "invalid_request";
    return reply.code(status).send(errorBody(code, err.message, req.id));
  });

  /* ---------- health ---------- */

  app.get("/healthz", async () => ({ status: "ok" }));
  app.get("/readyz", async (_req, reply) => {
    try {
      await storage.ping();
      return { status: "ready" };
    } catch {
      return reply.code(503).send({ status: "unavailable" });
    }
  });

  /* ---------- REST ---------- */

  let setUp = await services.isSetUp();
  if (setUp && config.root) await services.ensureRoot(config.root);
  await app.register(
    async (api) => {
      api.addHook("preHandler", async (req, reply) => {
        const url = req.url.split("?")[0]!;
        if (!setUp) setUp = await services.isSetUp();
        if (!setUp && !PRE_SETUP.has(url)) {
          throw new AppError("setup_required", "first-launch setup has not been completed");
        }
        const token = bearer(req.headers.authorization);
        if (token) req.principal = await authenticate(storage, token);
        if (!req.principal && !PUBLIC.has(url)) {
          throw new AppError("unauthenticated", token ? "invalid or expired token" : "missing bearer token");
        }

        // Idempotency-Key (spec/03 §1): replay the first 2xx response for 24 h.
        const key = req.headers["idempotency-key"];
        if (req.method === "POST" && typeof key === "string" && key && req.principal) {
          const route = `${req.method} ${req.url.split("?")[0]}`;
          const prev = await storage.auth.getIdempotency(req.principal.user.id, key, route);
          if (prev && Date.now() - Date.parse(prev.createdAt) < IDEMPOTENCY_TTL_MS) {
            return reply.code(prev.status).header("Idempotent-Replayed", "true").type("application/json").send(prev.body);
          }
          req.idempotency = { key, route };
        }
      });

      api.addHook("onSend", async (req, reply, payload) => {
        if (req.idempotency && req.principal && reply.statusCode >= 200 && reply.statusCode < 300 && typeof payload === "string") {
          const { key, route } = req.idempotency;
          const userId = req.principal.user.id;
          const now = new Date();
          await storage.transaction(async (tx) => {
            await tx.auth.putIdempotency(userId, key, route, { status: reply.statusCode, body: payload, createdAt: now.toISOString() });
            await tx.auth.pruneIdempotency(new Date(now.getTime() - IDEMPOTENCY_TTL_MS).toISOString());
          });
        }
        return payload;
      });

      registerRoutes(api, services, config);
      registerAdminRoutes(api, new AdminServices(core, services, config));
      registerAgentRoutes(api, agents, engine);
      registerWorkspaceRoutes(api, coreServices, modules, dispatches, new WorkspaceTransfer(core, modules));
    },
    { prefix: API_BASE },
  );

  /* ---------- WebSocket ---------- */

  const hub = new RealtimeHub(core, app.log);
  await app.register(websocket, { options: { maxPayload: 1 << 20 } });
  app.register(async (wsScope) => {
    wsScope.get(
      WS_PATH,
      {
        websocket: true,
        preValidation: async (req, reply) => {
          const origin = req.headers.origin;
          if (origin && !allowedOrigins.has(origin)) {
            const host = req.headers.host;
            let sameOrigin = false;
            try {
              sameOrigin = new URL(origin).host === host;
            } catch {
              sameOrigin = false;
            }
            if (!sameOrigin) return reply.code(403).send(errorBody("forbidden", "origin not allowed", req.id));
          }
          if (!setUp) setUp = await services.isSetUp();
          if (!setUp) return reply.code(503).send(errorBody("setup_required", "first-launch setup has not been completed", req.id));
          const token = (req.query as { token?: string }).token ?? bearer(req.headers.authorization);
          req.principal = token ? await authenticate(storage, token) : null;
          if (!req.principal) return reply.code(401).send(errorBody("unauthenticated", "missing or invalid token", req.id));
        },
      },
      (socket, req) => {
        hub.attach(socket, req.principal!.user);
      },
    );
  });

  /* ---------- Runner Protocol (spec/04 §4) ---------- */

  app.register(async (wsScope) => {
    wsScope.get(
      RUNNER_WS_PATH,
      {
        websocket: true,
        preValidation: async (req, reply) => {
          if (!setUp) setUp = await services.isSetUp();
          if (!setUp) return reply.code(503).send(errorBody("setup_required", "first-launch setup has not been completed", req.id));
          const token = bearer(req.headers.authorization) ?? (req.query as { token?: string }).token ?? null;
          const cred = token ? await storage.auth.findRunnerCredential(hashToken(token)) : null;
          const runner = cred && !cred.revokedAt ? await storage.projections.getRunner(cred.runnerId) : null;
          if (!cred || !runner || runner.status === "revoked") {
            return reply.code(401).send(errorBody("unauthenticated", "invalid or revoked runner token", req.id));
          }
          (req as unknown as { runnerCred: typeof cred }).runnerCred = cred;
        },
      },
      (socket, req) => {
        const cred = (req as unknown as { runnerCred: { runnerId: string; workspaceId: string } }).runnerCred;
        runners.attach(socket, cred.runnerId, cred.workspaceId);
      },
    );
  });

  /* ---------- MCP server (spec/04 §3) ---------- */

  registerMcpRoute(app, storage, { services, agents, coreServices, modules, dispatches, log: app.log, version: config.version }, async () => {
    if (!setUp) setUp = await services.isSetUp();
    return setUp;
  });

  /* ---------- static web app + SPA fallback ---------- */

  const webDir = config.webDir && existsSync(path.join(config.webDir, "index.html")) ? config.webDir : null;
  if (webDir) {
    await app.register(fastifyStatic, { root: webDir, wildcard: true, index: ["index.html"] });
    app.log.info({ webDir }, "serving web app");
  }
  app.setNotFoundHandler((req, reply) => {
    const p = req.url.split("?")[0]!;
    const isApi = p === "/api" || p.startsWith("/api/") || p === WS_PATH || p.startsWith(`${WS_PATH}/`) || p === MCP_PATH;
    if (!isApi && webDir && (req.method === "GET" || req.method === "HEAD")) {
      return reply.type("text/html").sendFile("index.html");
    }
    return reply.code(404).send(errorBody("not_found", `route ${req.method} ${p} not found`, req.id));
  });

  app.addHook("onClose", async () => {
    dispatches.close();
    modules.close();
    engine.close();
    agents.stop();
    runners.close();
    hub.close();
    await storage.close();
  });

  return { app, core, services, storage, hub, runners, agents, coreServices, modules, dispatches, engine };
}
