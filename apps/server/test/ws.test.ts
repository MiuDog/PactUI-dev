import { afterEach, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { WS_MAX_REPLAY, type ServerMessage } from "@pactui/protocol";
import { addUser, api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
let base: string;

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
  await s.app.listen({ host: "127.0.0.1", port: 0 });
  const addr = s.app.server.address();
  if (!addr || typeof addr === "string") throw new Error("no address");
  base = `ws://127.0.0.1:${addr.port}`;
});
afterEach(async () => {
  await s.close();
});

/** Minimal client that queues server messages and lets a test await the next matching one. */
class Client {
  readonly messages: ServerMessage[] = [];
  private waiters: { pred: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }[] = [];
  constructor(readonly ws: WebSocket) {
    ws.on("message", (raw) => {
      const msg = JSON.parse(String(raw)) as ServerMessage;
      this.messages.push(msg);
      for (const w of [...this.waiters]) {
        if (w.pred(msg)) {
          this.waiters.splice(this.waiters.indexOf(w), 1);
          w.resolve(msg);
        }
      }
    });
  }
  static async open(token: string): Promise<Client> {
    const ws = new WebSocket(`${base}/ws?token=${encodeURIComponent(token)}`);
    const c = new Client(ws);
    await new Promise<void>((resolve, reject) => {
      ws.once("open", () => resolve());
      ws.once("error", reject);
    });
    return c;
  }
  send(msg: unknown) {
    this.ws.send(JSON.stringify(msg));
  }
  next<T extends ServerMessage["op"]>(op: T, pred: (m: Extract<ServerMessage, { op: T }>) => boolean = () => true, ms = 2000) {
    const match = (m: ServerMessage) => m.op === op && pred(m as Extract<ServerMessage, { op: T }>);
    const existing = this.messages.find(match);
    if (existing) {
      this.messages.splice(this.messages.indexOf(existing), 1);
      return Promise.resolve(existing as Extract<ServerMessage, { op: T }>);
    }
    return new Promise<Extract<ServerMessage, { op: T }>>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout waiting for ${op}`)), ms);
      this.waiters.push({
        pred: match,
        resolve: (m) => {
          clearTimeout(timer);
          this.messages.splice(this.messages.indexOf(m), 1);
          resolve(m as Extract<ServerMessage, { op: T }>);
        },
      });
    });
  }
  events(sub: string) {
    return this.messages.filter((m): m is Extract<ServerMessage, { op: "event" }> => m.op === "event" && m.sub === sub);
  }
  close() {
    this.ws.close();
  }
}

const seqOf = (m: { event: unknown }) => (m.event as { seq: number }).seq;
const typeOf = (m: { event: unknown }) => (m.event as { type: string }).type;

describe("WebSocket /ws (F-02)", () => {
  it("rejects connections without a valid token", async () => {
    const ws = new WebSocket(`${base}/ws?token=nope`);
    const status = await new Promise<number>((resolve) => ws.once("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0)));
    expect(status).toBe(401);
  });

  it("answers ping with pong", async () => {
    const c = await Client.open(fx.owner.token);
    c.send({ op: "ping" });
    await c.next("pong");
    c.close();
  });

  it("delivers live events to a subscriber within 500 ms (AC-1)", async () => {
    const c = await Client.open(fx.owner.token);
    c.send({ op: "subscribe", id: "s1", scope: { kind: "project", id: fx.project.id } });
    const ack = await c.next("subscribed");
    expect(ack).toEqual({ op: "subscribed", id: "s1", headSeq: 1 });
    const started = Date.now();
    await createTask(s, fx.owner.token, fx.project.id, { title: "live" });
    const ev = await c.next("event", (m) => m.sub === "s1");
    expect(Date.now() - started).toBeLessThan(500);
    expect(typeOf(ev)).toBe("task.created");
    expect(seqOf(ev)).toBe(2);
    c.close();
  });

  it("replays events after afterSeq in order without duplicates, then streams live (AC-2)", async () => {
    for (let i = 0; i < 5; i++) await createTask(s, fx.owner.token, fx.project.id, { title: `t${i}` });
    const c = await Client.open(fx.owner.token);
    c.send({ op: "subscribe", id: "r", scope: { kind: "project", id: fx.project.id }, afterSeq: 2 });
    const ack = await c.next("subscribed");
    expect(ack.headSeq).toBe(6);
    expect(c.events("r").map(seqOf)).toEqual([3, 4, 5, 6]);
    await createTask(s, fx.owner.token, fx.project.id, { title: "after" });
    await c.next("event", (m) => seqOf(m) === 7);
    expect(c.events("r").map(seqOf)).toEqual([3, 4, 5, 6]); // 7 was consumed by next()
    c.close();
  });

  it("filters by types but keeps seq ordering", async () => {
    const c = await Client.open(fx.owner.token);
    c.send({ op: "subscribe", id: "f", scope: { kind: "team", id: fx.team.id }, afterSeq: 0, types: ["team.project_listed"] });
    await c.next("subscribed");
    expect(c.events("f").map(typeOf)).toEqual(["workspace.project_listed"]);
    c.close();
  });

  it("sends resync_required when lagging more than WS_MAX_REPLAY (AC-3)", async () => {
    const t = await createTask(s, fx.owner.token, fx.project.id);
    const scope = { kind: "project", id: fx.project.id } as const;
    await s.core.execute({ kind: "system", id: "test" }, async (ctx) => {
      for (let i = 0; i <= WS_MAX_REPLAY; i++) await ctx.emit(scope, "task.updated", { taskId: t.id, description: `d${i}` });
    });
    const c = await Client.open(fx.owner.token);
    c.send({ op: "subscribe", id: "lag", scope, afterSeq: 0 });
    const resync = await c.next("resync_required", () => true, 10_000);
    expect(resync).toMatchObject({ sub: "lag", reason: "seq_gap_too_large" });
    const ack = await c.next("subscribed");
    expect(ack.headSeq).toBe(WS_MAX_REPLAY + 3);
    expect(c.events("lag")).toHaveLength(0);
    c.close();
  }, 30_000);

  it("asks for a resync when afterSeq is ahead of the head, then streams live", async () => {
    const c = await Client.open(fx.owner.token);
    c.send({ op: "subscribe", id: "ahead", scope: { kind: "project", id: fx.project.id }, afterSeq: 99 });
    expect(await c.next("resync_required")).toMatchObject({ sub: "ahead", reason: "seq_ahead_of_head" });
    expect((await c.next("subscribed")).headSeq).toBe(1);
    await createTask(s, fx.owner.token, fx.project.id);
    expect(seqOf(await c.next("event"))).toBe(2);
    c.close();
  });

  it("viewer can subscribe to own team's project; outsiders get forbidden (AC-4)", async () => {
    const viewer = await addUser(s, fx, "v@example.test", "viewer");
    const outsider = await addUser(s, fx, "o@example.test", null);
    const v = await Client.open(viewer.token);
    v.send({ op: "subscribe", id: "a", scope: { kind: "project", id: fx.project.id } });
    await v.next("subscribed");
    const o = await Client.open(outsider.token);
    o.send({ op: "subscribe", id: "b", scope: { kind: "project", id: fx.project.id } });
    expect(await o.next("error")).toEqual({ op: "error", id: "b", error: { code: "forbidden" } });
    v.close();
    o.close();
  });

  it("closes subscriptions of a removed member (F-04 AC-4)", async () => {
    const member = await addUser(s, fx, "m@example.test", "member");
    const c = await Client.open(member.token);
    c.send({ op: "subscribe", id: "p", scope: { kind: "project", id: fx.project.id } });
    await c.next("subscribed");
    await api(s, fx.owner.token).delete(`/teams/${fx.team.id}/members/${member.user.id}`);
    const err = await c.next("error");
    expect(err).toMatchObject({ id: "p", error: { code: "forbidden" } });
    await createTask(s, fx.owner.token, fx.project.id);
    await new Promise((r) => setTimeout(r, 50));
    expect(c.events("p")).toHaveLength(0);
    c.close();
  });

  it("shares presence among subscribers of a scope", async () => {
    const a = await Client.open(fx.owner.token);
    a.send({ op: "subscribe", id: "x", scope: { kind: "project", id: fx.project.id } });
    await a.next("subscribed");
    await a.next("presence");
    a.send({ op: "presence", location: { kind: "task", id: "tsk_1" } });
    const p = await a.next("presence", (m) => m.users.length === 1);
    expect(p.users[0]).toMatchObject({ userId: fx.owner.user.id, location: { kind: "task", id: "tsk_1" } });
    a.close();
  });
});
