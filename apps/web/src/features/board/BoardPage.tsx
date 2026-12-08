import type { Task, TaskStatus } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import {
  Breadcrumb,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Inspector,
  ListItem,
  OfflineBanner,
  SectionHeader,
  Sidebar,
  Skeleton,
  StageHeader,
  useShell,
} from "@pactui/ui";
import { Bot, FolderKanban, LayoutGrid, List, MousePointerClick, Plus, Tag, User, UserX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { setLastProjectId, useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useProject, useTasks } from "../../data/queries";
import { useProjectRealtime } from "../../data/realtime";
import { WorkspaceCard } from "../agents/WorkspaceCard";
import { Board } from "./Board";
import { CreateTaskDrawer } from "./CreateTaskDrawer";
import { TaskDetail } from "./TaskDetail";

type Filter = "mine" | "unassigned" | "workers";

function applyFilter(tasks: Task[], filter: Filter | null, label: string | null, meId: string): Task[] {
  return tasks.filter((t) => {
    if (label && !t.labels.includes(label)) return false;
    if (filter === "mine") return t.assignee?.kind === "user" && t.assignee.id === meId;
    if (filter === "unassigned") return !t.assignee;
    if (filter === "workers") return t.assignee?.kind === "worker";
    return true;
  });
}

/** Opens the inspector when a card is selected, and clears the selection when it is closed (inside the Shell). */
function InspectorSync({ selectedId, onClosed }: { selectedId: string | null; onClosed: () => void }) {
  const shell = useShell();
  const prev = useRef({ visible: shell.inspectorVisible, layout: shell.layout });
  // Show the inspector for a selection, also after the layout changes (docked <-> overlay).
  useEffect(() => {
    if (selectedId) shell.showInspector();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, shell.layout]);
  // The user closed the inspector: drop the selection. A layout switch is not a close.
  useEffect(() => {
    const before = prev.current;
    if (before.layout === shell.layout && before.visible && !shell.inspectorVisible && selectedId) onClosed();
    prev.current = { visible: shell.inspectorVisible, layout: shell.layout };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shell.inspectorVisible, shell.layout]);
  return null;
}

export function BoardPage() {
  const { t } = useTranslation();
  const { projectId = "" } = useParams();
  const { me } = useSession();
  const link = useLink();
  const [params, setParams] = useSearchParams();
  const project = useProject(projectId);
  const tasks = useTasks(projectId);
  const [createFor, setCreateFor] = useState<TaskStatus | null>(null);
  useProjectRealtime(project.data ? projectId : undefined, me.user.id);

  useEffect(() => {
    if (project.data) setLastProjectId(projectId);
  }, [project.data, projectId]);

  const selectedId = params.get("task");
  const filter = (params.get("filter") as Filter | null) ?? null;
  const label = params.get("label");
  const setParam = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (value === null) n.delete(key);
        else n.set(key, value);
        return n;
      },
      { replace: true },
    );

  const all = tasks.data ?? [];
  const visible = useMemo(() => applyFilter(all, filter, label, me.user.id), [all, filter, label, me.user.id]);
  const labelCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of all) if (x.status !== "cancelled") for (const l of x.labels) m.set(l, (m.get(l) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [all]);
  const count = (f: Filter) => applyFilter(all, f, null, me.user.id).filter((x) => x.status !== "done" && x.status !== "cancelled").length;

  const readOnly = project.data?.status === "archived";
  const notFound = project.error instanceof PactApiError && project.error.status === 404;
  const selected = selectedId ? all.find((x) => x.id === selectedId) : undefined;

  /* ---------- sidebar ---------- */
  const filterItem = (f: Filter, icon: ReactNode, text: string) => (
    <ListItem key={f} icon={icon} label={text} meta={tasks.data ? count(f) || undefined : undefined} active={filter === f} onClick={() => setParam("filter", filter === f ? null : f)} />
  );
  const sidebar = (
    <Sidebar title={project.data?.name ?? (project.isPending ? <Skeleton width="70%" /> : t("board.title"))}>
      <SectionHeader label={t("board.view")} />
      <ListItem icon={<LayoutGrid />} label={t("board.viewBoard")} active />
      <ListItem icon={<List />} label={t("board.viewList")} meta={t("m2.title")} disabled />
      <SectionHeader label={t("board.filters")} />
      {filterItem("mine", <User />, t("board.filterMine"))}
      {filterItem("unassigned", <UserX />, t("board.filterUnassigned"))}
      {filterItem("workers", <Bot />, t("board.filterWorkers"))}
      {labelCounts.length > 0 && (
        <>
          <SectionHeader label={t("board.labels")} count={labelCounts.length} />
          {labelCounts.map(([l, n]) => (
            <ListItem key={l} icon={<Tag />} label={l} meta={n} active={label === l} onClick={() => setParam("label", label === l ? null : l)} />
          ))}
        </>
      )}
      {tasks.isPending && <Skeleton lines={4} />}
    </Sidebar>
  );

  /* ---------- stage ---------- */
  let body;
  if (notFound) {
    body = <EmptyState icon={<FolderKanban />} title={t("board.notFound")} action={<Button {...link("/")}>{t("m2.backToOverview")}</Button>} />;
  } else if (project.error && !project.data) {
    body = <ErrorState title={t("board.projectError")} description={errorMessage(project.error, t("errors.network"))} details={errorDetails(project.error)} onRetry={() => void project.refetch()} retrying={project.isFetching} />;
  } else if (tasks.isPending) {
    body = (
      <div className="web-board" aria-busy="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="web-board__col web-board__col--skeleton">
            <Skeleton width="40%" />
            <Skeleton variant="block" height="72px" />
            <Skeleton variant="block" height="72px" />
          </div>
        ))}
        <span className="pui-visually-hidden" role="status">
          {t("app.loading")}
        </span>
      </div>
    );
  } else if (tasks.error) {
    body = <ErrorState title={t("board.loadError")} description={errorMessage(tasks.error, t("errors.network"))} details={errorDetails(tasks.error)} onRetry={() => void tasks.refetch()} retrying={tasks.isFetching} />;
  } else if (!all.length) {
    body = (
      <EmptyState
        icon={<LayoutGrid />}
        title={t("board.emptyBoardTitle")}
        description={t("board.emptyBoardBody")}
        action={
          !readOnly && (
            <Button variant="primary" icon={<Plus />} onClick={() => setCreateFor("todo")}>
              {t("board.newTask")}
            </Button>
          )
        }
      />
    );
  } else {
    body = <Board projectId={projectId} tasks={visible} selectedId={selectedId} onSelect={(id) => setParam("task", id)} onAdd={(s) => setCreateFor(s)} readOnly={readOnly} />;
  }

  const filterLabel = filter ? t(`board.filter${filter[0]!.toUpperCase()}${filter.slice(1)}`) : null;
  const stage = (
    <>
      <InspectorSync selectedId={selectedId} onClosed={() => setParam("task", null)} />
      <StageHeader
        breadcrumb={<Breadcrumb items={[{ label: project.data?.name ?? "…", ...link("/") }]} />}
        title={t("board.title")}
        actions={
          !readOnly && !notFound && (
            <Button variant="primary" icon={<Plus />} onClick={() => setCreateFor("todo")}>
              {t("board.newTask")}
            </Button>
          )
        }
      />
      {readOnly && <OfflineBanner kind="unavailable" message={t("board.archivedNotice")} />}
      {(project.data?.goal || filterLabel || label) && (
        <div className="web-chips">
          {project.data?.goal && <Chip>{t("board.goal", { goal: project.data.goal })}</Chip>}
          {filterLabel && (
            <Chip selected onRemove={() => setParam("filter", null)} removeLabel={t("board.clearFilters")}>
              {t("board.filtered", { label: filterLabel })}
            </Chip>
          )}
          {label && (
            <Chip selected icon={<Tag />} onRemove={() => setParam("label", null)} removeLabel={t("board.clearFilters")}>
              {label}
            </Chip>
          )}
        </div>
      )}
      <div className="web-board-body">{body}</div>
    </>
  );

  /* ---------- inspector ---------- */
  const inspector = selectedId ? (
    <Inspector title={t("overview.details")}>
      {tasks.isPending ? <Skeleton lines={6} /> : <TaskDetail key={selectedId} task={selected} projectId={projectId} readOnly={readOnly} />}
    </Inspector>
  ) : (
    <Inspector title={t("overview.details")}>
      <EmptyState size="sm" icon={<MousePointerClick />} title={t("board.selectCard")} description={t("board.selectCardBody")} />
      {project.data && tasks.data && (
        <Card title={project.data.name}>
          <dl className="web-dl">
            {(["todo", "in_progress", "blocked", "in_review", "done"] as const).map((s) => (
              <div key={s}>
                <dt>{t(`status.${s}`)}</dt>
                <dd>{all.filter((x) => x.status === s).length}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      {project.data && <WorkspaceCard project={project.data} readOnly={readOnly} />}
    </Inspector>
  );

  return (
    <>
      <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} />
      <CreateTaskDrawer projectId={projectId} open={createFor !== null} initialStatus={createFor ?? "todo"} onOpenChange={(o) => !o && setCreateFor(null)} onCreated={(id) => setParam("task", id)} />
    </>
  );
}
