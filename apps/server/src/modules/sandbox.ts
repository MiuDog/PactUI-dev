/**
 * Runs the server code of uploaded modules (spec/05 §2 `entry`, §3 `onAction`; D-0029 follow-up:
 * option A). Each module version gets its own `worker_threads` Worker; inside it the module's code
 * runs in a fresh `vm` context that has no `require`, `process`, timers, file system or network.
 * The only way out is the Harness API, which is proxied to the server as JSON strings so no object
 * from the outer realm ever reaches module code.
 *
 * Module code is a CommonJS-style script:
 *
 *   module.exports = {
 *     actions: { create_card: async (input, ctx) => { ... } },
 *     on: { "dispatch.started": async (event, ctx) => { ... } },
 *   };
 *
 * Every hook call has a deadline (10 s by default, spec/05 §3; actions that use the LLM get
 * LLM_ACTION_TIMEOUT_MS); a call that misses it terminates the worker, and the next call starts a
 * new one.
 */
import { Worker } from "node:worker_threads";

/** Deadline of an action that declares `requiresCore: ["llm"]` (W5-B): room for a few LLM calls. */
export const LLM_ACTION_TIMEOUT_MS = 180_000;

/** Harness API methods a module may call; the server checks each call against the module's grants. */
export const HARNESS_METHODS = [
  "records.list",
  "records.get",
  "records.find",
  "records.create",
  "records.update",
  "records.setState",
  "records.archive",
  "dispatch.create",
  "dispatch.update",
  "dispatch.cancel",
  "dispatch.get",
  "util.rankBetween",
  "llm.complete",
] as const;
export type HarnessMethod = (typeof HARNESS_METHODS)[number];

/** Serves Harness API calls of one hook invocation. */
export type HarnessApi = (method: HarnessMethod, args: unknown[]) => Promise<unknown>;

export class SandboxError extends Error {
  constructor(
    readonly code: "hook_timeout" | "hook_failed" | "no_handler" | "load_failed",
    message: string,
  ) {
    super(message);
  }
}

/* The worker: builds the vm context, loads the module, runs hooks. Plain JS, evaluated as a string. */
const BOOT = String.raw`
const { parentPort, workerData } = require("node:worker_threads");
const vm = require("node:vm");
const waiting = new Map();
let nextCall = 0;

// Outer-realm bridge: takes and gives strings only.
function bridge(invocation, method, argsJson, done) {
  const id = ++nextCall;
  waiting.set(id, done);
  parentPort.postMessage({ kind: "call", id, invocation, method, args: argsJson });
}

const context = vm.createContext(Object.create(null), {
  name: workerData.filename,
  codeGeneration: { strings: false, wasm: false },
  microtaskMode: undefined,
});
// Built inside the context so every object module code sees belongs to the context's realm.
const prelude = new vm.Script(
  "(function (bridge, methods) {" +
  "  'use strict';" +
  "  const module = { exports: {} };" +
  "  globalThis.module = module; globalThis.exports = module.exports;" +
  "  const lines = [];" +
  "  globalThis.console = { log: (...a) => lines.push(a.map(String).join(' ')), warn: (...a) => lines.push(a.map(String).join(' ')), error: (...a) => lines.push(a.map(String).join(' ')) };" +
  "  function makeCtx(invocation, info) {" +
  "    const ctx = JSON.parse(info);" +
  "    for (const m of methods) {" +
  "      const [ns, fn] = m.split('.');" +
  "      ctx[ns] = ctx[ns] || {};" +
  "      ctx[ns][fn] = (...args) => new Promise((resolve, reject) => {" +
  "        bridge(invocation, m, JSON.stringify(args === undefined ? [] : args), (ok, text) => {" +
  "          const v = text === undefined ? undefined : JSON.parse(text);" +
  "          if (ok) resolve(v); else { const e = new Error(v.message); e.code = v.code; e.details = v.details; reject(e); }" +
  "        });" +
  "      });" +
  "    }" +
  "    return ctx;" +
  "  }" +
  "  return function run(kind, name, argJson, invocation, info, finish) {" +
  "    const exp = module.exports || {};" +
  "    let fn;" +
  "    if (kind === 'action') fn = exp.actions && Object.prototype.hasOwnProperty.call(exp.actions, name) ? exp.actions[name] : (typeof exp.onAction === 'function' ? (input, c) => exp.onAction(name, input, c) : undefined);" +
  "    else if (kind === 'event') fn = exp.on && Object.prototype.hasOwnProperty.call(exp.on, name) ? exp.on[name] : undefined;" +
  "    else if (kind === 'describe') { finish(true, JSON.stringify({ actions: Object.keys(exp.actions || {}), on: Object.keys(exp.on || {}), onAction: typeof exp.onAction === 'function' })); return; }" +
  "    if (typeof fn !== 'function') { finish(false, JSON.stringify({ code: 'no_handler', message: 'no handler for ' + name })); return; }" +
  "    Promise.resolve().then(() => fn(JSON.parse(argJson), makeCtx(invocation, info))).then(" +
  "      (r) => finish(true, r === undefined ? undefined : JSON.stringify(r))," +
  "      (e) => finish(false, JSON.stringify({ code: (e && e.code) || 'hook_failed', message: String((e && e.message) || e), details: e && e.details })));" +
  "  };" +
  "})",
  { filename: "pactui:prelude" },
);
const run = prelude.runInContext(context)(bridge, workerData.methods);
// Nothing outer-realm stays reachable from the module's global object.
try {
  new vm.Script(workerData.code, { filename: workerData.filename }).runInContext(context, { timeout: 2000 });
  parentPort.postMessage({ kind: "loaded" });
} catch (err) {
  parentPort.postMessage({ kind: "load_failed", message: String((err && err.message) || err) });
}

parentPort.on("message", (m) => {
  if (m.kind === "reply") {
    const done = waiting.get(m.id);
    waiting.delete(m.id);
    if (done) done(m.ok, m.value);
    return;
  }
  if (m.kind === "run") {
    try {
      run(m.hook, m.name, m.arg, m.invocation, m.info, (ok, text) => parentPort.postMessage({ kind: "result", invocation: m.invocation, ok, value: text }));
    } catch (err) {
      parentPort.postMessage({ kind: "result", invocation: m.invocation, ok: false, value: JSON.stringify({ code: "hook_failed", message: String((err && err.message) || err) }) });
    }
  }
});
`;

interface Pending {
  api: HarnessApi;
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  timer: NodeJS.Timeout;
}

/** One loaded module version. */
class ModuleWorker {
  private worker: Worker;
  private ready: Promise<void>;
  private pending = new Map<number, Pending>();
  private nextInvocation = 0;
  dead = false;
  described: { actions: string[]; on: string[]; onAction: boolean } | null = null;

  constructor(code: string, filename: string) {
    this.worker = new Worker(BOOT, {
      eval: true,
      workerData: { code, filename, methods: HARNESS_METHODS },
      env: {},
      argv: [],
      execArgv: [],
      stdout: true,
      stderr: true,
      resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 4 },
    });
    this.worker.stdout.resume();
    this.worker.stderr.resume();
    this.ready = new Promise((resolve, reject) => {
      const onMsg = (m: { kind: string; message?: string }) => {
        if (m.kind === "loaded") {
          this.worker.off("message", onMsg);
          resolve();
        } else if (m.kind === "load_failed") {
          this.worker.off("message", onMsg);
          reject(new SandboxError("load_failed", m.message ?? "module code failed to load"));
        }
      };
      this.worker.on("message", onMsg);
      this.worker.once("error", (err) => reject(new SandboxError("load_failed", err.message)));
    });
    this.ready.catch(() => this.kill());
    this.worker.on("message", (m) => void this.onMessage(m));
    this.worker.on("error", (err) => this.failAll(new SandboxError("hook_failed", err.message)));
    this.worker.on("exit", () => {
      this.dead = true;
      this.failAll(new SandboxError("hook_failed", "the module worker stopped"));
    });
  }

  private failAll(err: Error) {
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
      this.pending.delete(id);
    }
  }

  private async onMessage(m: { kind: string; id?: number; invocation?: number; method?: string; args?: string; ok?: boolean; value?: string }) {
    if (m.kind === "call") {
      const p = this.pending.get(m.invocation!);
      const reply = (ok: boolean, value: unknown) => {
        if (!this.dead) this.worker.postMessage({ kind: "reply", id: m.id, ok, value: value === undefined ? undefined : JSON.stringify(value) });
      };
      if (!p) return reply(false, { code: "hook_failed", message: "the hook call has ended" });
      if (!(HARNESS_METHODS as readonly string[]).includes(m.method!)) return reply(false, { code: "validation_failed", message: `unknown method ${m.method}` });
      try {
        const args = JSON.parse(m.args ?? "[]") as unknown[];
        reply(true, await p.api(m.method as HarnessMethod, Array.isArray(args) ? args : []));
      } catch (err) {
        const e = err as { code?: string; message?: string; details?: unknown };
        reply(false, { code: e.code ?? "hook_failed", message: e.message ?? String(err), ...(e.details ? { details: e.details } : {}) });
      }
      return;
    }
    if (m.kind === "result") {
      const p = this.pending.get(m.invocation!);
      if (!p) return;
      this.pending.delete(m.invocation!);
      clearTimeout(p.timer);
      const value = m.value === undefined ? undefined : JSON.parse(m.value);
      if (m.ok) p.resolve(value);
      else {
        const v = value as { code?: string; message?: string; details?: unknown };
        const err = Object.assign(new Error(v?.message ?? "hook failed"), { code: v?.code ?? "hook_failed", details: v?.details });
        p.reject(err);
      }
    }
  }

  async run(hook: "action" | "event" | "describe", name: string, arg: unknown, info: unknown, api: HarnessApi, timeoutMs: number): Promise<unknown> {
    await this.ready;
    if (this.dead) throw new SandboxError("hook_failed", "the module worker stopped");
    const invocation = ++this.nextInvocation;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(invocation);
        reject(new SandboxError("hook_timeout", `${name} did not finish within ${timeoutMs} ms`));
        this.kill();
      }, timeoutMs);
      this.pending.set(invocation, { api, resolve, reject, timer });
      this.worker.postMessage({ kind: "run", hook, name, arg: JSON.stringify(arg ?? null), invocation, info: JSON.stringify(info ?? {}) });
    });
  }

  kill() {
    this.dead = true;
    void this.worker.terminate();
  }
}

export class ModuleSandbox {
  private workers = new Map<string, ModuleWorker>();

  constructor(
    /** Loads the code of a module version (its harness entry); null = the module has none. */
    private readonly loadCode: (moduleId: string, version: number) => Promise<{ code: string; filename: string } | null>,
    readonly timeoutMs = 10_000,
  ) {}

  private async worker(moduleId: string, version: number): Promise<ModuleWorker | null> {
    const key = `${moduleId}@${version}`;
    const existing = this.workers.get(key);
    if (existing && !existing.dead) return existing;
    const src = await this.loadCode(moduleId, version);
    if (!src) return null;
    const w = new ModuleWorker(src.code, src.filename);
    this.workers.set(key, w);
    return w;
  }

  async has(moduleId: string, version: number): Promise<boolean> {
    return (await this.loadCode(moduleId, version)) !== null;
  }

  /** Exported hook names, cached per worker. */
  async describe(moduleId: string, version: number): Promise<{ actions: string[]; on: string[]; onAction: boolean } | null> {
    const w = await this.worker(moduleId, version);
    if (!w) return null;
    if (!w.described) w.described = (await w.run("describe", "", null, {}, async () => undefined, this.timeoutMs)) as ModuleWorker["described"];
    return w.described;
  }

  async action(moduleId: string, version: number, name: string, input: unknown, info: unknown, api: HarnessApi, timeoutMs = this.timeoutMs): Promise<unknown> {
    const w = await this.worker(moduleId, version);
    if (!w) throw new SandboxError("no_handler", `${moduleId} has no server code`);
    return w.run("action", name, input, info, api, timeoutMs);
  }

  async event(moduleId: string, version: number, type: string, event: unknown, info: unknown, api: HarnessApi): Promise<unknown> {
    const w = await this.worker(moduleId, version);
    if (!w) throw new SandboxError("no_handler", `${moduleId} has no server code`);
    return w.run("event", type, event, info, api, this.timeoutMs);
  }

  close() {
    for (const w of this.workers.values()) w.kill();
    this.workers.clear();
  }
}
