import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { API_VERSION } from "@pactui/protocol";
import { buildCli, checkServerCompat, versionString } from "./cli.js";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "pactui-cli-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pactui CLI", () => {
  it("prints the version with the API version", async () => {
    let printed = "";
    const cli = buildCli().exitOverride().configureOutput({ writeOut: (s) => (printed += s) });
    await expect(cli.parseAsync(["node", "pactui", "--version"])).rejects.toMatchObject({ code: "commander.version" });
    expect(printed.trim()).toBe(versionString());
    expect(printed).toContain(`api v${API_VERSION}`);
  });

  it("pairs with a code, saves the config, and edits allowed roots", async () => {
    const lines: string[] = [];
    const file = path.join(dir, "runner.json");
    const calls: string[] = [];
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.endsWith("/status")) return new Response(JSON.stringify({ apiVersion: API_VERSION }));
      expect(JSON.parse(String(init?.body))).toMatchObject({ code: "ABCD-EFGH", name: "box" });
      return new Response(JSON.stringify({ runnerId: "rnr_X", teamId: "team_Y", token: "pact_r_secret" }), { status: 201 });
    }) as typeof fetch;
    const cli = () => buildCli({ out: (l) => lines.push(l), fetch: fakeFetch, configFile: () => file });
    await cli().parseAsync(["node", "pactui", "runner", "pair", "--url", "http://srv:7300/", "--code", "ABCD-EFGH", "--name", "box"]);
    expect(calls).toEqual(["GET http://srv:7300/api/v1/status", "POST http://srv:7300/api/v1/runners/pair"]);
    const saved = JSON.parse(readFileSync(file, "utf8"));
    expect(saved).toMatchObject({ url: "http://srv:7300", runnerId: "rnr_X", token: "pact_r_secret" });
    expect(saved.environments.local.allowedRoots).toEqual([os.homedir()]);

    await cli().parseAsync(["node", "pactui", "runner", "roots", "add", dir]);
    await cli().parseAsync(["node", "pactui", "runner", "roots", "remove", os.homedir()]);
    expect(JSON.parse(readFileSync(file, "utf8")).environments.local.allowedRoots).toEqual([path.resolve(dir)]);
  });

  it("keeps acp as a stub", async () => {
    const lines: string[] = [];
    await buildCli((l) => lines.push(l)).parseAsync(["node", "pactui", "acp", "--project", "prj_x"]);
    expect(lines).toEqual(["pactui acp: not implemented yet (M3)"]);
  });

  it("checks API compatibility", () => {
    expect(checkServerCompat({ apiVersion: API_VERSION })).toBeNull();
    expect(checkServerCompat({ apiVersion: String(Number(API_VERSION) + 1) })).toMatch(/upgrade pactui/);
  });
});
