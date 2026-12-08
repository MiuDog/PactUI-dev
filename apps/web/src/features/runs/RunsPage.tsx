import type { Decision, Run, RunStatus as RunStatusT } from "@pactui/protocol";
import { RUN_TERMINAL } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Chip,
  Composer,
  EmptyState,
  ErrorState,
  Inspector,
  ListItem,
  OfflineBanner,
  RunStatus,
  SectionHeader,
  Sidebar,
  Skeleton,
  StageHeader,
  useToast,
} from "@pactui/ui";
import { Bot, Cpu, FolderKanban, Layers, ListChecks, Play, Plus, Server, Square } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { InspectorSync } from "../../app/InspectorSync";
import { setLastProjectId, useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { openDecisions } from "../../data/agentCache";
import { useCancelRun, useDecisions, usePostRunMessage, useRunnerHealth, useRuns, useTranscript } from "../../data/agentQueries";
import { useProject, useTasks } from "../../data/queries";
import { useTranscriptRealtime } from "../../data/realtime";
import { DecisionView } from "../agents/DecisionView";
import { ACTIVE_RUN, formatDuration, harnessLabel, reasonLabel, useAgentNames, useRelativeTime } from "../agents/labels";
import { NewRunDrawer } from "../agents/NewRunDrawer";
import { WorkspaceCard } from "../agents/WorkspaceCard";
import { RunTranscript } from "./RunTranscript";

type Filter = "all" | "active" | "waiting" | "completed" | "failed";
const FILTERS: Record<Filter, (s: RunStatusT) => boolean> = {
  all: () => true,
  active: (s) => ACTIVE_RUN.includes(s),
  waiting: (s) => s === "waiting_decision",
  completed: (s) => s === "completed",
  failed: (s) => s === "failed" || s === "cancelled",
};

/** Attention queue (F-44 AC-2): waiting for a person → failed → recently completed. */
function attention(runs: Run[]): Run[] {
  const day = Date.now() - 86_400_000;
  return [
    ...runs.filter((r) => r.status === "waiting_decision"),
    ...runs.filter((r) => r.status === "failed"),
    ...runs.filter((r) => r.status === "completed" && new Date(r.updatedAt).getTime() > day),
  ];
}

function RunMeta({ run }: { run: Run }) {
  const { t } = useTranslation();
  if (run.origin === "external_session") return <Badge tone="dim">{t("agent.origin.external_session")}</Badge>;
  if (run.status === "waiting_decision") return <Badge tone="warn">{t("runs.needsYou")}</Badge>;
  return <RunStatus status={run.status} variant="dot" />;
}

export function RunsPage() {
  const { t } = useTranslation();
  const { projectId = "", runId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const link = useLink();
  const { team } = useSession();
  const project = useProject(projectId);
  const runs = useRuns(projectId);
  const decisions = useDecisions(projectId);
  const tasks = useTasks(projectId);
  const names = useAgentNames();
  const rel = useRelativeTime();
  const { health } = useRunnerHealth(team?.id);
  const [newOpen, setNewOpen] = useState(false);
  useTranscriptRealtime(project.data ? projectId : undefined);

  useEffect(() => {
    if (project.data) setLastProjectId(projectId);
  }, [project.data, projectId]);

  const filter = (params.get("status") as Filter | null) ?? "all";
  const all = useMemo(() => runs.data ?? [], [runs.data]);
  const visible = useMemo(() => all.filter((r) => FILTERS[filter](r.status)), [all, filter]);
  const count = (f: Filter) => all.filter((r) => FILTERS[f](r.status)).length;
  const selected = runId ? all.find((r) => r.id === runId) : undefined;
  const notFound = project.error instanceof PactApiError && project.error.status === 404;
  const readOnly = project.data?.status === "archived";
  const base = `/projects/${projectId}/runs`;
  const qs = filter === "all" ? "" : `?status=${filter}`;
  const canCreate = !readOnly && health === "online";

  /* ---------- sidebar ---------- */
  const filterItem = (f: Filter, label: string) => (
    <ListItem
      key={f}
      label={label}
      meta={runs.data ? count(f) || undefined : undefined}
      active={filter === f}
      onClick={() =>
        setParams(
          (p) => {
            const n = new URLSearchParams(p);
            if (f === "all") n.delete("status");
            else n.set("status", f);
            return n;
          },
          { replace: true },
        )
      }
    />
  );
  const sidebar = (
    <Sidebar title={project.data?.name ?? (project.isPending ? <Skeleton width="70%" /> : t("runs.title"))}>
      <SectionHeader label={t("runs.status")} />
      {filterItem("all", t("runs.filterAll"))}
      {filterItem("active", t("runs.filterActive"))}
      {filterItem("waiting", t("runs.filterWaiting"))}
      {filterItem("completed", t("runs.filterCompleted"))}
      {filterItem("failed", t("runs.filterFailed"))}
      <SectionHeader label={t("runs.title")} count={visible.length || undefined} />
      {runs.isPending && <Skeleton lines={5} />}
      {runs.data && !visible.length && <p className="web-muted web-pad">{t("runs.noneInFilter")}</p>}
      {visible.map((r) => (
        <ListItem
          key={r.id}
          icon={<RunStatus status={r.status} variant="dot" />}
          label={r.title}
          description={`${r.origin === "external_session" ? (r.externalName ?? t("agent.origin.external_session")) : names.sourceName(r.agentSourceId)} · ${rel(r.createdAt)}`}
          meta={r.origin === "external_session" ? <Badge tone="dim">{t("runs.external")}</Badge> : r.status === "waiting_decision" ? <Badge tone="warn">{t("runs.needsYou")}</Badge> : undefined}
          active={r.id === runId}
          {...link(`${base}/${r.id}${qs}`)}
        />
      ))}
    </Sidebar>
  );

  /* ---------- stage ---------- */
  const breadcrumb = (
    <Breadcrumb
      items={[
        { label: project.data?.name ?? "…", ...link(`/projects/${projectId}/board`) },
        ...(runId ? [{ label: t("runs.title"), ...link(`${base}${qs}`) }] : []),
      ]}
    />
  );
  const newButton = !readOnly && !notFound && (
    <Button variant="primary" icon={<Plus />} onClick={() => setNewOpen(true)} disabled={!canCreate} title={canCreate ? undefined : t("runners.offlineBanner")}>
      {t("runs.new")}
    </Button>
  );

  let stage;
  if (notFound) {
    stage = (
      <>
        <StageHeader title={t("runs.title")} inspectorToggle={false} />
        <div className="web-scroll web-center">
          <EmptyState icon={<FolderKanban />} title={t("board.notFound")} action={<Button {...link("/")}>{t("m2.backToOverview")}</Button>} />
        </div>
      </>
    );
  } else if (runId) {
    stage = <RunStage run={selected} loading={runs.isPending} error={runs.error} onRetry={() => void runs.refetch()} decisions={decisions.data ?? []} breadcrumb={breadcrumb} health={health} />;
  } else {
    const queue = attention(all);
    const active = all.filter((r) => ACTIVE_RUN.includes(r.status)).length;
    stage = (
      <>
        <StageHeader breadcrumb={breadcrumb} title={t("runs.overviewTitle")} meta={runs.data ? t("runs.summary", { count: all.length, active }) : undefined} actions={newButton} />
        <RunnerBanner health={health} />
        <div className="web-scroll">
          <div className="web-runs">
            {runs.isPending ? (
              <div className="web-run-grid" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} variant="block" height="120px" />
                ))}
              </div>
            ) : runs.error ? (
              <ErrorState title={t("runs.loadError")} description={errorMessage(runs.error, t("errors.network"))} details={errorDetails(runs.error)} onRetry={() => void runs.refetch()} retrying={runs.isFetching} />
            ) : !all.length ? (
              health === "none" ? (
                <EmptyState icon={<Server />} title={t("runners.emptyTitle")} description={t("runners.emptyBody")} action={<Button variant="primary" {...link("/settings/runners?pair=1")}>{t("runners.pair")}</Button>} />
              ) : (
                <EmptyState icon={<Play />} title={t("runs.emptyTitle")} description={t("runs.emptyBody")} action={canCreate && <Button variant="primary" icon={<Plus />} onClick={() => setNewOpen(true)}>{t("runs.new")}</Button>} />
              )
            ) : (
              <>
                {queue.length > 0 && filter === "all" && (
                  <Card title={t("runs.attention")} subtitle={t("runs.attentionLead")} padding="sm">
                    <div className="web-attention">
                      {queue.map((r) => (
                        <ListItem
                          key={r.id}
                          icon={<RunStatus status={r.status} variant="dot" />}
                          label={r.title}
                          description={names.sourceName(r.agentSourceId)}
                          meta={<Badge tone={r.status === "waiting_decision" ? "warn" : r.status === "failed" ? "danger" : "ok"}>{t(`runs.attention_${r.status}`)}</Badge>}
                          {...link(`${base}/${r.id}`)}
                        />
                      ))}
                    </div>
                  </Card>
                )}
                {visible.length ? (
                  <div className="web-run-grid">
                    {visible.map((r) => {
                      const task = r.taskId ? tasks.data?.find((x) => x.id === r.taskId) : undefined;
                      return (
                        <a key={r.id} className="web-run-card" data-status={r.status} {...link(`${base}/${r.id}${qs}`)}>
                          <span className="web-run-card__head">
                            <span className="web-run-card__title">{r.title}</span>
                            <RunStatus status={r.status} />
                          </span>
                          <span className="web-muted">
                            {r.origin === "external_session" ? (r.externalName ?? t("agent.origin.external_session")) : names.sourceName(r.agentSourceId)} · {rel(r.updatedAt)}
                          </span>
                          <span className="web-run-card__chips">
                            <Badge tone="dim">{t(`agent.origin.${r.origin}`)}</Badge>
                            {task && <Badge tone="info">#{task.number}</Badge>}
                            {r.status === "waiting_decision" && <Badge tone="warn">{t("runs.needsYou")}</Badge>}
                            {r.status === "failed" && r.stopReason && <span className="web-muted">{reasonLabel(t, r.stopReason)}</span>}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState size="sm" icon={<ListChecks />} title={t("runs.noneInFilter")} />
                )}
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  /* ---------- inspector ---------- */
  const inspector = selected ? (
    <Inspector title={t("overview.details")}>
      <RunDetails run={selected} decisions={openDecisions((decisions.data ?? []).filter((d) => d.runId === selected.id))} />
    </Inspector>
  ) : (
    <Inspector title={t("overview.details")}>
      {project.data && <WorkspaceCard project={project.data} readOnly={readOnly} />}
      {runs.data && (
        <Card title={t("runs.title")}>
          <dl className="web-dl">
            {(["running", "waiting_decision", "completed", "failed"] as const).map((s) => (
              <div key={s}>
                <dt>{t(`runStatus.${s}`)}</dt>
                <dd>{all.filter((r) => r.status === s).length}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      <Card title={t("runs.aboutTitle")}>
        <p className="web-p">{t("runs.aboutBody")}</p>
      </Card>
    </Inspector>
  );

  return (
    <>
      <AppFrame sidebar={sidebar} stage={<>{runId && <InspectorSync selectedId={selected ? runId : null} onClosed={() => {}} />}{stage}</>} inspector={inspector} />
      <NewRunDrawer projectId={projectId} open={newOpen} onOpenChange={setNewOpen} onCreated={(r) => navigate(`${base}/${r.id}`)} />
    </>
  );
}

/** Offline states for runs: no runner paired, or every runner offline (run creation disabled). */
export function RunnerBanner({ health }: { health: string }) {
  const { t } = useTranslation();
  const link = useLink();
  if (health === "offline") return <OfflineBanner kind="unavailable" message={t("runners.offlineBanner")} />;
  if (health === "none")
    return (
      <OfflineBanner
        kind="unavailable"
        message={
          <>
            {t("runners.noneBanner")}{" "}
            <a className="web-link" {...link("/settings/runners?pair=1")}>
              {t("runners.pair")}
            </a>
          </>
        }
      />
    );
  return null;
}

function RunStage({
  run,
  loading,
  error,
  onRetry,
  decisions,
  breadcrumb,
  health,
}: {
  run: Run | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  decisions: Decision[];
  breadcrumb: ReactNode;
  health: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const names = useAgentNames();
  const transcript = useTranscript(run?.id);
  const post = usePostRunMessage();
  const cancel = useCancelRun();
  const [draft, setDraft] = useState("");

  if (loading) return <><StageHeader breadcrumb={breadcrumb} title={<Skeleton width="240px" />} /><div className="web-scroll web-pad"><Skeleton lines={8} /></div></>;
  if (error && !run)
    return (
      <>
        <StageHeader breadcrumb={breadcrumb} title={t("runs.title")} />
        <div className="web-scroll web-center">
          <ErrorState title={t("runs.loadError")} description={errorMessage(error, t("errors.network"))} details={errorDetails(error)} onRetry={onRetry} />
        </div>
      </>
    );
  if (!run)
    return (
      <>
        <StageHeader breadcrumb={breadcrumb} title={t("runs.title")} />
        <div className="web-scroll web-center">
          <EmptyState icon={<Play />} title={t("runs.notFound")} />
        </div>
      </>
    );

  const external = run.origin === "external_session";
  const terminal = RUN_TERMINAL.includes(run.status);
  const closed = run.status === "failed" || run.status === "cancelled";
  const runDecisions = decisions.filter((d) => d.runId === run.id);
  const send = async (text: string) => {
    try {
      await post.mutateAsync({ run, text });
      setDraft("");
    } catch (e) {
      toast.show({ title: t("runs.sendFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" });
    }
  };
  const placeholder = external ? t("runs.externalReadOnly") : closed ? t("runs.closedPlaceholder") : run.status === "completed" ? t("runs.followUpPlaceholder") : t("runs.composerPlaceholder");

  return (
    <>
      <StageHeader
        breadcrumb={breadcrumb}
        title={run.title}
        meta={<RunStatus status={run.status} />}
        actions={
          !terminal &&
          !external && (
            <Button
              icon={<Square />}
              loading={cancel.isPending}
              onClick={() => cancel.mutate(run, { onError: (e) => toast.show({ title: t("runs.cancelFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" }) })}
            >
              {t("runs.cancel")}
            </Button>
          )
        }
      />
      {!terminal && !external && health !== "online" && health !== "loading" && <OfflineBanner kind="unavailable" message={t("runs.runnerLost")} />}
      <div className="web-scroll">
        <div className="web-reading">
          {transcript.isPending ? (
            <Skeleton lines={8} />
          ) : transcript.error ? (
            <ErrorState title={t("runs.transcriptError")} description={errorMessage(transcript.error, t("errors.network"))} onRetry={() => void transcript.refetch()} />
          ) : transcript.data.entries.length ? (
            <RunTranscript run={run} entries={transcript.data.entries} decisions={runDecisions} />
          ) : (
            <EmptyState size="sm" icon={<Bot />} title={t("runs.transcriptEmpty")} />
          )}
        </div>
      </div>
      <div className="web-composer-dock">
        <div className="web-reading web-reading--composer">
          <Composer
            value={draft}
            onValueChange={setDraft}
            onSend={send}
            placeholder={placeholder}
            label={t("runs.composerLabel")}
            disabled={external || closed}
            sending={post.isPending}
            chips={
              <>
                <Chip icon={<Layers />}>{harnessLabel(t, run.harness)}</Chip>
                {!external && <Chip icon={<Bot />}>{names.sourceName(run.agentSourceId)}</Chip>}
                {run.environmentId && <Chip icon={<Cpu />}>{names.envName(run.environmentId)}</Chip>}
              </>
            }
          />
        </div>
      </div>
    </>
  );
}

function RunDetails({ run, decisions }: { run: Run; decisions: Decision[] }) {
  const { t, i18n } = useTranslation();
  const link = useLink();
  const names = useAgentNames();
  const rel = useRelativeTime();
  const tasks = useTasks(run.projectId);
  const task = run.taskId ? tasks.data?.find((x) => x.id === run.taskId) : undefined;
  const num = new Intl.NumberFormat(i18n.language);
  return (
    <div className="web-task">
      <div className="web-task__head">
        <span className="web-task__num">{t("runs.run")}</span>
        <h2 className="web-h3">{run.title}</h2>
        <div className="web-task__badges">
          <RunStatus status={run.status} />
          <Badge tone="dim">{t(`agent.origin.${run.origin}`)}</Badge>
        </div>
      </div>
      {decisions.length > 0 && (
        <Card title={t("runs.waitingForYou")} subtitle={String(decisions.length)}>
          <div className="web-stack">
            {decisions.map((d) => (
              <DecisionView key={d.id} decision={d} compact showSource={false} hideRun />
            ))}
          </div>
        </Card>
      )}
      <Card title={t("runs.details")}>
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("runs.agentSource")}</dt>
            <dd>{run.origin === "external_session" ? (run.externalName ?? "—") : names.sourceName(run.agentSourceId)}</dd>
          </div>
          <div>
            <dt>{t("runs.harness")}</dt>
            <dd>{harnessLabel(t, run.harness)}</dd>
          </div>
          <div>
            <dt>{t("runs.environment")}</dt>
            <dd>{run.environmentId ? names.envName(run.environmentId) : "—"}</dd>
          </div>
          <div>
            <dt>{t("runs.task")}</dt>
            <dd>{task ? <a className="web-link" {...link(`/projects/${run.projectId}/board?task=${task.id}`)}>#{task.number} {task.title}</a> : "—"}</dd>
          </div>
          <div>
            <dt>{t("runs.createdBy")}</dt>
            <dd>{names.actorName(run.createdBy)}</dd>
          </div>
          <div>
            <dt>{t("runs.created")}</dt>
            <dd>{rel(run.createdAt)}</dd>
          </div>
          {run.stopReason && (
            <div>
              <dt>{t("runs.stopReason")}</dt>
              <dd>{reasonLabel(t, run.stopReason)}</dd>
            </div>
          )}
        </dl>
      </Card>
      <Card title={t("runs.usage")}>
        <dl className="web-dl">
          <div>
            <dt>{t("runs.inputTokens")}</dt>
            <dd>{num.format(run.usage.inputTokens)}</dd>
          </div>
          <div>
            <dt>{t("runs.outputTokens")}</dt>
            <dd>{num.format(run.usage.outputTokens)}</dd>
          </div>
          <div>
            <dt>{t("runs.duration")}</dt>
            <dd>{run.usage.durationMs ? formatDuration(t, run.usage.durationMs) : "—"}</dd>
          </div>
          <div>
            <dt>{t("runs.cost")}</dt>
            <dd>{run.usage.costUsd !== undefined ? `US$${run.usage.costUsd.toFixed(3)}` : "—"}</dd>
          </div>
        </dl>
      </Card>
      <Card title={t("runs.sessions")} subtitle={String(run.sessions.length)}>
        {run.sessions.length ? (
          <ul className="web-plain-list">
            {run.sessions.map((s, i) => (
              <li key={s} className="web-mono">
                {t("runs.sessionN", { n: i + 1 })} · {s.slice(-8)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="web-muted">{t("runs.noSessions")}</p>
        )}
      </Card>
    </div>
  );
}
