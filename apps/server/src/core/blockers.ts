import { rankBetween, type BlockerRef, type ProjectId } from "@pactui/protocol";
import { AppError } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import type { CommandContext } from "./core.js";

/** Every blocker must be a task or decision of the same project, and a task cannot block itself. */
export async function validateBlockers(store: ProjectionStore, projectId: string, taskId: string, refs: BlockerRef[]): Promise<BlockerRef[]> {
  const seen = new Set<string>();
  const out: BlockerRef[] = [];
  for (const ref of refs) {
    const key = `${ref.kind}:${ref.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (ref.kind === "task") {
      if (ref.id === taskId) throw new AppError("validation_failed", "a task cannot block itself", { field: "blockedBy" });
      const t = await store.getTask(ref.id);
      if (!t || t.projectId !== projectId) throw new AppError("validation_failed", "blocking task not found in this project", { field: "blockedBy", ref });
    } else {
      const d = await store.getDecision(ref.id);
      if (!d || d.projectId !== projectId) throw new AppError("validation_failed", "blocking decision not found in this project", { field: "blockedBy", ref });
    }
    out.push(ref);
  }
  return out;
}

/** A blocker counts as cleared when its task is done or its decision is resolved. */
async function isCleared(store: ProjectionStore, ref: BlockerRef): Promise<boolean> {
  if (ref.kind === "task") return (await store.getTask(ref.id))?.status === "done";
  return (await store.getDecision(ref.id))?.status === "resolved";
}

/**
 * F-07 AC-5: once `ref` is cleared (decision resolved, task done), drop it from every task that waits on
 * it; a `blocked` task with no blocker left goes back to `in_progress`. Runs in the caller's transaction.
 */
export async function releaseBlockers(ctx: CommandContext, projectId: ProjectId, ref: BlockerRef): Promise<void> {
  const store = ctx.tx.projections;
  const waiting = await store.listTasksBlockedBy(projectId, ref);
  const scope = { kind: "project", id: projectId } as const;
  for (const task of waiting) {
    const blockedBy = task.blockedBy.filter((b) => !(b.kind === ref.kind && b.id === ref.id));
    await ctx.emit(scope, "task.updated", { taskId: task.id, blockedBy }, { correlationId: task.id });
    if (task.status !== "blocked") continue;
    let remaining = false;
    for (const b of blockedBy) if (!(await isCleared(store, b))) remaining = true;
    if (remaining) continue;
    await ctx.emit(
      scope,
      "task.status_changed",
      { taskId: task.id, from: "blocked", to: "in_progress", reason: `blocker ${ref.kind} ${ref.id} resolved` },
      { correlationId: task.id },
    );
    const rank = rankBetween(await store.maxRank(projectId, "in_progress"), null);
    await ctx.emit(scope, "task.updated", { taskId: task.id, rank }, { correlationId: task.id });
  }
}
