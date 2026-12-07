import { describe, expect, it } from "vitest";
import { canTransition, isId, matchesType, newId, parseEvent, rankBetween } from "./index.js";

describe("ids", () => {
  it("creates prefixed ULIDs", () => {
    const id = newId("project");
    expect(id).toMatch(/^prj_[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(isId("project", id)).toBe(true);
    expect(isId("task", id)).toBe(false);
  });
});

describe("task transitions", () => {
  it("follows spec/02 §4.4", () => {
    expect(canTransition("todo", "in_progress")).toBe(true);
    expect(canTransition("todo", "done")).toBe(false);
    expect(canTransition("done", "in_progress")).toBe(true);
    expect(canTransition("cancelled", "todo")).toBe(false);
  });
});

describe("events", () => {
  it("validates envelope and payload", () => {
    const ev = parseEvent({
      id: newId("event"),
      type: "project.created",
      schemaVersion: 1,
      scope: { kind: "project", id: newId("project") },
      seq: 1,
      occurredAt: new Date().toISOString(),
      actor: { kind: "user", id: newId("user") },
      payload: { teamId: newId("team"), name: "A", goal: "" },
    });
    expect(ev.type).toBe("project.created");
    expect(() =>
      parseEvent({ ...ev, type: "nope.created" }),
    ).toThrow();
  });
  it("matches type filters", () => {
    expect(matchesType("task.created", ["task.*"])).toBe(true);
    expect(matchesType("decision.requested", ["task.*"])).toBe(false);
    expect(matchesType("x", undefined)).toBe(true);
  });
});

describe("rank", () => {
  it("produces keys strictly between", () => {
    const pairs: [string | null, string | null][] = [
      [null, null], ["a", null], [null, "a"], ["a", "b"], ["a", "a1"], ["az", "b"], ["0", "1"],
    ];
    for (const [a, b] of pairs) {
      const r = rankBetween(a, b);
      if (a) expect(r > a).toBe(true);
      if (b) expect(r < b).toBe(true);
    }
    let lo: string | null = null;
    const hi = "i";
    for (let i = 0; i < 50; i++) {
      const r: string = rankBetween(lo, hi);
      expect(r < hi).toBe(true);
      if (lo) expect(r > lo).toBe(true);
      lo = r;
    }
  });
});
