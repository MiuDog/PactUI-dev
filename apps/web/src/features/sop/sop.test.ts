import { describe, expect, it } from "vitest";
import { SOP_STEPS } from "./sopContent";
import { DEMO_TASKS, TASK_TYPES } from "./sopModel";

describe("unified SOP prototype data", () => {
  it("has the eight generic main steps in order, each with generic sub-steps", () => {
    expect(SOP_STEPS.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const s of SOP_STEPS) expect(s.generic.length).toBeGreaterThan(0);
  });

  it("splits sub-steps only by the seven task types", () => {
    const ids = new Set(TASK_TYPES.map((t) => t.id));
    for (const s of SOP_STEPS) for (const k of Object.keys(s.byType)) expect(ids.has(k as never)).toBe(true);
  });

  it("maps each example to at most one main type", () => {
    const all = TASK_TYPES.flatMap((t) => t.examples);
    expect(new Set(all).size).toBe(all.length);
  });

  it("demo decisions sit on a real step", () => {
    for (const task of DEMO_TASKS) for (const d of task.decisions) expect(d.step).toBeGreaterThanOrEqual(1);
  });
});
