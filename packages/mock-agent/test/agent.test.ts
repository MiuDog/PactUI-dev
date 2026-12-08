import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION, client, type SessionNotification } from "@agentclientprotocol/sdk";
import { createMockAgent, DEFAULT_SCRIPT, type MockScript } from "../src/index.js";

function harness(answer: "allow" | "reject" | "hang", script: MockScript = DEFAULT_SCRIPT) {
  const updates: SessionNotification["update"][] = [];
  const writes: { path: string; content: string }[] = [];
  let permissionAsked: (() => void) | null = null;
  const asked = new Promise<void>((r) => (permissionAsked = r));
  const app = client()
    .onNotification("session/update", ({ params }) => void updates.push(params.update))
    .onRequest("session/request_permission", async ({ signal }) => {
      permissionAsked?.();
      if (answer === "hang") {
        await new Promise((r) => signal.addEventListener("abort", r, { once: true }));
        return { outcome: { outcome: "cancelled" } };
      }
      return { outcome: { outcome: "selected", optionId: answer } };
    })
    .onRequest("fs/write_text_file", ({ params }) => {
      writes.push({ path: params.path, content: params.content });
      return {};
    });
  const conn = app.connect(createMockAgent(script));
  return { conn, updates, writes, asked };
}

async function session(conn: ReturnType<typeof harness>["conn"]) {
  await conn.agent.request("initialize", { protocolVersion: PROTOCOL_VERSION, clientCapabilities: { fs: { readTextFile: true, writeTextFile: true } } });
  return (await conn.agent.request("session/new", { cwd: "/work", mcpServers: [] })).sessionId;
}

describe("mock ACP agent", () => {
  it("streams, plans, asks permission and writes a file on allow", async () => {
    const h = harness("allow");
    const sessionId = await session(h.conn);
    const res = await h.conn.agent.request("session/prompt", { sessionId, prompt: [{ type: "text", text: "go" }] });
    expect(res.stopReason).toBe("end_turn");
    const kinds = h.updates.map((u) => u.sessionUpdate);
    expect(kinds).toContain("agent_thought_chunk");
    expect(kinds).toContain("agent_message_chunk");
    expect(kinds).toContain("plan");
    expect(kinds).toContain("tool_call");
    expect(h.writes).toHaveLength(1);
    expect(h.writes[0]!.path.replace(/\\/g, "/")).toBe("/work/pactui-mock-result.md");
    h.conn.close();
  });

  it("stops after a rejection without writing", async () => {
    const h = harness("reject");
    const sessionId = await session(h.conn);
    const res = await h.conn.agent.request("session/prompt", { sessionId, prompt: [{ type: "text", text: "go" }] });
    expect(res.stopReason).toBe("end_turn");
    expect(h.writes).toHaveLength(0);
    const failed = h.updates.find((u) => u.sessionUpdate === "tool_call_update" && u.status === "failed");
    expect(failed).toBeTruthy();
    h.conn.close();
  });

  it("honours session/cancel", async () => {
    const h = harness("hang", { steps: [{ type: "delay", ms: 10_000 }] });
    const sessionId = await session(h.conn);
    const p = h.conn.agent.request("session/prompt", { sessionId, prompt: [{ type: "text", text: "go" }] });
    await new Promise((r) => setTimeout(r, 50));
    await h.conn.agent.notify("session/cancel", { sessionId });
    expect((await p).stopReason).toBe("cancelled");
    h.conn.close();
  });
});
