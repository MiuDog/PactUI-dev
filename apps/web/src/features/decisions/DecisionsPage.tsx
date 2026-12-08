import type { Decision, DecisionKind } from "@pactui/protocol";
import { Badge, Button, Card, EmptyState, ErrorState, Inspector, ListItem, SectionHeader, Sidebar, Skeleton, StageHeader } from "@pactui/ui";
import { CheckCircle2, FolderKanban, Inbox, Info, MousePointerClick } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { InspectorSync } from "../../app/InspectorSync";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useDecisionsOf, useRunsOf, useTranscript } from "../../data/agentQueries";
import { useProjects, useTasksOf } from "../../data/queries";
import { DecisionView } from "../agents/DecisionView";
import { useAgentNames, useRelativeTime } from "../agents/labels";

type StatusFilter = "open" | "resolved" | "closed";
const KINDS: DecisionKind[] = ["permission", "choice", "approval", "input"];

const matchesStatus = (d: Decision, s: StatusFilter) => (s === "open" ? d.status === "open" : s === "resolved" ? d.status === "resolved" : d.status === "expired" || d.status === "cancelled");

/** Every decision of the team's active projects: open ones oldest first (F-09 AC-6), answerable in place. */
export function DecisionsPage() {
  const { t } = useTranslation();
  const { team } = useSession();
  const link = useLink();
  const [params, setParams] = useSearchParams();
  const projects = useProjects(team?.id);
  const active = useMemo(() => (projects.data ?? []).filter((p) => p.status === "active"), [projects.data]);
  const ids = active.map((p) => p.id);
  const decisions = useDecisionsOf(ids);
  const rel = useRelativeTime();

  const status = (params.get("status") as StatusFilter | null) ?? "open";
  const kind = params.get("kind") as DecisionKind | null;
  const projectId = params.get("project");
  const selectedId = params.get("d");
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

  const inStatus = decisions.all.filter((d) => matchesStatus(d, status));
  const visible = inStatus
    .filter((d) => (!kind || d.kind === kind) && (!projectId || d.projectId === projectId))
    .sort((a, b) => (status === "open" ? a.createdAt.localeCompare(b.createdAt) : b.updatedAt.localeCompare(a.updatedAt)));
  const selected = selectedId ? decisions.all.find((d) => d.id === selectedId) : undefined;
  const loading = projects.isPending || (ids.length > 0 && decisions.isPending && !decisions.all.length);

  const sidebar = (
    <Sidebar title={t("decisions.title")}>
      <SectionHeader label={t("decisions.status")} />
      {(["open", "resolved", "closed"] as const).map((s) => (
        <ListItem key={s} label={t(`decisions.status_${s}`)} meta={s === "open" ? decisions.open.length || undefined : undefined} active={status === s} onClick={() => setParam("status", s === "open" ? null : s)} />
      ))}
      <SectionHeader label={t("decisions.kindHeading")} />
      <ListItem label={t("decisions.allKinds")} meta={inStatus.length || undefined} active={!kind} onClick={() => setParam("kind", null)} />
      {KINDS.map((k) => {
        const n = inStatus.filter((d) => d.kind === k).length;
        return <ListItem key={k} label={t(`decisions.kind.${k}`)} meta={n || undefined} active={kind === k} onClick={() => setParam("kind", kind === k ? null : k)} />;
      })}
      {active.length > 1 && (
        <>
          <SectionHeader label={t("decisions.projects")} />
          {active.map((p) => {
            const n = inStatus.filter((d) => d.projectId === p.id).length;
            return <ListItem key={p.id} icon={<FolderKanban />} label={p.name} meta={n || undefined} active={projectId === p.id} onClick={() => setParam("project", projectId === p.id ? null : p.id)} />;
          })}
        </>
      )}
    </Sidebar>
  );

  let body;
  if (loading) {
    body = (
      <div className="web-stack" aria-busy="true">
        <Skeleton variant="block" height="140px" />
        <Skeleton variant="block" height="140px" />
      </div>
    );
  } else if (decisions.error && !decisions.all.length) {
    body = <ErrorState title={t("decisions.loadError")} description={errorMessage(decisions.error, t("errors.network"))} details={errorDetails(decisions.error)} onRetry={() => void decisions.refetch()} />;
  } else if (!visible.length) {
    body =
      status === "open" ? (
        <EmptyState icon={<CheckCircle2 />} title={t("decisions.emptyTitle")} description={t("decisions.emptyBody")} />
      ) : (
        <EmptyState icon={<Inbox />} title={t("decisions.emptyFiltered")} />
      );
  } else {
    body = (
      <ul className="web-decision-list" aria-label={t("decisions.title")}>
        {visible.map((d) => (
          <li key={d.id} className="web-decision-item" data-selected={d.id === selectedId ? "" : undefined}>
            <DecisionView decision={d} />
            <div className="web-decision-item__foot">
              <span className="web-muted">{rel(d.createdAt)}</span>
              <Button size="sm" variant="ghost" icon={<Info />} onClick={() => setParam("d", d.id)} aria-pressed={d.id === selectedId}>
                {t("decisions.background")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  const stage = (
    <>
      <InspectorSync selectedId={selected ? selectedId : null} onClosed={() => setParam("d", null)} />
      <StageHeader
        breadcrumb={t("decisions.allProjects")}
        title={status === "open" ? t("decisions.titleCount", { count: decisions.open.length }) : t(`decisions.status_${status}`)}
        actions={
          (kind || projectId) && (
            <Button size="sm" variant="ghost" onClick={() => setParams({ ...(status !== "open" ? { status } : {}) }, { replace: true })}>
              {t("board.clearFilters")}
            </Button>
          )
        }
      />
      <div className="web-scroll">
        <div className="web-reading web-reading--pad">{body}</div>
      </div>
    </>
  );

  const inspector = (
    <Inspector title={t("decisions.backgroundTitle")}>
      {selected ? (
        <DecisionBackground decision={selected} />
      ) : (
        <>
          <EmptyState size="sm" icon={<MousePointerClick />} title={t("decisions.selectTitle")} description={t("decisions.selectBody")} />
          <Card title={t("decisions.aboutTitle")}>
            <p className="web-p">{t("decisions.aboutBody")}</p>
            <a className="web-link" {...link("/settings/agents")}>
              {t("sources.title")}
            </a>
          </Card>
        </>
      )}
    </Inspector>
  );

  return <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} />;
}

function DecisionBackground({ decision }: { decision: Decision }) {
  const { t } = useTranslation();
  const link = useLink();
  const names = useAgentNames();
  const rel = useRelativeTime();
  const runs = useRunsOf(decision.runId ? [decision.projectId] : []);
  const tasks = useTasksOf(decision.taskId ? [decision.projectId] : []);
  const run = runs[0]?.data?.find((r) => r.id === decision.runId);
  const task = tasks[0]?.data?.find((x) => x.id === decision.taskId);
  const transcript = useTranscript(decision.runId ?? undefined);
  const recent = (transcript.data?.entries ?? []).filter((e) => e.kind === "tool_call").slice(-4);
  return (
    <div className="web-task">
      <div className="web-task__head">
        <span className="web-task__num">{t(`decisions.kind.${decision.kind}`)}</span>
        <h2 className="web-h3">{decision.question}</h2>
        <div className="web-task__badges">
          <Badge tone={decision.status === "open" ? "warn" : decision.status === "resolved" ? "ok" : "dim"}>{t(`decisions.state.${decision.status}`)}</Badge>
        </div>
      </div>
      <Card title={t("decisions.source")}>
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("decisions.requestedBy")}</dt>
            <dd>{names.actorName(decision.requestedBy)}</dd>
          </div>
          <div>
            <dt>{t("decisions.requestedAt")}</dt>
            <dd>{rel(decision.createdAt)}</dd>
          </div>
          {run && (
            <div>
              <dt>{t("decisions.run")}</dt>
              <dd>
                <a className="web-link" {...link(`/projects/${decision.projectId}/runs/${run.id}`)}>
                  {run.title}
                </a>
              </dd>
            </div>
          )}
          {task && (
            <div>
              <dt>{t("runs.task")}</dt>
              <dd>
                <a className="web-link" {...link(`/projects/${decision.projectId}/board?task=${task.id}`)}>
                  #{task.number} {task.title}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </Card>
      {recent.length > 0 && (
        <Card title={t("decisions.recentActions")}>
          <ol className="web-timeline">
            {recent.map((e) =>
              e.kind === "tool_call" ? (
                <li key={e.id} data-tone={e.status === "pending" ? "warn" : e.status === "failed" ? "danger" : undefined}>
                  {e.title}
                </li>
              ) : null,
            )}
          </ol>
        </Card>
      )}
      {decision.kind === "permission" && (
        <Card title={t("decisions.policyTitle")}>
          <p className="web-p">{t("decisions.policyBody")}</p>
        </Card>
      )}
    </div>
  );
}
