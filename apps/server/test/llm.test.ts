/**
 * W5-B: LLM completion on the server. REST against an endpoint or the workspace's core LLM, and
 * `ctx.llm.complete` in uploaded module code (needs `llm:invoke` and an action that declares
 * `requiresCore: ["llm"]`; such actions run outside the write transaction).
 */
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { pack } from "@pactui/runner/module-kit";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { api, createTask, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

/* ---------- a fake provider: Anthropic, OpenAI-style and Ollama shapes ---------- */

let provider: Server;
let providerUrl: string;
let delayMs = 0;
const seen: { path: string; headers: IncomingMessage["headers"]; body: Record<string, unknown> }[] = [];

beforeAll(async () => {
  provider = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      seen.push({ path: req.url ?? "", headers: req.headers, body });
      const last = (body.messages as { content: string }[] | undefined)?.at(-1)?.content ?? "";
      const send = (status: number, json: unknown) => setTimeout(() => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(json)), delayMs);
      if (last === "fail") return send(500, { error: "secret provider detail" });
      if (req.url === "/v1/messages") return send(200, { content: [{ type: "text", text: `claude:${last}` }], stop_reason: "end_turn", usage: { input_tokens: 3, output_tokens: 2 } });
      if (req.url === "/chat/completions") return send(200, { choices: [{ message: { content: `gpt:${last}` }, finish_reason: "stop" }], usage: { prompt_tokens: 4, completion_tokens: 5 } });
      if (req.url === "/api/chat") return send(200, { message: { content: `llama:${last}` }, done_reason: "stop", prompt_eval_count: 6, eval_count: 7 });
      send(404, {});
    });
  });
  await new Promise<void>((r) => provider.listen(0, "127.0.0.1", r));
  providerUrl = `http://127.0.0.1:${(provider.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => provider.close(() => r())));

let s: TestServer;
let fx: Fixture;
const owner = () => api(s, fx.owner.token);
const W = () => fx.team.id;

beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
  seen.length = 0;
  delayMs = 0;
  process.env.PACTUI_SECRET_TEST_LLM_KEY = "sk-test-value";
});
afterEach(async () => {
  await s.close();
  delete process.env.PACTUI_SECRET_TEST_LLM_KEY;
});

async function endpoint(provider: string, extra: Record<string, unknown> = {}) {
  const r = await owner().post(`/workspaces/${W()}/llm-endpoints`, { name: provider, provider, model: "m-1", baseUrl: providerUrl, ...extra });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}
async function setCoreLlm(id: string) {
  const r = await owner().put(`/workspaces/${W()}/core`, { llmEndpointId: id, agentSourceIds: [], defaultEnvironmentId: null });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
}

describe("LLM completion (REST)", () => {
  it("calls each provider shape on the server and never returns the key", async () => {
    const anthropic = await endpoint("anthropic", { keyRef: "secret:TEST_LLM_KEY" });
    const r1 = await owner().post(`/llm-endpoints/${anthropic}/complete`, { system: "be brief", messages: [{ role: "user", content: "hi" }], maxTokens: 50 });
    expect(r1.status, JSON.stringify(r1.body)).toBe(200);
    expect(r1.body).toMatchObject({ text: "claude:hi", stopReason: "end_turn", usage: { inputTokens: 3, outputTokens: 2 }, endpointId: anthropic, provider: "anthropic", model: "m-1" });
    expect(seen[0]!.headers["x-api-key"]).toBe("sk-test-value");
    expect(seen[0]!.body).toMatchObject({ model: "m-1", max_tokens: 50, system: "be brief" });
    expect(JSON.stringify(r1.body)).not.toContain("sk-test-value");

    const openai = await endpoint("openai_compatible", { options: { maxTokens: 77 } });
    const r2 = await owner().post(`/llm-endpoints/${openai}/complete`, { system: "sys", messages: [{ role: "user", content: "yo" }] });
    expect(r2.body).toMatchObject({ text: "gpt:yo", usage: { inputTokens: 4, outputTokens: 5 } });
    expect(seen[1]!.body).toMatchObject({ max_tokens: 77, messages: [{ role: "system", content: "sys" }, { role: "user", content: "yo" }] });

    const ollama = await endpoint("ollama");
    const r3 = await owner().post(`/llm-endpoints/${ollama}/complete`, { messages: [{ role: "user", content: "hey" }] });
    expect(r3.body).toMatchObject({ text: "llama:hey", stopReason: "stop", usage: { inputTokens: 6, outputTokens: 7 } });
    expect(seen[2]!.body).toMatchObject({ stream: false, options: { num_predict: 1024 } });
  });

  it("reports provider failures as llm_failed without the provider's body; a missing key makes no call", async () => {
    const e = await endpoint("openai_compatible");
    const r = await owner().post(`/llm-endpoints/${e}/complete`, { messages: [{ role: "user", content: "fail" }] });
    expect(r.status).toBe(502);
    expect(r.body.error).toMatchObject({ code: "llm_failed", details: { reason: "http_500" } });
    expect(JSON.stringify(r.body)).not.toContain("secret provider detail");

    const noKey = await endpoint("anthropic", { keyRef: "secret:NOT_SET_ANYWHERE" });
    const calls = seen.length;
    const r2 = await owner().post(`/llm-endpoints/${noKey}/complete`, { messages: [{ role: "user", content: "x" }] });
    expect(r2.body.error).toMatchObject({ code: "llm_failed", details: { reason: "key_missing" } });
    expect(seen.length).toBe(calls);
  });

  it("the workspace route uses the core LLM and answers core_missing until one is set", async () => {
    const before = await owner().post(`/workspaces/${W()}/llm/complete`, { messages: [{ role: "user", content: "a" }] });
    expect(before.status).toBe(422);
    expect(before.body.error).toMatchObject({ code: "core_missing", details: { missing: ["llm"] } });
    await setCoreLlm(await endpoint("ollama"));
    const r = await owner().post(`/workspaces/${W()}/llm/complete`, { messages: [{ role: "user", content: "a" }] });
    expect(r.body.text).toBe("llama:a");
    expect((await owner().post(`/workspaces/${W()}/llm/complete`, { messages: [] })).status).toBe(400);
  });
});

/* ---------- module code ---------- */

const MANIFEST = {
  specVersion: 2,
  id: "test.writer",
  version: 1,
  name: "Writer",
  author: { kind: "user", name: "t" },
  collections: [{ name: "note", scope: "project", schema: { type: "object", required: ["text"], properties: { text: { type: "string" } } } }],
  actions: [
    { name: "draft", exposeTo: ["ui", "api"], effect: "write_internal", requiresCore: ["llm"], inputSchema: { type: "object", required: ["topic"], properties: { topic: { type: "string" } } } },
    { name: "plain", exposeTo: ["ui", "api"], effect: "write_internal", inputSchema: { type: "object" } },
  ],
  capabilities: ["llm:invoke"],
  harness: [{ layer: "command", entry: "server.js" }],
};
const CODE = `module.exports = { actions: {
  async draft(input, ctx) {
    const r = await ctx.llm.complete({ system: "write", messages: [{ role: "user", content: input.topic }] });
    const rec = await ctx.records.create("note", { text: r.text });
    return { text: r.text, recordId: rec.id, usage: r.usage };
  },
  async plain(input, ctx) { return ctx.llm.complete({ messages: [{ role: "user", content: "x" }] }); },
} };`;

async function installWriter(caps: string[]) {
  const packed = pack({ "pactui.module.json": JSON.stringify(MANIFEST), "server.js": CODE });
  expect(packed.issues).toEqual([]);
  expect((await owner().post("/modules", { packageBase64: packed.bytes!.toString("base64") })).status).toBe(201);
  expect((await owner().post(`/workspaces/${W()}/modules`, { moduleId: "test.writer", grantedCapabilities: caps })).status).toBe(201);
  expect((await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "test.writer" })).status).toBe(201);
}
const invoke = (name: string, input: unknown) => owner().post(`/actions/test.writer.${name}/invoke`, { scope: { kind: "project", id: fx.project.id }, input });

describe("ctx.llm.complete", () => {
  it("works in an action that declares requiresCore llm, writes records, and holds no write lock while waiting", async () => {
    await setCoreLlm(await endpoint("openai_compatible"));
    await installWriter(["llm:invoke"]);
    delayMs = 400;
    const started = Date.now();
    const pending = invoke("draft", { topic: "boats" });
    await new Promise((r) => setTimeout(r, 100));
    // a write in the same workspace finishes while the model is still answering
    await createTask(s, fx.owner.token, fx.project.id, { title: "meanwhile" });
    expect(Date.now() - started).toBeLessThan(400);
    const r = await pending;
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.result).toMatchObject({ text: "gpt:boats", usage: { inputTokens: 4, outputTokens: 5 } });
    expect(r.body.events.length).toBe(2); // record.created + action.invoked
    const notes = await owner().get(`/collections/${encodeURIComponent("test.writer:note")}/records?workspaceId=${W()}&scopeId=${fx.project.id}`);
    expect(notes.body.items.map((n: { data: { text: string } }) => n.data.text)).toEqual(["gpt:boats"]);
  });

  it("is refused without llm:invoke, outside requiresCore llm actions, and without a core LLM", async () => {
    await installWriter([]);
    const noCore = await invoke("draft", { topic: "x" });
    expect(noCore.body.error).toMatchObject({ code: "core_missing" });
    await setCoreLlm(await endpoint("ollama"));
    const noCap = await invoke("draft", { topic: "x" });
    expect(noCap.body.error).toMatchObject({ code: "capability_not_granted", details: { capability: "llm:invoke" } });
    expect((await owner().patch(`/workspaces/${W()}/modules/test.writer`, { grantedCapabilities: ["llm:invoke"] })).status).toBe(200);
    const plain = await invoke("plain", {});
    expect(plain.body.error).toMatchObject({ code: "validation_failed", details: { reason: "llm_action_only" } });
    expect((await invoke("draft", { topic: "ok" })).body.result.text).toBe("llama:ok");
  });
});
