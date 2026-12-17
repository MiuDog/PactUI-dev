/** Pure helpers that apply task.* events and local edits to the cached task list. */
import { rankBetween, type PactEvent, type Task, type TaskStatus } from "@pactui/protocol";

export function byRank(a: Task, b: Task): number {
  return a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.number - b.number;
}

/**
 * Apply one realtime event. Returns the same array when nothing changed (so React Query skips a render).
 * Events at or below a task's `version` were already applied (optimistic update or mutation response).
 */
export function applyTaskEvent(tasks: Task[], e: PactEvent): Task[] {
  if (!e.type.startsWith("task.")) return tasks;
  const p = e.payload as { taskId: string };
  const i = tasks.findIndex((t) => t.id === p.taskId);

  if (e.type === "task.created") {
    if (i !== -1) return tasks;
    const c = e.payload;
    const t: Task = {
      id: c.taskId,
      projectId: e.scope.id as Task["projectId"],
      number: c.number,
      title: c.title,
      description: c.description,
      acceptanceCriteria: c.acceptanceCriteria,
      status: c.status,
      assignee: null,
      parentId: c.parentId,
      labels: c.labels,
      rank: c.rank,
      blockedBy: [],
      subtasks: { done: 0, total: 0 },
      createdAt: e.occurredAt,
      updatedAt: e.occurredAt,
      version: e.seq,
    };
    return [...tasks, t];
  }

  if (i === -1) return tasks;
  const cur = tasks[i]!;
  if (cur.version >= e.seq) return tasks;
  let next: Task = { ...cur, version: e.seq, updatedAt: e.occurredAt };
  switch (e.type) {
    case "task.updated": {
      const { taskId: _id, ...patch } = e.payload;
      next = { ...next, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
      break;
    }
    case "task.assigned":
      next.assignee = e.payload.assignee;
      break;
    case "task.unassigned":
      next.assignee = null;
      break;
    case "task.status_changed":
      next.status = e.payload.to;
      break;
    case "task.criterion_met":
      next.acceptanceCriteria = next.acceptanceCriteria.map((c) => (c.id === e.payload.criterionId ? { ...c, met: true } : c));
      break;
    default:
      return tasks;
  }
  const copy = tasks.slice();
  copy[i] = next;
  return copy;
}

export function replaceTask(tasks: Task[] | undefined, t: Task): Task[] {
  if (!tasks) return [t];
  const i = tasks.findIndex((x) => x.id === t.id);
  if (i === -1) return [...tasks, t];
  // Keep a newer cached copy (an event may have landed first).
  if (tasks[i]!.version > t.version) return tasks;
  const copy = tasks.slice();
  copy[i] = t;
  return copy;
}

export function patchTask(tasks: Task[] | undefined, id: string, patch: Partial<Task>): Task[] | undefined {
  return tasks?.map((t) => (t.id === id ? { ...t, ...patch } : t));
}

export function columnTasks(tasks: Task[], status: TaskStatus): Task[] {
  return tasks.filter((t) => t.status === status).sort(byRank);
}

/** Rank for placing a card at `index` in `column` (which must not contain the moving card). */
export function rankAt(column: Task[], index: number): string {
  const before = index > 0 ? column[index - 1]!.rank : null;
  const after = index < column.length ? column[index]!.rank : null;
  if (before !== null && after !== null && before >= after) return rankBetween(before, null);
  return rankBetween(before, after);
}
