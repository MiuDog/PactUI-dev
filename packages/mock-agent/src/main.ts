/**
 * pactui-mock-agent: scripted ACP agent over stdio (newline-delimited JSON-RPC).
 * Script: PACTUI_MOCK_SCRIPT_JSON (inline JSON) or PACTUI_MOCK_SCRIPT (path), else the built-in default.
 * Diagnostics go to stderr (stdout is the ACP channel).
 */
import { readFileSync } from "node:fs";
import { Readable, Writable } from "node:stream";
import { ndJsonStream } from "@agentclientprotocol/sdk";
import { createMockAgent, loadScript } from "./agent.js";

const log = (msg: string) => process.stderr.write(`[pactui-mock-agent] ${msg}\n`);
const script = loadScript(process.env, (p) => readFileSync(p, "utf8"));
const stream = ndJsonStream(Writable.toWeb(process.stdout) as WritableStream<Uint8Array>, Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>);
const conn = createMockAgent(script, log).connect(stream);
log(`ready (${script.steps.length} steps)`);
await conn.closed;
process.exit(0);
