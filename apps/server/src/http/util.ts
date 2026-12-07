import type { FastifyRequest } from "fastify";
import type { User } from "@pactui/protocol";
import type { z } from "zod";
import type { Principal } from "../auth/auth.js";
import { AppError } from "../errors.js";
import type { WriteOpts } from "../core/services.js";

declare module "fastify" {
  interface FastifyRequest {
    principal: Principal | null;
    idempotency: { key: string; route: string } | null;
  }
}

/** Parse request input with a protocol schema; failures → 400 invalid_request with zod issues. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input ?? {});
  if (!r.success) {
    throw new AppError("invalid_request", "request does not match the schema", {
      issues: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message, code: i.code })),
    });
  }
  return r.data;
}

export function requireUser(req: FastifyRequest): User {
  if (!req.principal) throw new AppError("unauthenticated", "missing or invalid bearer token");
  return req.principal.user;
}

function intHeader(req: FastifyRequest, name: string): number | undefined {
  const raw = req.headers[name];
  if (raw === undefined) return undefined;
  const v = (Array.isArray(raw) ? raw[0]! : raw).trim().replace(/^W\//, "").replace(/^"(.*)"$/, "$1");
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new AppError("invalid_request", `${name} must be a non-negative integer`);
  return n;
}

/** `If-Match: <version>` (entity) and `PactUI-Expected-Seq: <seq>` (scope head). */
export function writeOpts(req: FastifyRequest): WriteOpts {
  return { ifMatch: intHeader(req, "if-match"), expectedSeq: intHeader(req, "pactui-expected-seq") };
}
