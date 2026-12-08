import { BUILTIN_HARNESSES, type ContentBlock, type HarnessRef, type Task } from "@pactui/protocol";
import { AppError } from "../errors.js";
import { STRINGS } from "./strings.js";
import type { Harness, HarnessContext, TurnEndAction } from "./types.js";

const text = (t: string): ContentBlock => ({ type: "text", text: t });

function taskBlock(task: Task): string {
  const lines = [STRINGS.taskHeading(task.number, task.title)];
  if (task.description.trim()) lines.push(task.description.trim());
  if (task.acceptanceCriteria.length) {
    lines.push(STRINGS.criteriaHeading);
    for (const c of task.acceptanceCriteria) lines.push(`- [${c.met ? "x" : " "}] ${c.text}`);
  }
  return lines.join("\n");
}

/**
 * Interactive runs (no task) stay open for the next message; task runs complete after the turn.
 * Shared by builtin.focus and passthrough (F-15 AC-2/AC-3).
 */
async function defaultTurnEnd(ctx: HarnessContext, moveTaskToReview: boolean): Promise<TurnEndAction> {
  const task = await ctx.task();
  if (!task) return { action: "wait_input" };
  if (moveTaskToReview && !["done", "in_review", "cancelled"].includes(task.status)) {
    try {
      if (task.status === "todo" || task.status === "blocked") await ctx.tasks.transition(task.id, "in_progress", STRINGS.autoReviewReason);
      await ctx.tasks.transition(task.id, "in_review", STRINGS.autoReviewReason);
    } catch (err) {
      ctx.log("warn", `could not move task ${task.id} to in_review: ${(err as Error).message}`);
    }
  }
  return { action: "complete" };
}

/** builtin.focus (spec/05 §6.1): one session; the first prompt carries responsibility, goal and task. */
export const focusHarness: Harness = {
  ref: { id: "builtin.focus", version: 1 },
  async buildPrompt(_role, input, ctx, turn) {
    if (!turn.first) return input;
    // Worker responsibility and related memories join here once Workers (F-10) and memory (M4) exist.
    const parts = [STRINGS.focusIntro(ctx.project.name)];
    if (ctx.project.goal.trim()) parts.push(STRINGS.goalHeading, ctx.project.goal.trim());
    const task = await ctx.task();
    if (task) parts.push(taskBlock(task), STRINGS.focusMcpHint);
    parts.push("---");
    return [text(parts.join("\n")), ...input];
  },
  async onTurnEnd(_sessionId, _result, ctx) {
    return defaultTurnEnd(ctx, true);
  },
};

/** Passthrough (harness null, D-0015): the user's input plus a short PactUI context preamble. */
export const passthroughHarness: Harness = {
  ref: null,
  buildPrompt(_role, input, ctx, turn) {
    if (!turn.first) return input;
    return [text(STRINGS.passthroughPreamble(ctx.project.name, ctx.project.goal)), ...input];
  },
  async onTurnEnd(_sessionId, _result, ctx) {
    return defaultTurnEnd(ctx, false);
  },
};

/** Harness registry (MVP: built-ins only; uploaded packages arrive with the F-14 sandbox). */
export function resolveHarness(ref: HarnessRef | null): Harness {
  if (!ref) return passthroughHarness;
  const known = BUILTIN_HARNESSES.find((h) => h.id === ref.id && h.version === ref.version);
  if (!known) throw new AppError("validation_failed", `unknown harness ${ref.id}@${ref.version}`, { harness: ref });
  return focusHarness;
}

export function listHarnesses() {
  return BUILTIN_HARNESSES.map((h) => ({ ...h, builtin: true }));
}
