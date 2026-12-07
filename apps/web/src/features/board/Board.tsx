import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { canTransition, TASK_BOARD_COLUMNS, TASK_TRANSITIONS, type Task, type TaskStatus } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { Badge, IconButton, KanbanColumn, TaskCard, Tabs, useShell, useToast } from "@pactui/ui";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDirectory, useMoveTask } from "../../data/queries";
import { useFlashed } from "../../data/realtime";
import { columnTasks, rankAt } from "../../data/taskCache";

const COL = "col:";
const colId = (s: TaskStatus) => `${COL}${s}`;

interface BoardProps {
  projectId: string;
  /** Visible (filtered) tasks. */
  tasks: Task[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: (status: TaskStatus) => void;
  readOnly: boolean;
}

/** Pointer first (precise between columns), then corners (keyboard and edges). */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCorners(args);
};

function SortableTask({ task, selected, error, flash, onSelect, readOnly }: { task: Task; selected: boolean; error?: string; flash: boolean; onSelect: (id: string) => void; readOnly: boolean }) {
  const { t } = useTranslation();
  const dir = useDirectory();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, data: { status: task.status }, disabled: readOnly });
  const name = dir.nameOf(task.assignee, { user: t("task.member"), worker: t("task.worker") });
  return (
    <TaskCard
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      number={task.number}
      title={task.title}
      labels={task.labels}
      assignee={task.assignee && name ? { kind: task.assignee.kind === "worker" ? "worker" : "person", name } : null}
      badges={task.blockedBy.some((b) => b.kind === "decision") ? <Badge tone="warn">{t("nav.decisions")}</Badge> : undefined}
      selected={selected}
      dragging={isDragging}
      flash={flash}
      error={error}
      onClick={() => onSelect(task.id)}
      data-task-id={task.id}
    />
  );
}

function Column({ status, tasks, children, dropState, onAdd, readOnly }: { status: TaskStatus; tasks: Task[]; children: ReactNode; dropState: "active" | "rejected" | null; onAdd: () => void; readOnly: boolean }) {
  const { t } = useTranslation();
  const { setNodeRef } = useDroppable({ id: colId(status), data: { status } });
  const label = t(`status.${status}`);
  return (
    <KanbanColumn
      className="web-board__col"
      data-column={status}
      status={status}
      title={label}
      count={tasks.length}
      listRef={setNodeRef}
      dropActive={dropState === "active"}
      dropRejected={dropState === "rejected"}
      emptyLabel={t("board.emptyColumn")}
      action={readOnly ? undefined : <IconButton size="sm" variant="ghost" label={t("board.addToColumn", { column: label })} icon={<Plus />} onClick={onAdd} />}
    >
      {children}
    </KanbanColumn>
  );
}

export function Board({ projectId, tasks, selectedId, onSelect, onAdd, readOnly }: BoardProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const shell = useShell();
  const mobile = shell.layout === "mobile";
  const isFlashed = useFlashed();
  const move = useMoveTask(projectId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const columns = useMemo(() => Object.fromEntries(TASK_BOARD_COLUMNS.map((s) => [s, columnTasks(tasks, s)])) as Record<TaskStatus, Task[]>, [tasks]);
  const byId = useMemo(() => new Map<string, Task>(tasks.map((x) => [x.id, x])), [tasks]);
  const active = activeId ? byId.get(activeId) : undefined;
  const statusName = useCallback((s: TaskStatus) => t(`status.${s}`), [t]);

  const showError = useCallback((id: string, message: string) => {
    setErrors((e) => ({ ...e, [id]: message }));
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => setErrors(({ [id]: _gone, ...rest }) => rest), 6000),
    );
    // Drag auto-scroll may have moved the card out of view: bring it (and its reason) back.
    requestAnimationFrame(() => document.querySelector(`[data-task-id="${id}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" }));
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const rejection = (from: TaskStatus, to: TaskStatus) => {
    const allowed = TASK_TRANSITIONS[from];
    const head = t("board.rejected", { from: statusName(from), to: statusName(to) });
    if (!allowed.length) return t("board.rejectedNone");
    return `${head}。${t("board.rejectedHint", { allowed: allowed.map(statusName).join("、") })}`;
  };

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    // Space picks up / drops; Enter stays "open details" (TaskCard activates on Enter).
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const statusOf = (id: UniqueIdentifier | undefined): TaskStatus | null => {
    if (id === undefined) return null;
    const s = String(id);
    if (s.startsWith(COL)) return s.slice(COL.length) as TaskStatus;
    return byId.get(s)?.status ?? null;
  };

  const onDragStart = (e: DragStartEvent) => {
    const id = String(e.active.id);
    setActiveId(id);
    setErrors(({ [id]: _gone, ...rest }) => rest);
  };

  const onDragOver = (e: DragOverEvent) => setOverStatus(statusOf(e.over?.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    setOverStatus(null);
    const task = byId.get(String(e.active.id));
    const to = statusOf(e.over?.id);
    if (!task || !to) return;
    const from = task.status;
    if (from !== to && !canTransition(from, to)) {
      // F-23 AC-2: the card stays where it was and says why.
      showError(task.id, rejection(from, to));
      return;
    }
    const target = columns[to].filter((x) => x.id !== task.id);
    const overId = String(e.over!.id);
    let index = target.length;
    if (!overId.startsWith(COL)) {
      const overIndex = columns[to].findIndex((x) => x.id === overId);
      if (overIndex !== -1) index = overIndex;
    }
    if (from === to) {
      const current = columns[to].findIndex((x) => x.id === task.id);
      if (current === index) return;
    }
    const rank = rankAt(target, index);
    move.mutate(
      { task, to, rank },
      {
        onError: (err) => {
          if (err instanceof PactApiError && err.code === "invalid_transition") showError(task.id, rejection(from, to));
          else if (err instanceof PactApiError && err.code === "conflict") toast.show({ title: t("board.conflict"), tone: "warn" });
          else showError(task.id, t("board.moveFailed", { message: err instanceof Error ? err.message : String(err) }));
        },
      },
    );
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => {
      const x = byId.get(String(a.id));
      return x ? t("board.dragStart", { number: x.number, title: x.title }) : undefined;
    },
    onDragOver: ({ active: a, over }) => {
      const x = byId.get(String(a.id));
      const s = statusOf(over?.id);
      if (!x || !s) return undefined;
      const pos = over && !String(over.id).startsWith(COL) ? columns[s].findIndex((y) => y.id === over.id) + 1 : columns[s].length + 1;
      return t("board.dragOver", { number: x.number, column: statusName(s), position: pos });
    },
    onDragEnd: ({ active: a, over }) => {
      const x = byId.get(String(a.id));
      const s = statusOf(over?.id);
      if (!x || !s) return undefined;
      return x.status !== s && !canTransition(x.status, s) ? rejection(x.status, s) : t("board.dragEnd", { number: x.number, column: statusName(s) });
    },
    onDragCancel: ({ active: a }) => {
      const x = byId.get(String(a.id));
      return x ? t("board.dragCancel", { number: x.number }) : undefined;
    },
  };

  /* ---------- mobile: one column at a time ---------- */
  const scroller = useRef<HTMLDivElement>(null);
  const [visibleCol, setVisibleCol] = useState<TaskStatus>(TASK_BOARD_COLUMNS[0]!);
  useEffect(() => {
    const el = scroller.current;
    if (!mobile || !el) return;
    const onScroll = () => {
      // The column whose left edge is nearest the scroll position (columns peek, so not width-based).
      const cols = [...el.querySelectorAll<HTMLElement>("[data-column]")];
      const first = cols[0]?.offsetLeft ?? 0;
      let best: HTMLElement | undefined;
      for (const c of cols) if (!best || Math.abs(c.offsetLeft - first - el.scrollLeft) < Math.abs(best.offsetLeft - first - el.scrollLeft)) best = c;
      const s = (best?.dataset.column as TaskStatus | undefined) ?? TASK_BOARD_COLUMNS[0]!;
      setVisibleCol((v) => (v === s ? v : s));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [mobile]);
  const showColumn = useCallback((s: TaskStatus, instant = false) => {
    setVisibleCol(s);
    const el = scroller.current;
    const col = el?.querySelector<HTMLElement>(`[data-column="${s}"]`);
    const first = el?.querySelector<HTMLElement>("[data-column]");
    if (!el || !col || !first) return;
    const reduce = instant || matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: col.offsetLeft - first.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  }, []);
  // A deep-linked or newly selected card brings its column into view on phones.
  const selectedStatus = selectedId ? byId.get(selectedId)?.status : undefined;
  useEffect(() => {
    if (mobile && selectedStatus) showColumn(selectedStatus, true);
  }, [mobile, selectedStatus, showColumn]);

  const dropStateFor = (s: TaskStatus): "active" | "rejected" | null => {
    if (!active || overStatus !== s) return null;
    if (active.status === s) return null;
    return canTransition(active.status, s) ? "active" : "rejected";
  };

  return (
    <div className="web-board-wrap">
      {mobile && (
        <Tabs
          className="web-board__segments"
          label={t("board.segment")}
          value={visibleCol}
          onValueChange={(v) => showColumn(v as TaskStatus)}
          fullWidth
          items={TASK_BOARD_COLUMNS.map((s) => ({ value: s, label: statusName(s), count: columns[s].length }))}
        />
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setOverStatus(null);
        }}
        accessibility={{ announcements, screenReaderInstructions: { draggable: t("board.dragHint") } }}
      >
        <div ref={scroller} className="web-board" role="group" aria-label={t("board.columns")} data-mobile={mobile ? "" : undefined}>
          {TASK_BOARD_COLUMNS.map((s) => (
            <Column key={s} status={s} tasks={columns[s]} dropState={dropStateFor(s)} onAdd={() => onAdd(s)} readOnly={readOnly}>
              <SortableContext items={columns[s].map((x) => x.id)} strategy={verticalListSortingStrategy}>
                {columns[s].map((x) => (
                  <SortableTask key={x.id} task={x} selected={selectedId === x.id} error={errors[x.id]} flash={isFlashed(x.id)} onSelect={onSelect} readOnly={readOnly} />
                ))}
              </SortableContext>
            </Column>
          ))}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <OverlayCard task={active} /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function OverlayCard({ task }: { task: Task }) {
  const { t } = useTranslation();
  const dir = useDirectory();
  const name = dir.nameOf(task.assignee, { user: t("task.member"), worker: t("task.worker") });
  return <TaskCard number={task.number} title={task.title} labels={task.labels} assignee={task.assignee && name ? { kind: task.assignee.kind === "worker" ? "worker" : "person", name } : null} overlay tabIndex={-1} />;
}
