import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { MCP_PATH, RUN_TERMINAL, type Actor } from "@pactui/protocol";
import type { FastifyInstance, FastifyReply } from "fastify";
import { authenticate, hashToken } from "../auth/auth.js";
import type { Caller, RunPrincipal } from "../core/access.js";
import type { Storage } from "../storage/types.js";
import { buildMcpServer, type McpDeps } from "./tools.js";

function bearer(header: string | undefined): string | null {
  const m = header ? /^Bearer\s+(.+)$/i.exec(header) : null;
  return m ? m[1]!.trim() : null;
}

/**
 * Resolve an MCP caller (spec/04 §3): run token (bound to its project, valid while the run is
 * active), external session token (D-0020, revocable), or a personal / session user token.
 */
export async function authenticateMcp(storage: Storage, token: string): Promise<Caller | null> {
  if (token.startsWith("pact_run_") || token.startsWith("pact_x_")) {
    const rec = await storage.auth.findRunToken(hashToken(token));
    if (!rec || rec.revokedAt) return null;
    if (rec.expiresAt && Date.parse(rec.expiresAt) <= Date.now()) return null;
    const run = await storage.projections.getRun(rec.runId);
    if (!run || RUN_TERMINAL.includes(run.status)) return null;
    const actor: Actor =
      rec.kind === "external_session"
        ? { kind: "external_session", id: rec.name ?? "external", runId: run.id }
        : { kind: "agent", id: run.agentSourceId ?? "agent", runId: run.id };
    const p: RunPrincipal = { kind: "run", runId: run.id, projectId: run.projectId, tokenKind: rec.kind, actor };
    return p;
  }
  const principal = await authenticate(storage, token);
  return principal?.user ?? null;
}

const rpcError = (reply: FastifyReply, status: number, message: string) =>
  reply.code(status).send({ jsonrpc: "2.0", error: { code: status === 401 ? -32001 : -32000, message }, id: null });

/** Streamable HTTP endpoint (stateless: one McpServer + transport per request). */
export function registerMcpRoute(app: FastifyInstance, storage: Storage, deps: McpDeps, isSetUp: () => Promise<boolean>) {
  app.route({
    method: ["POST", "GET", "DELETE"],
    url: MCP_PATH,
    handler: async (req, reply) => {
      if (!(await isSetUp())) return rpcError(reply, 503, "first-launch setup has not been completed");
      const token = bearer(req.headers.authorization);
      const caller = token ? await authenticateMcp(storage, token) : null;
      if (!caller) return rpcError(reply, 401, token ? "invalid, revoked or expired token" : "missing bearer token");
      if (req.method !== "POST") return rpcError(reply, 405, "this MCP endpoint is stateless; use POST");

      const server = await buildMcpServer(caller, deps);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      reply.hijack();
      reply.raw.on("close", () => {
        void transport.close();
        void server.close();
      });
      try {
        await server.connect(transport);
        await transport.handleRequest(req.raw, reply.raw, req.body);
      } catch (err) {
        deps.log.error({ err }, "mcp request failed");
        if (!reply.raw.headersSent) {
          reply.raw.writeHead(500, { "content-type": "application/json" });
          reply.raw.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: "internal error" }, id: null }));
        }
      }
    },
  });
}
