import { z } from "zod";

export const TaskStatus = z.enum(["todo", "in_progress", "blocked", "in_review", "done", "cancelled"]);
export type TaskStatus = z.infer<typeof TaskStatus>;

/** Allowed transitions (spec/02 §4.4). Anything else → 422 invalid_transition. */
export const TASK_TRANSITIONS: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  todo: ["in_progress", "cancelled"],
  in_progress: ["blocked", "in_review", "done", "cancelled"],
  blocked: ["in_progress", "cancelled"],
  in_review: ["in_progress", "done"],
  done: ["in_progress"],
  cancelled: [],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  return TASK_TRANSITIONS[from].includes(to);
}

/** Board column order used by the first-party board. */
export const TASK_BOARD_COLUMNS: readonly TaskStatus[] = ["todo", "in_progress", "blocked", "in_review", "done"];
