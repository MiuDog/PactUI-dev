import { describe, expect, it } from "vitest";
import { API_VERSION } from "@pactui/protocol";
import { buildCli, checkServerCompat, versionString } from "./cli.js";

describe("pactui CLI skeleton", () => {
  it("prints the version with the API version", async () => {
    let printed = "";
    const cli = buildCli().exitOverride().configureOutput({ writeOut: (s) => (printed += s) });
    await expect(cli.parseAsync(["node", "pactui", "--version"])).rejects.toMatchObject({ code: "commander.version" });
    expect(printed.trim()).toBe(versionString());
    expect(printed).toContain(`api v${API_VERSION}`);
  });

  it("stubs runner pair and acp", async () => {
    const lines: string[] = [];
    await buildCli((l) => lines.push(l)).parseAsync(["node", "pactui", "runner", "pair", "--server", "http://x", "--code", "123"]);
    await buildCli((l) => lines.push(l)).parseAsync(["node", "pactui", "acp", "--project", "prj_x"]);
    expect(lines).toEqual(["pactui runner pair: not implemented yet (M2)", "pactui acp: not implemented yet (M2)"]);
  });

  it("checks API compatibility", () => {
    expect(checkServerCompat({ apiVersion: API_VERSION })).toBeNull();
    expect(checkServerCompat({ apiVersion: String(Number(API_VERSION) + 1) })).toMatch(/upgrade pactui/);
  });
});
