import { z } from "zod";
import { Scope } from "./common.js";

export const WS_PATH = "/ws";
/** Lag beyond which the server answers resync_required (spec/03 §3). */
export const WS_MAX_REPLAY = 10_000;

export const ClientMessage = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("subscribe"),
    id: z.string(),
    scope: Scope,
    afterSeq: z.number().int().nonnegative().optional(),
    types: z.array(z.string()).optional(),
  }),
  z.object({ op: z.literal("unsubscribe"), id: z.string() }),
  z.object({ op: z.literal("ping") }),
  z.object({
    op: z.literal("presence"),
    location: z.object({ kind: z.string(), id: z.string() }).nullable(),
    cursor: z.unknown().nullable().optional(),
  }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

export const ServerMessage = z.discriminatedUnion("op", [
  /** Acknowledges a subscribe; `headSeq` = scope's latest seq after replay. */
  z.object({ op: z.literal("subscribed"), id: z.string(), headSeq: z.number().int().nonnegative() }),
  z.object({ op: z.literal("event"), sub: z.string(), event: z.unknown() }),
  z.object({
    op: z.literal("chunk"),
    sub: z.string(),
    runId: z.string(),
    sessionId: z.string(),
    kind: z.enum(["message", "thought"]),
    text: z.string(),
  }),
  z.object({ op: z.literal("resync_required"), sub: z.string(), reason: z.string() }),
  z.object({
    op: z.literal("error"),
    id: z.string().optional(),
    error: z.object({ code: z.string(), message: z.string().optional() }),
  }),
  z.object({ op: z.literal("pong") }),
  z.object({
    op: z.literal("presence"),
    sub: z.string(),
    users: z.array(
      z.object({
        userId: z.string(),
        location: z.object({ kind: z.string(), id: z.string() }).nullable(),
        lastActiveAt: z.string(),
      }),
    ),
  }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;
