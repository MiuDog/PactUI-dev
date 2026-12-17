import { beforeAll, describe, expect, it } from "vitest";
import { createMockClient } from "../test/fake/mockClient";
import { SEED_USERS, TEAM_ID } from "../test/fake/seed";
import { LEGACY_DONE_KEY, LEGACY_KEY, llmRequest, markLegacyDone, readLegacy, runImport, toKeyRef, type LegacyWorkspace } from "./legacyMigration";

/** The prototype's three demo workspaces as the browser kept them (spec/09 V-04). */
const PROTOTYPE: { currentId: string; workspaces: (LegacyWorkspace & { sopTaskIds: string[] })[] } = {
  currentId: "ws-dev",
  workspaces: [
    {
      id: "ws-dev",
      name: "個人開發",
      description: "",
      boundToServer: true,
      interfaces: ["pactui.overview", "pactui.sop", "pactui.board", "pactui.chat"],
      core: { llm: { provider: "anthropic", model: "demo-large", baseUrl: "", keyRef: "ANTHROPIC_API_KEY" }, agents: ["claude-agent", "codex-cli"], runtime: "local" },
      sopTaskIds: ["t1", "t2", "t3"],
    },
    {
      id: "ws-client",
      name: "接案：社區志工系統",
      description: "替客戶界定範圍與報價",
      boundToServer: false,
      interfaces: ["pactui.sop", "pactui.chat"],
      core: { llm: { provider: "openai", model: "demo-fast", baseUrl: "", keyRef: "CLIENT_OPENAI_KEY" }, agents: ["codex-cli"], runtime: "remote-runner" },
      sopTaskIds: ["t4"],
    },
    {
      id: "ws-ops",
      name: "例行營運",
      description: "",
      boundToServer: false,
      interfaces: ["pactui.sop", "pactui.memory"],
      core: { llm: { provider: "ollama", model: "llama3.1:8b", baseUrl: "http://localhost:11434", keyRef: "" }, agents: ["ollama-local"], runtime: "local" },
      sopTaskIds: ["t5"],
    },
  ],
};

class MemStorage {
  m = new Map<string, string>();
  getItem = (k: string) => this.m.get(k) ?? null;
  setItem = (k: string, v: string) => void this.m.set(k, v);
  removeItem = (k: string) => void this.m.delete(k);
}

describe("browser prototype import (W7-A)", () => {
  let token: string | null = null;
  const client = createMockClient({ latency: 0, simulate: false, getToken: () => token, rail: { [TEAM_ID]: ["pactui.sop"] } });
  beforeAll(async () => {
    token = (await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password })).token;
  });

  it("maps keys and providers", () => {
    expect(toKeyRef("ANTHROPIC_API_KEY")).toBe("secret:ANTHROPIC_API_KEY");
    expect(toKeyRef("bad name")).toBeNull();
    expect(llmRequest({ ...PROTOTYPE.workspaces[0]!, core: { ...PROTOTYPE.workspaces[0]!.core, llm: { provider: "none", model: "", baseUrl: "", keyRef: "" } } })).toBeNull();
  });

  it("merges the bound workspace, creates the ticked ones, moves no tasks, and never asks again", async () => {
    const storage = new MemStorage();
    storage.setItem(LEGACY_KEY, JSON.stringify(PROTOTYPE));
    const list = readLegacy(storage)!;
    expect(list.map((w) => w.name)).toEqual(["個人開發", "接案：社區志工系統", "例行營運"]);

    const tasksBefore = (await client.tasks.list((await client.projects.list(TEAM_ID)).items[0]!.id)).items.length;
    const installed = new Set((await client.modules.installed(TEAM_ID)).items.map((i) => i.moduleId));
    await runImport(client, TEAM_ID, list, new Set(["ws-ops"]), installed);
    markLegacyDone(storage);

    expect((await client.interfaces.list(TEAM_ID)).items.map((i) => i.moduleId)).toEqual(["pactui.sop", "pactui.overview", "pactui.board", "pactui.chat"]);
    const core = await client.core.get(TEAM_ID);
    expect(core.llm).toMatchObject({ provider: "anthropic", model: "demo-large", keyRef: "secret:ANTHROPIC_API_KEY" });

    const names = (await client.workspaces.list()).items.map((w) => w.name);
    expect(names).toContain("例行營運");
    expect(names).not.toContain("接案：社區志工系統");
    const ops = (await client.workspaces.list()).items.find((w) => w.name === "例行營運")!;
    expect((await client.interfaces.list(ops.id)).items.map((i) => i.moduleId)).toEqual(["pactui.sop", "pactui.memory"]);
    expect((await client.core.get(ops.id)).llm).toMatchObject({ provider: "ollama", baseUrl: "http://localhost:11434", keyRef: null });

    expect((await client.tasks.list((await client.projects.list(TEAM_ID)).items[0]!.id)).items.length).toBe(tasksBefore);
    expect(readLegacy(storage)).toBeNull();
    expect(storage.getItem(LEGACY_DONE_KEY)).not.toBeNull();
  });
});
