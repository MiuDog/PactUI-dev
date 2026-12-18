import { describe, expect, it } from "vitest";
import { SOP_STEPS } from "./sopContent";
import type { Decision, Task } from "@pactui/protocol";
import { decisionStep, mergeSop } from "./SopPage";
import { TASK_TYPES } from "./sopModel";

describe("unified SOP content", () => {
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

  it("merges tasks with their SOP state and places decisions on a step", () => {
    const task = (id: string, status: Task["status"] = "todo") => ({ id, status }) as Task;
    const merged = mergeSop([task("a"), task("b"), task("c", "cancelled")], [{ recordId: "r", taskId: "a", type: "B", step: 3, exampleRef: null }]);
    expect(merged.map((x) => [x.task.id, x.state?.step ?? null])).toEqual([["a", 3], ["b", null]]);
    expect(decisionStep({ context: { sopStep: 5 } } as unknown as Decision, 2)).toBe(5);
    expect(decisionStep({ context: {} } as unknown as Decision, 2)).toBe(2);
  });
});
