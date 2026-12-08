import type { Project, Task } from "@pactui/protocol";
import {
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Inspector,
  ListItem,
  Progress,
  SearchField,
  SectionHeader,
  Sidebar,
  Skeleton,
  StageHeader,
} from "@pactui/ui";
import { ArrowRight, FolderKanban, Inbox, Plus, SearchX } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useDecisionsOf } from "../../data/agentQueries";
import { useDirectory, useProjects, useTasksOf } from "../../data/queries";
import { DecisionView } from "../agents/DecisionView";
import { CreateProjectDrawer } from "./CreateProjectDrawer";

interface Stats {
  total: number;
  open: number;
  inProgress: number;
  blocked: number;
  done: number;
}

function stats(tasks: Task[] | undefined): Stats | undefined {
  if (!tasks) return undefined;
  const live = tasks.filter((t) => t.status !== "cancelled");
  return {
    total: live.length,
    done: live.filter((t) => t.status === "done").length,
    open: live.filter((t) => t.status !== "done").length,
    inProgress: live.filter((t) => t.status === "in_progress").length,
    blocked: live.filter((t) => t.status === "blocked").length,
  };
}

function Kpi({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="web-kpi">
      <div className="web-kpi__label">{label}</div>
      <div className="web-kpi__value">{value === undefined ? <Skeleton width="2.5em" /> : value}</div>
    </div>
  );
}

function ProjectCard({ project, s }: { project: Project; s: Stats | undefined }) {
  const { t } = useTranslation();
  const link = useLink();
  const pct = s && s.total ? Math.round((s.done / s.total) * 100) : 0;
  const archived = project.status === "archived";
  return (
    <a className="web-project-card" {...link(`/projects/${project.id}/board`)} data-archived={archived ? "" : undefined}>
      <div className="web-project-card__head">
        <h3 className="web-project-card__name">{project.name}</h3>
        {archived && <Badge>{t("overview.archivedBadge")}</Badge>}
      </div>
      {project.goal && <p className="web-project-card__goal">{project.goal}</p>}
      {s ? <Progress value={pct} label={t("overview.progressLabel", { name: project.name })} /> : <Skeleton height="6px" />}
      <div className="web-project-card__badges">
        {s ? (
          <>
            <Badge>{t("overview.openTasks", { count: s.open })}</Badge>
            {s.inProgress > 0 && <Badge tone="info">{t("overview.inProgressCount", { count: s.inProgress })}</Badge>}
            {s.blocked > 0 && <Badge tone="danger">{t("overview.blockedCount", { count: s.blocked })}</Badge>}
          </>
        ) : (
          <Skeleton width="40%" />
        )}
      </div>
    </a>
  );
}

export function OverviewPage() {
  const { t } = useTranslation();
  const { me, team } = useSession();
  const link = useLink();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const projects = useProjects(team?.id);
  const list = projects.data ?? [];
  const taskQueries = useTasksOf(list.map((p) => p.id));
  const dir = useDirectory();
  const createOpen = params.get("new") === "project";
  const setCreateOpen = (o: boolean) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (o) n.set("new", "project");
        else n.delete("new");
        return n;
      },
      { replace: true },
    );

  const statsById = useMemo(() => {
    const m = new Map<string, Stats | undefined>();
    list.forEach((p, i) => m.set(p.id, stats(taskQueries[i]?.data)));
    return m;
  }, [list, taskQueries]);

  const q = query.trim().toLowerCase();
  const filtered = list.filter((p) => !q || p.name.toLowerCase().includes(q) || p.goal.toLowerCase().includes(q));
  const active = filtered.filter((p) => p.status === "active");
  const archived = filtered.filter((p) => p.status === "archived");
  const activeAll = list.filter((p) => p.status === "active");
  const allLoaded = taskQueries.every((x) => x.data);
  const decisions = useDecisionsOf(useMemo(() => list.filter((p) => p.status === "active").map((p) => p.id), [list]));
  const sum = (k: keyof Stats) => (allLoaded ? activeAll.reduce((n, p) => n + (statsById.get(p.id)?.[k] ?? 0), 0) : undefined);

  const myTasks = useMemo(() => {
    const out: { task: Task; project: Project }[] = [];
    list.forEach((p, i) => {
      for (const task of taskQueries[i]?.data ?? [])
        if (task.assignee?.kind === "user" && task.assignee.id === me.user.id && task.status !== "done" && task.status !== "cancelled") out.push({ task, project: p });
    });
    return out;
  }, [list, taskQueries, me.user.id]);

  /* ---------- sidebar ---------- */
  const sidebar = (
    <Sidebar title={team?.name ?? t("overview.sidebarTitle")} search={<SearchField value={query} onValueChange={setQuery} placeholder={t("overview.searchProjects")} />}>
      {projects.isPending ? (
        <Skeleton lines={4} label={t("app.loading")} />
      ) : projects.error ? (
        <ErrorState size="sm" title={t("errors.generic")} onRetry={() => void projects.refetch()} retrying={projects.isFetching} />
      ) : (
        <>
          <SectionHeader label={t("overview.active")} count={active.length} />
          {active.map((p) => {
            const s = statsById.get(p.id);
            return <ListItem key={p.id} label={p.name} meta={s ? s.open || undefined : undefined} {...link(`/projects/${p.id}/board`)} />;
          })}
          {archived.length > 0 && (
            <>
              <SectionHeader label={t("overview.archived")} count={archived.length} />
              {archived.map((p) => (
                <ListItem key={p.id} label={p.name} {...link(`/projects/${p.id}/board`)} />
              ))}
            </>
          )}
          {q && !filtered.length && <EmptyState size="sm" icon={<SearchX />} title={t("overview.noMatchTitle")} description={t("overview.noMatchBody", { q: query })} />}
        </>
      )}
    </Sidebar>
  );

  /* ---------- stage ---------- */
  let body;
  if (projects.isPending) {
    body = (
      <div className="web-overview">
        <div className="web-kpis">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="web-kpi">
              <Skeleton lines={2} />
            </div>
          ))}
        </div>
        <div className="web-project-grid">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="block" height="148px" />
          ))}
        </div>
      </div>
    );
  } else if (projects.error) {
    body = <ErrorState title={t("overview.loadError")} description={errorMessage(projects.error, t("errors.network"))} details={errorDetails(projects.error)} onRetry={() => void projects.refetch()} retrying={projects.isFetching} />;
  } else if (!list.length) {
    body = (
      <EmptyState
        icon={<FolderKanban />}
        title={t("overview.noProjectsTitle")}
        description={t("overview.noProjectsBody")}
        action={
          <Button variant="primary" icon={<Plus />} onClick={() => setCreateOpen(true)}>
            {t("overview.newProject")}
          </Button>
        }
      />
    );
  } else {
    body = (
      <div className="web-overview">
        <div className="web-kpis">
          <Kpi label={t("overview.kpiActiveProjects")} value={activeAll.length} />
          <Kpi label={t("overview.kpiOpenTasks")} value={sum("open")} />
          <Kpi label={t("overview.kpiInProgress")} value={sum("inProgress")} />
          <Kpi label={t("overview.kpiDone")} value={sum("done")} />
        </div>
        {filtered.length ? (
          <div className="web-project-grid">
            {[...active, ...archived].map((p) => (
              <ProjectCard key={p.id} project={p} s={statsById.get(p.id)} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<SearchX />} title={t("overview.noMatchTitle")} description={t("overview.noMatchBody", { q: query })} />
        )}
      </div>
    );
  }

  const stage = (
    <>
      <StageHeader
        breadcrumb={<Breadcrumb items={[{ label: me.org.name }]} />}
        title={t("overview.title")}
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setCreateOpen(true)}>
            {t("overview.newProject")}
          </Button>
        }
      />
      <div className="web-scroll">{body}</div>
    </>
  );

  /* ---------- inspector ---------- */
  const inspector = (
    <Inspector title={t("overview.details")}>
      <Card title={t("overview.myTasks")} subtitle={myTasks.length ? String(myTasks.length) : undefined}>
        {!allLoaded ? (
          <Skeleton lines={3} />
        ) : myTasks.length ? (
          <div className="web-mini-list">
            {myTasks.map(({ task, project }) => (
              <ListItem
                key={task.id}
                label={task.title}
                description={`${project.name} · ${t(`status.${task.status}`)}`}
                icon={<Avatar name={dir.nameOf(task.assignee, { user: t("task.member"), worker: t("task.worker") }) ?? "?"} size="xs" decorative />}
                {...link(`/projects/${project.id}/board?task=${task.id}`)}
              />
            ))}
          </div>
        ) : (
          <p className="web-muted">{t("overview.myTasksEmpty")}</p>
        )}
      </Card>
      <Card
        title={t("overview.pendingDecisions")}
        subtitle={decisions.open.length ? String(decisions.open.length) : undefined}
        actions={
          decisions.open.length ? (
            <a className="web-link" {...link("/decisions")}>
              {t("overview.allDecisions")} <ArrowRight aria-hidden="true" className="web-inline-icon" />
            </a>
          ) : undefined
        }
      >
        {decisions.isPending ? (
          <Skeleton lines={3} />
        ) : decisions.open.length ? (
          <div className="web-stack">
            {decisions.open.slice(0, 3).map((d) => (
              <DecisionView key={d.id} decision={d} compact />
            ))}
          </div>
        ) : (
          <EmptyState size="sm" icon={<Inbox />} title={t("overview.decisionsEmptyTitle")} description={t("overview.decisionsEmpty")} />
        )}
      </Card>
    </Inspector>
  );

  return (
    <>
      <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} />
      <CreateProjectDrawer teamId={team?.id} open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}
