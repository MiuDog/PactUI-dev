/** The sandbox for uploaded module code (spec/05 §2 `entry`): no Node APIs, deadlines, string-only bridge. */
import { afterEach, describe, expect, it } from "vitest";
import { ModuleSandbox, type HarnessApi } from "../src/modules/sandbox.js";

let box: ModuleSandbox | null = null;
afterEach(() => box?.close());

const load = (code: string, timeoutMs = 2000) => {
  box = new ModuleSandbox(async () => ({ code, filename: "test.js" }), timeoutMs);
  return box;
};
const noApi: HarnessApi = async () => undefined;

describe("module sandbox", () => {
  it("module code has no require, process, timers, eval or outer-realm objects", async () => {
    const b = load(`module.exports = { actions: { probe: async (input, ctx) => ({
      require: typeof require, process: typeof process, setTimeout: typeof setTimeout, fetch: typeof fetch,
      eval: (() => { try { return eval("1"); } catch (e) { return "blocked"; } })(),
      escape: (() => { try { return ctx.records.list.constructor("return typeof process")(); } catch (e) { return "blocked"; } })(),
      input,
    }) } };`);
    const r = (await b.action("m", 1, "probe", { a: 1 }, {}, noApi)) as Record<string, unknown>;
    expect(r).toEqual({ require: "undefined", process: "undefined", setTimeout: "undefined", fetch: "undefined", eval: "blocked", escape: "blocked", input: { a: 1 } });
  });

  it("calls the Harness API as JSON and passes API errors back with their code", async () => {
    const b = load(`module.exports = { actions: {
      ok: async (i, ctx) => ctx.records.get(i.id),
      denied: async (i, ctx) => ctx.dispatch.create({ prompt: "x" }),
    } };`);
    const api: HarnessApi = async (method, args) => {
      if (method === "dispatch.create") throw Object.assign(new Error("not granted"), { code: "capability_not_granted" });
      return { method, args };
    };
    expect(await b.action("m", 1, "ok", { id: "rec_1" }, {}, api)).toEqual({ method: "records.get", args: ["rec_1"] });
    await expect(b.action("m", 1, "denied", {}, {}, api)).rejects.toMatchObject({ code: "capability_not_granted" });
    await expect(b.action("m", 1, "missing", {}, {}, api)).rejects.toMatchObject({ code: "no_handler" });
  });

  it("a hook that misses its deadline is stopped and the next call gets a fresh worker", async () => {
    const b = load(`let n = 0; module.exports = { actions: { spin: async () => { for (;;) {} }, count: async () => ++n } };`, 500);
    expect(await b.action("m", 1, "count", {}, {}, noApi)).toBe(1);
    await expect(b.action("m", 1, "spin", {}, {}, noApi)).rejects.toMatchObject({ code: "hook_timeout" });
    expect(await b.action("m", 1, "count", {}, {}, noApi)).toBe(1);
  });

  it("code that fails to load reports load_failed", async () => {
    const b = load(`throw new Error("boom")`);
    await expect(b.action("m", 1, "x", {}, {}, noApi)).rejects.toMatchObject({ code: "load_failed" });
  });
});
