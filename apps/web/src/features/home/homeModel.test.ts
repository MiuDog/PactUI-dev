import type { Module } from "@pactui/protocol";
import { describe, expect, it } from "vitest";
import { defaultView, searchModules } from "./homeModel";

const mod = (id: string, name: string, description = "", label = "主畫面") =>
  ({ id, version: 1, origin: "uploaded", manifest: { id, name, description, interfaces: [{ id: "main", label }] } }) as unknown as Module;

describe("home model", () => {
  it("opens on the conversation until the workspace has a run or a pending decision", () => {
    expect(defaultView({ runs: 0, openDecisions: 0 })).toBe("chat");
    expect(defaultView({ runs: 1, openDecisions: 0 })).toBe("inbox");
    expect(defaultView({ runs: 0, openDecisions: 2 })).toBe("inbox");
  });

  it("finds modules by Chinese text without spaces, best match first", () => {
    const list = [mod("acme.crm", "客戶名單"), mod("acme.goals", "目標看板", "追蹤季度目標與指標"), mod("acme.notes", "筆記")];
    expect(searchModules(list, "幫我追蹤 Q1 的三個目標").map((m) => m.id)[0]).toBe("acme.goals");
    expect(searchModules(list, "天氣")).toEqual([]);
    expect(searchModules(list, "")).toHaveLength(3);
  });
});
