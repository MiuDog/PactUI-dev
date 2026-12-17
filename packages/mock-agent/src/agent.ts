import { randomUUID } from "node:crypto";
import path from "node:path";
import { PROTOCOL_VERSION, agent, type AgentApp, type AgentContext, type McpServer, type PlanEntry, type StopReason } from "@agentclientprotocol/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

/* ---------------- script format ---------------- */

export type MockStep =
  | { type: "message"; text: string; chunks?: number }
  | { type: "thought"; text: string }
  | { type: "plan"; entries: PlanEntry[] }
  | { type: "delay"; ms: number }
  /** Call a tool on the PactUI MCP server passed in session/new. Result is stored as `last`. */
  | { type: "mcp"; tool: string; args?: Record<string, unknown> }
  /** Ask permission for a tool call; on allow the following steps run inside that tool call. */
  | { type: "permission"; title: string; kind?: "execute" | "edit" | "read" | "other"; rawInput?: unknown; onReject?: "stop" | "continue" }
  /** Finish the open tool call (completed). */
  | { type: "tool_done"; output?: string }
  | { type: "write"; path: string; content: string }
  | { type: "read"; path: string }
  /** pactui_update_task on the task from pactui_get_context (skipped when there is none). */
  | { type: "update_task"; status?: string; note?: string }
  | { type: "terminal"; command: string; args?: string[] }
  /** Send one recorded `session/update` verbatim (ACP record/replay tests, F-19 AC-5). */
  | { type: "raw"; update: Record<string, unknown> };

export interface MockScript {
  steps: MockStep[];
}

/** Default behaviour (spec/08 §3 demo): stream, plan, MCP context, a permissioned step that writes a file, task → in_review. */
export const DEFAULT_SCRIPT: MockScript = {
  steps: [
    { type: "thought", text: "先讀取專案上下文，再決定要做什麼。" },
    { type: "message", text: "好的，我來處理這個任務。", chunks: 3 },
    {
      type: "plan",
      entries: [
        { content: "讀取 PactUI 上下文", priority: "high", status: "in_progress" },
        { content: "執行測試並寫入結果", priority: "medium", status: "pending" },
        { content: "將任務送審", priority: "low", status: "pending" },
      ],
    },
    { type: "mcp", tool: "pactui_get_context" },
    { type: "permission", title: "執行 npm test", kind: "execute", rawInput: { command: "npm test" }, onReject: "stop" },
    { type: "write", path: "pactui-mock-result.md", content: "# 模擬 agent 的結果\n\n- 測試：通過（模擬）\n" },
    { type: "tool_done", output: "1 passing (mock)" },
    {
      type: "plan",
      entries: [
        { content: "讀取 PactUI 上下文", priority: "high", status: "completed" },
        { content: "執行測試並寫入結果", priority: "medium", status: "completed" },
        { content: "將任務送審", priority: "low", status: "in_progress" },
      ],
    },
    { type: "update_task", status: "in_review", note: "模擬 agent 已完成，請審查 pactui-mock-result.md。" },
    { type: "message", text: "完成了：結果寫在 pactui-mock-result.md，任務已送審。" },
  ],
};

export function loadScript(env: NodeJS.ProcessEnv = process.env, readFile?: (p: string) => string): MockScript {
  if (env.PACTUI_MOCK_SCRIPT_JSON) return JSON.parse(env.PACTUI_MOCK_SCRIPT_JSON) as MockScript;
  if (env.PACTUI_MOCK_SCRIPT && readFile) return JSON.parse(readFile(env.PACTUI_MOCK_SCRIPT)) as MockScript;
  return DEFAULT_SCRIPT;
}

/* ---------------- agent ---------------- */

interface SessionState {
  id: string;
  cwd: string;
  mcp: McpServer[];
  client: Client | null;
  abort: AbortController | null;
  turn: number;
}

class Cancelled extends Error {}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(new Cancelled());
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new Cancelled())), { once: true });
  });

function splitText(text: string, n: number): string[] {
  if (n <= 1 || text.length < n) return [text];
  const size = Math.ceil(text.length / n);
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}

function textOf(result: unknown): string {
  const content = (result as { content?: { type: string; text?: string }[] }).content ?? [];
  return content.map((c) => (c.type === "text" ? (c.text ?? "") : "")).join("");
}

/** Builds the scripted ACP agent. Usable over stdio (bin) or connected in-process in tests. */
export function createMockAgent(script: MockScript = DEFAULT_SCRIPT, log: (msg: string) => void = () => {}): AgentApp {
  const sessions = new Map<string, SessionState>();

  async function mcpClient(s: SessionState): Promise<Client | null> {
    if (s.client) return s.client;
    const server = s.mcp.find((m) => "type" in m && m.type === "http" && m.name === "pactui") ?? s.mcp.find((m) => "type" in m && m.type === "http");
    if (!server || !("url" in server)) return null;
    const headers = Object.fromEntries(((server as { headers?: { name: string; value: string }[] }).headers ?? []).map((h) => [h.name, h.value]));
    const c = new Client({ name: "pactui-mock-agent", version: "0.0.0" });
    await c.connect(new StreamableHTTPClientTransport(new URL(server.url), { requestInit: { headers } }));
    s.client = c;
    return c;
  }

  async function runTurn(s: SessionState, client: AgentContext, signal: AbortSignal): Promise<StopReason> {
    s.turn++;
    const update = (u: Record<string, unknown>) => client.notify("session/update", { sessionId: s.id, update: u as never });
    let taskId: string | null = null;
    let openTool: string | null = null;
    let toolCount = 0;

    for (const step of script.steps) {
      if (signal.aborted) throw new Cancelled();
      switch (step.type) {
        case "message":
          for (const part of splitText(step.text, step.chunks ?? 2)) {
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: part } });
            await sleep(5, signal);
          }
          break;
        case "thought":
          await update({ sessionUpdate: "agent_thought_chunk", content: { type: "text", text: step.text } });
          break;
        case "plan":
          await update({ sessionUpdate: "plan", entries: step.entries });
          break;
        case "raw":
          await update(step.update);
          break;
        case "delay":
          await sleep(step.ms, signal);
          break;
        case "mcp": {
          const c = await mcpClient(s);
          if (!c) {
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `（沒有可用的 MCP server，略過 ${step.tool}）` } });
            break;
          }
          const id = `mcp-${s.turn}-${++toolCount}`;
          await update({ sessionUpdate: "tool_call", toolCallId: id, title: `MCP ${step.tool}`, kind: "fetch", status: "in_progress", rawInput: step.args ?? {} });
          const res = await c.callTool({ name: step.tool, arguments: step.args ?? {} });
          const text = textOf(res);
          if (step.tool === "pactui_get_context" && !res.isError) {
            try {
              taskId = (JSON.parse(text) as { task?: { id?: string } | null }).task?.id ?? null;
            } catch {
              taskId = null;
            }
          }
          await update({ sessionUpdate: "tool_call_update", toolCallId: id, status: res.isError ? "failed" : "completed", rawOutput: { text: text.slice(0, 4000) } });
          break;
        }
        case "permission": {
          const id = `tool-${s.turn}-${++toolCount}`;
          await update({ sessionUpdate: "tool_call", toolCallId: id, title: step.title, kind: step.kind ?? "execute", status: "pending", rawInput: step.rawInput ?? {} });
          const res = await client.request("session/request_permission", {
            sessionId: s.id,
            toolCall: { toolCallId: id, title: step.title, kind: step.kind ?? "execute", rawInput: step.rawInput ?? {} },
            options: [
              { optionId: "allow", name: "允許一次", kind: "allow_once" },
              { optionId: "always", name: "總是允許", kind: "allow_always" },
              { optionId: "reject", name: "拒絕", kind: "reject_once" },
            ],
          });
          if (res.outcome.outcome === "cancelled") throw new Cancelled();
          if (res.outcome.optionId === "reject") {
            await update({ sessionUpdate: "tool_call_update", toolCallId: id, status: "failed", rawOutput: { rejected: true } });
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `使用者拒絕了「${step.title}」，我先停在這裡。` } });
            if ((step.onReject ?? "stop") === "stop") return "end_turn";
            break;
          }
          openTool = id;
          await update({ sessionUpdate: "tool_call_update", toolCallId: id, status: "in_progress" });
          break;
        }
        case "tool_done":
          if (openTool) {
            await update({ sessionUpdate: "tool_call_update", toolCallId: openTool, status: "completed", rawOutput: { output: step.output ?? "" } });
            openTool = null;
          }
          break;
        case "write": {
          const p = path.isAbsolute(step.path) ? step.path : path.join(s.cwd, step.path);
          try {
            await client.request("fs/write_text_file", { sessionId: s.id, path: p, content: step.content });
          } catch (err) {
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `寫入 ${step.path} 失敗：${(err as Error).message}` } });
          }
          break;
        }
        case "read": {
          const p = path.isAbsolute(step.path) ? step.path : path.join(s.cwd, step.path);
          try {
            const r = await client.request("fs/read_text_file", { sessionId: s.id, path: p });
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `讀到 ${r.content.length} 個字元。` } });
          } catch (err) {
            await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `讀取 ${step.path} 失敗：${(err as Error).message}` } });
          }
          break;
        }
        case "update_task": {
          const c = await mcpClient(s);
          if (!c || !taskId) break;
          const id = `mcp-${s.turn}-${++toolCount}`;
          const args = { taskId, ...(step.status ? { status: step.status } : {}), ...(step.note ? { note: step.note } : {}) };
          await update({ sessionUpdate: "tool_call", toolCallId: id, title: "MCP pactui_update_task", kind: "fetch", status: "in_progress", rawInput: args });
          const res = await c.callTool({ name: "pactui_update_task", arguments: args });
          await update({ sessionUpdate: "tool_call_update", toolCallId: id, status: res.isError ? "failed" : "completed", rawOutput: { text: textOf(res).slice(0, 2000) } });
          break;
        }
        case "terminal": {
          const t = await client.createTerminal({ sessionId: s.id, command: step.command, args: step.args ?? [], cwd: s.cwd });
          const exit = await t.waitForExit();
          const out = await t.currentOutput();
          await t.release();
          await update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text: `指令結束（exit ${exit.exitCode ?? "?"}）：${out.output.slice(0, 200)}` } });
          break;
        }
      }
    }
    return "end_turn";
  }

  return agent({ name: "pactui-mock-agent" })
    .onRequest("initialize", () => ({
      protocolVersion: PROTOCOL_VERSION,
      agentCapabilities: { loadSession: false, mcpCapabilities: { http: true, sse: false }, promptCapabilities: { image: false, embeddedContext: true } },
      agentInfo: { name: "pactui-mock-agent", version: "0.0.0" },
      authMethods: [],
    }))
    .onRequest("session/new", ({ params }) => {
      const id = `mock-${randomUUID()}`;
      sessions.set(id, { id, cwd: params.cwd, mcp: params.mcpServers, client: null, abort: null, turn: 0 });
      log(`session ${id} cwd=${params.cwd} mcp=${params.mcpServers.length}`);
      return { sessionId: id };
    })
    .onRequest("session/prompt", async ({ params, client }) => {
      const s = sessions.get(params.sessionId);
      if (!s) throw new Error(`unknown session ${params.sessionId}`);
      const abort = new AbortController();
      s.abort = abort;
      try {
        return { stopReason: await runTurn(s, client, abort.signal) };
      } catch (err) {
        if (err instanceof Cancelled || abort.signal.aborted) return { stopReason: "cancelled" as const };
        log(`turn failed: ${(err as Error).stack ?? err}`);
        throw err;
      } finally {
        s.abort = null;
      }
    })
    .onNotification("session/cancel", ({ params }) => {
      sessions.get(params.sessionId)?.abort?.abort();
    });
}
