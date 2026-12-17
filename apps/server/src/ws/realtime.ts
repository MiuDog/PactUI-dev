import type { FastifyBaseLogger } from "fastify";
import type { WebSocket } from "ws";
import {
  ClientMessage,
  WS_MAX_REPLAY,
  matchesType,
  type PactEvent,
  type Scope,
  type ServerMessage,
  type User,
} from "@pactui/protocol";
import { requireScopeRead } from "../core/access.js";
import type { Core } from "../core/core.js";
import { AppError } from "../errors.js";

const REPLAY_PAGE = 500;
const HEARTBEAT_MS = 30_000;

interface Subscription {
  id: string;
  scope: Scope;
  types: string[] | undefined;
  /** Highest seq delivered (or skipped by the type filter). */
  lastSeq: number;
  /** Events published while the replay is running; flushed in order afterwards. */
  buffer: PactEvent[] | null;
  unlisten: () => void;
}

interface PresenceState {
  location: { kind: string; id: string } | null;
  lastActiveAt: string;
}

class Connection {
  readonly subs = new Map<string, Subscription>();
  presence: PresenceState | null = null;
  alive = true;

  constructor(
    readonly socket: WebSocket,
    readonly user: User,
  ) {}

  send(msg: ServerMessage) {
    if (this.socket.readyState === this.socket.OPEN) this.socket.send(JSON.stringify(msg));
  }
}

/**
 * WebSocket hub for /ws (spec/03 §3): per-scope subscriptions with afterSeq replay, live events,
 * resync_required when lagging more than WS_MAX_REPLAY, ping/pong, minimal presence.
 */
export class RealtimeHub {
  private readonly conns = new Set<Connection>();
  private readonly heartbeat: NodeJS.Timeout;
  private readonly unlistenAll: () => void;

  constructor(
    private readonly core: Core,
    private readonly log: FastifyBaseLogger,
  ) {
    this.heartbeat = setInterval(() => this.sweep(), HEARTBEAT_MS);
    this.heartbeat.unref();
    // F-04 AC-4: a removed member loses live subscriptions to the workspace and its projects.
    this.unlistenAll = core.bus.subscribeAll((e) => {
      if (e.type === "workspace.member_removed") void this.revokeWorkspaceAccess(e.scope.id, e.payload.userId);
    });
  }

  attach(socket: WebSocket, user: User) {
    const conn = new Connection(socket, user);
    this.conns.add(conn);
    socket.on("pong", () => (conn.alive = true));
    socket.on("message", (data) => {
      conn.alive = true;
      let msg: ClientMessage;
      try {
        msg = ClientMessage.parse(JSON.parse(String(data)));
      } catch {
        conn.send({ op: "error", error: { code: "invalid_request", message: "malformed message" } });
        return;
      }
      this.handle(conn, msg).catch((err) => {
        this.log.error({ err }, "ws message handling failed");
        conn.send({ op: "error", error: { code: "internal" } });
      });
    });
    socket.on("close", () => {
      const scopes = scopeIds(conn);
      for (const s of conn.subs.values()) s.unlisten();
      conn.subs.clear();
      this.conns.delete(conn);
      if (conn.presence) this.broadcastPresence(scopes);
    });
  }

  close() {
    clearInterval(this.heartbeat);
    this.unlistenAll();
    for (const c of this.conns) c.socket.close(1001, "server shutting down");
  }

  private sweep() {
    for (const c of this.conns) {
      if (!c.alive) {
        c.socket.terminate();
        continue;
      }
      c.alive = false;
      c.socket.ping();
    }
  }

  private async handle(conn: Connection, msg: ClientMessage) {
    switch (msg.op) {
      case "ping":
        return conn.send({ op: "pong" });
      case "subscribe":
        return this.subscribe(conn, msg);
      case "unsubscribe": {
        const s = conn.subs.get(msg.id);
        if (s) {
          s.unlisten();
          conn.subs.delete(msg.id);
        }
        return;
      }
      case "presence":
        conn.presence = { location: msg.location, lastActiveAt: new Date().toISOString() };
        return this.broadcastPresence(scopeIds(conn));
    }
  }

  private async subscribe(conn: Connection, msg: Extract<ClientMessage, { op: "subscribe" }>) {
    const { id, scope } = msg;
    try {
      await requireScopeRead(this.core.storage.projections, conn.user, scope);
    } catch (err) {
      // Spec/03 §3: scopes the user cannot read answer `forbidden` (no existence oracle either way).
      if (err instanceof AppError) return conn.send({ op: "error", id, error: { code: "forbidden" } });
      throw err;
    }

    conn.subs.get(id)?.unlisten();
    const sub: Subscription = { id, scope, types: msg.types, lastSeq: 0, buffer: [], unlisten: () => {} };
    conn.subs.set(id, sub);
    // Listen before reading so nothing committed during the replay is lost; dedupe by seq.
    const unlistenEvents = this.core.bus.subscribe(scope.id, (e) => {
      if (sub.buffer) sub.buffer.push(e);
      else this.deliver(conn, sub, e);
    });
    // Streaming agent output for runs in this project (not stored, not replayed).
    const unlistenChunks =
      scope.kind === "project"
        ? this.core.chunks.subscribe(scope.id, (c) =>
            conn.send({ op: "chunk", sub: id, runId: c.runId, sessionId: c.sessionId, kind: c.kind, text: c.text }),
          )
        : () => {};
    sub.unlisten = () => {
      unlistenEvents();
      unlistenChunks();
    };

    const events = this.core.storage.events;
    const head = await events.headSeq(scope.id);
    if (msg.afterSeq === undefined) {
      sub.lastSeq = head;
    } else if (head - msg.afterSeq > WS_MAX_REPLAY) {
      sub.lastSeq = head;
      conn.send({ op: "resync_required", sub: id, reason: "seq_gap_too_large" });
    } else if (msg.afterSeq > head) {
      // The client's state comes from another timeline (e.g. the data dir was reset).
      sub.lastSeq = head;
      conn.send({ op: "resync_required", sub: id, reason: "seq_ahead_of_head" });
    } else {
      sub.lastSeq = msg.afterSeq;
      while (sub.lastSeq < head && conn.subs.get(id) === sub) {
        const page = await events.readScope(scope.id, sub.lastSeq, REPLAY_PAGE);
        if (page.length === 0) break;
        for (const e of page) this.deliver(conn, sub, e);
      }
    }
    if (conn.subs.get(id) !== sub) return; // unsubscribed or replaced during replay
    const buffered = sub.buffer ?? [];
    sub.buffer = null;
    for (const e of buffered) this.deliver(conn, sub, e);
    conn.send({ op: "subscribed", id, headSeq: sub.lastSeq });
    this.sendPresence(conn, sub);
  }

  private deliver(conn: Connection, sub: Subscription, e: PactEvent) {
    if (e.seq <= sub.lastSeq) return;
    sub.lastSeq = e.seq;
    if (matchesType(e.type, sub.types)) conn.send({ op: "event", sub: sub.id, event: e });
  }

  private async revokeWorkspaceAccess(workspaceId: string, userId: string) {
    for (const c of this.conns) {
      if (c.user.id !== userId) continue;
      for (const s of [...c.subs.values()]) {
        let affected = s.scope.kind === "workspace" && s.scope.id === workspaceId;
        if (!affected && s.scope.kind === "project") {
          const p = await this.core.storage.projections.getProject(s.scope.id);
          affected = p?.workspaceId === workspaceId;
        }
        if (affected) {
          s.unlisten();
          c.subs.delete(s.id);
          c.send({ op: "error", id: s.id, error: { code: "forbidden", message: "access revoked" } });
        }
      }
    }
  }

  /* ---------- presence (ephemeral, spec/02 §4.11b) ---------- */

  private usersIn(scopeId: string) {
    const byUser = new Map<string, { userId: string; location: PresenceState["location"]; lastActiveAt: string }>();
    for (const c of this.conns) {
      if (!c.presence) continue;
      if (![...c.subs.values()].some((s) => s.scope.id === scopeId)) continue;
      const prev = byUser.get(c.user.id);
      if (!prev || prev.lastActiveAt < c.presence.lastActiveAt) {
        byUser.set(c.user.id, { userId: c.user.id, ...c.presence });
      }
    }
    return [...byUser.values()];
  }

  private sendPresence(conn: Connection, sub: Subscription) {
    conn.send({ op: "presence", sub: sub.id, users: this.usersIn(sub.scope.id) });
  }

  private broadcastPresence(scopes: Set<string>) {
    for (const c of this.conns) {
      for (const s of c.subs.values()) {
        if (scopes.has(s.scope.id) && s.buffer === null) this.sendPresence(c, s);
      }
    }
  }
}

const scopeIds = (c: Connection) => new Set([...c.subs.values()].map((s) => s.scope.id));
