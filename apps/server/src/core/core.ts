import {
  CURRENT_SCHEMA_VERSION,
  EventSchemas,
  newId,
  type Actor,
  type EventPayload,
  type EventType,
  type PactEvent,
  type Scope,
} from "@pactui/protocol";
import type { z } from "zod";
import { AppError } from "../errors.js";
import type { Storage, StorageTx } from "../storage/types.js";
import { ChunkBus, EventBus } from "./bus.js";
import { applyEvent } from "./reducer.js";

export interface EmitOptions {
  /** Optimistic concurrency: the scope's current head seq must equal this, else 409 conflict. */
  expectedSeq?: number | undefined;
  causationId?: string | null;
  correlationId?: string | null;
}

/** Handed to command handlers: read projections and emit events inside one transaction. */
export interface CommandContext {
  readonly tx: StorageTx;
  readonly actor: Actor;
  readonly now: string;
  emit<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>, opts?: EmitOptions): Promise<PactEvent<T>>;
}

/** Events written now carry the current payload shapes; older ones are read through `upcastEvent`. */
export const SCHEMA_VERSION = CURRENT_SCHEMA_VERSION;

/**
 * Core write path (spec/02 §1, AGENTS.md backend rules):
 * validate payload → assign next seq per scope → insert event → apply reducer, all in one
 * transaction; after commit, publish to subscribers.
 */
export class Core {
  readonly bus = new EventBus();
  readonly chunks = new ChunkBus();

  constructor(readonly storage: Storage) {}

  async execute<R>(actor: Actor, handler: (ctx: CommandContext) => Promise<R>): Promise<{ result: R; events: PactEvent[] }> {
    const emitted: PactEvent[] = [];
    const result = await this.storage.transaction(async (tx) => {
      const now = new Date().toISOString();
      const ctx: CommandContext = {
        tx,
        actor,
        now,
        emit: async (scope, type, payload, opts = {}) => {
          const schema = (EventSchemas as Record<string, z.ZodType>)[type];
          if (!schema) throw new AppError("internal", `unknown event type ${type}`);
          const parsed = schema.safeParse(payload);
          if (!parsed.success) {
            throw new AppError("validation_failed", `invalid ${type} payload`, { issues: parsed.error.issues });
          }
          const head = await tx.events.headSeq(scope.id);
          if (opts.expectedSeq !== undefined && opts.expectedSeq !== head) {
            throw new AppError("conflict", "scope has moved on", { expectedSeq: opts.expectedSeq, headSeq: head });
          }
          const event = {
            id: newId("event"),
            type,
            schemaVersion: SCHEMA_VERSION,
            scope,
            seq: head + 1,
            occurredAt: now,
            actor,
            causationId: opts.causationId ?? null,
            correlationId: opts.correlationId ?? null,
            payload: parsed.data,
          } as PactEvent<typeof type>;
          const generic = event as PactEvent;
          await tx.events.append(generic);
          await applyEvent(tx.projections, generic);
          emitted.push(generic);
          return event;
        },
      };
      return handler(ctx);
    });
    for (const e of emitted) this.bus.publish(e);
    return { result, events: emitted };
  }

  /**
   * Appends already-sequenced events from a workspace export and applies them (spec/09 §7.5).
   * Runs inside one transaction with `after` so follow-up events land atomically.
   */
  async importEvents(events: PactEvent[], after: (ctx: CommandContext) => Promise<void>, actor: Actor): Promise<void> {
    await this.execute(actor, async (ctx) => {
      for (const e of events) {
        if ((await ctx.tx.events.headSeq(e.scope.id)) !== e.seq - 1) {
          throw new AppError("validation_failed", "the export's events are not contiguous", { scopeId: e.scope.id, seq: e.seq });
        }
        await ctx.tx.events.append(e);
        await applyEvent(ctx.tx.projections, e);
      }
      await after(ctx);
    });
  }

  /** Rebuild every projection from the event log (F-01 AC-4). */
  async rebuildProjections(): Promise<number> {
    return this.storage.transaction(async (tx) => {
      await tx.projections.clear();
      let n = 0;
      for await (const e of tx.events.readAll()) {
        await applyEvent(tx.projections, e);
        n++;
      }
      return n;
    });
  }
}
