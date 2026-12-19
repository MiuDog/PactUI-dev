import type { Module, Project, Run } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import {
  Badge,
  Button,
  Card,
  Composer,
  EmptyState,
  Inspector,
  ListItem,
  RunStatus,
  SectionHeader,
  Sidebar,
  Skeleton,
  StageHeader,
  Tabs,
  useToast,
} from "@pactui/ui";
import { Blocks, Check, FolderPlus, Inbox, MessageSquare, Monitor, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { getLastProjectId, useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useDecisionsOf, useRunners, useRunsOf } from "../../data/agentQueries";
import { useProjects } from "../../data/queries";
import { useInstalledModules, useModuleAdmin, useModuleCatalogue } from "../../data/workspaceQueries";
import { useWorkspace } from "../../workspace/workspaceStore";
import { DecisionView } from "../agents/DecisionView";
import { NewRunDrawer } from "../agents/NewRunDrawer";
import { CreateProjectDrawer } from "../overview/CreateProjectDrawer";
import { ACTIVE_RUN, defaultView, getStoredView, searchModules, storeView, type HomeView } from "./homeModel";

type Level = "rail" | "enable";

const FOLDED_INTO_HOME = new Set(["pactui.overview", "pactui.decisions"]);

interface Exchange {
  id: number;
  text: string;
}

/** One module found in the catalogue, with the level choice (D: the agent enables, the user picks the level). */
function ModuleOffer({ module, onRail, installed }: { module: Module; onRail: boolean; installed: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { workspace, addInterface } = useWorkspace();
  const admin = useModuleAdmin(workspace.id);
  const hasInterface = module.manifest.interfaces.length > 0;
  const [level, setLevel] = useState<Level>(hasInterface ? "rail" : "enable");
  const [done, setDone] = useState(false);
  const busy = admin.install.isPending || admin.setStatus.isPending;

  const enable = async () => {
    try {
      if (!installed) await admin.install.mutateAsync({ moduleId: module.id, version: module.version, capabilities: module.manifest.capabilities, reads: module.manifest.reads });
      else await admin.setStatus.mutateAsync({ moduleId: module.id, status: "enabled" });
      if (level === "rail" && hasInterface && !onRail) addInterface(module.id);
      setDone(true);
      toast.show({ tone: "ok", title: t("mod.enabled", { name: module.manifest.name }) });
    } catch (err) {
      toast.show({ tone: "danger", title: t("mod.failed"), description: err instanceof PactApiError ? err.message : String(err) });
    }
  };

  const ready = done || (installed && onRail);
  return (
    <div className="web-home-offer">
      <div className="web-row">
        <Blocks aria-hidden="true" className="web-inline-icon" />
        <strong>{module.manifest.name}</strong>
        <span className="web-muted">v{module.manifest.displayVersion ?? module.version}</span>
        {ready && <Badge tone="ok">{t("home.enabledBadge")}</Badge>}
      </div>
      {module.manifest.description && <p className="web-muted web-home-offer__desc">{module.manifest.description}</p>}
      {!ready && (
        <>
          <fieldset className="web-home-levels">
            <legend>{t("home.levelLegend")}</legend>
            {hasInterface && (
              <label>
                <input type="radio" name={`lv-${module.id}`} checked={level === "rail"} onChange={() => setLevel("rail")} />
                {t("home.levelRail")}
              </label>
            )}
            <label>
              <input type="radio" name={`lv-${module.id}`} checked={level === "enable"} onChange={() => setLevel("enable")} />
              {t("home.levelEnable")}
            </label>
          </fieldset>
          <div className="web-row">
            <Button variant="primary" size="sm" loading={busy} onClick={() => void enable()}>
              {t("home.enable")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function HomePage() {
  const { t } = useTranslation();
  const link = useLink();
  const { team } = useSession();
  const { workspace } = useWorkspace();
  const [params, setParams] = useSearchParams();

  const projects = useProjects(team?.id);
  const list = useMemo(() => projects.data ?? [], [projects.data]);
  const active = useMemo(() => list.filter((p) => p.status === "active"), [list]);
  const activeIds = useMemo(() => active.map((p) => p.id), [active]);
  const decisions = useDecisionsOf(activeIds);
  const runQueries = useRunsOf(activeIds);
  const runners = useRunners(team?.id);
  const catalogue = useModuleCatalogue();
  const installed = useInstalledModules(workspace.id);

  const runs = useMemo(() => runQueries.flatMap((q) => q.data ?? []), [runQueries]);
  const liveRuns = runs.filter((r) => ACTIVE_RUN.includes(r.status));
  const projectName = useMemo(() => new Map(list.map((p) => [p.id, p.name])), [list]);
  const loaded = !projects.isPending && !decisions.isPending && runQueries.every((q) => !q.isPending);

  // View: ?view= wins, then the user's own pick, then the default rule (frozen on first load so it never flips under them).
  const [auto] = useState<{ v: HomeView | null }>({ v: null });
  if (auto.v === null && loaded) auto.v = defaultView({ runs: runs.length, openDecisions: decisions.open.length });
  const param = params.get("view");
  const view: HomeView | null = param === "chat" || param === "inbox" ? param : (getStoredView(workspace.id) ?? auto.v);
  const setView = (v: string) => {
    storeView(workspace.id, v as HomeView);
    setParams((p) => {
      const n = new URLSearchParams(p);
      n.set("view", v);
      return n;
    }, { replace: true });
  };

  // Drawers: new project (?new=project, also used by other pages) and new run.
  const createOpen = params.get("new") === "project";
  const setCreateOpen = (o: boolean) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (o) n.set("new", "project");
      else n.delete("new");
      return n;
    }, { replace: true });
  const last = getLastProjectId();
  const runProject: Project | undefined = active.find((p) => p.id === last) ?? active[0];
  const [runPrompt, setRunPrompt] = useState<string | null>(null);

  // Conversation (this page's session only).
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const ask = (text: string) => setExchanges((xs) => [...xs, { id: xs.length + 1, text }]);

  const onRail = new Set(workspace.interfaces);
  const installedIds = new Map((installed.data ?? []).map((i) => [i.moduleId, i.status]));
  // Already on the rail, or folded into home (overview and decisions live in the inbox now): not offered.
  const candidates = (catalogue.data ?? []).filter((m) => !(onRail.has(m.id) && installedIds.get(m.id) !== "disabled") && !FOLDED_INTO_HOME.has(m.id));
  const lastRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (exchanges.length) lastRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [exchanges.length]);

  const steps = [
    { id: "module", done: workspace.interfaces.length > 1 },
    { id: "project", done: list.length > 0 },
    { id: "run", done: runs.length > 0 },
    { id: "runner", done: (runners.data?.length ?? 0) > 0 },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  const starter = (id: string, icon: ReactNode, onClick: () => void, href?: string) => {
    const done = steps.find((s) => s.id === id)?.done;
    const body = (
      <>
        <span className="web-home-starter__icon" aria-hidden="true">
          {done ? <Check /> : icon}
        </span>
        <span className="web-home-starter__text">
          <strong>{t(`home.starter.${id}.title`)}</strong>
          <span className="web-muted">{t(`home.starter.${id}.body`)}</span>
        </span>
      </>
    );
    return href ? (
      <a key={id} className="web-home-starter" data-done={done ? "" : undefined} {...link(href)}>
        {body}
      </a>
    ) : (
      <button key={id} type="button" className="web-home-starter" data-done={done ? "" : undefined} onClick={onClick}>
        {body}
      </button>
    );
  };

  /* ---------- chat ---------- */
  const reply = (x: Exchange, i: number) => {
    const found = x.text ? searchModules(candidates, x.text) : candidates.slice(0, 3);
    return (
      <div key={x.id} className="web-home-exchange" ref={i === exchanges.length - 1 ? lastRef : undefined}>
        {x.text && <div className="web-home-bubble">{x.text}</div>}
        <Card className="web-home-answer">
          <p className="web-home-answer__lead">{found.length ? t("home.foundModules", { count: found.length }) : t("home.noModules")}</p>
          {found.map((m) => (
            <ModuleOffer key={m.id} module={m} onRail={onRail.has(m.id)} installed={installedIds.has(m.id)} />
          ))}
          <p className="web-muted web-home-answer__note">{t("home.agentLimit")}</p>
          {x.text && (
            <div className="web-row">
              {runProject ? (
                <Button icon={<Play />} onClick={() => setRunPrompt(x.text)}>
                  {t("home.runIt", { project: runProject.name })}
                </Button>
              ) : (
                <Button icon={<FolderPlus />} onClick={() => setCreateOpen(true)}>
                  {t("home.needProject")}
                </Button>
              )}
            </div>
          )}
        </Card>
      </div>
    );
  };

  const chat = (
    <div className="web-scroll">
      <div className="web-home" data-empty={exchanges.length ? undefined : ""}>
        {decisions.open.length > 0 && (
          <button type="button" className="web-home-hint" onClick={() => setView("inbox")}>
            <Inbox aria-hidden="true" className="web-inline-icon" />
            {t("home.inboxHint", { count: decisions.open.length })}
          </button>
        )}
        {!exchanges.length && (
          <div className="web-home-hero">
            <h1>{t("home.ready", { name: workspace.name })}</h1>
            <p className="web-muted">{t("home.lead")}</p>
          </div>
        )}
        {doneCount < steps.length && (
          <section aria-labelledby="home-start" className="web-home-start">
            <h2 id="home-start" className="web-home-start__title">
              {t("home.startProgress", { done: doneCount, total: steps.length })}
            </h2>
            <div className="web-home-starters">
              {starter("module", <Blocks />, () => ask(""))}
              {starter("project", <FolderPlus />, () => setCreateOpen(true))}
              {starter("run", <Play />, () => (runProject ? setRunPrompt("") : setCreateOpen(true)))}
              {starter("runner", <Monitor />, () => undefined, "/settings/runners")}
            </div>
          </section>
        )}
        {exchanges.map(reply)}
        <Composer label={t("home.composerLabel")} placeholder={t("home.composerPlaceholder")} onSend={(text) => ask(text.trim())} />
      </div>
    </div>
  );

  /* ---------- inbox ---------- */
  const inbox =
    decisions.open.length || liveRuns.length ? (
      <div className="web-scroll">
        <div className="web-home-inbox">
          <p className="web-muted">{t("home.inboxSummary", { decisions: decisions.open.length, runs: liveRuns.length })}</p>
          {decisions.open.length > 0 && (
            <section className="web-stack" aria-labelledby="home-needs">
              <SectionHeader label={<span id="home-needs">{t("home.needsYou")}</span>} count={decisions.open.length} />
              {decisions.open.map((d) => (
                <DecisionView key={d.id} decision={d} />
              ))}
            </section>
          )}
          {liveRuns.length > 0 && (
            <section aria-labelledby="home-live">
              <SectionHeader label={<span id="home-live">{t("home.inProgress")}</span>} count={liveRuns.length} />
              <Card padding="sm">
                {liveRuns.map((r: Run) => (
                  <ListItem key={r.id} label={r.title || t("home.untitledRun")} description={projectName.get(r.projectId)} meta={<RunStatus status={r.status} />} {...link(`/projects/${r.projectId}/runs/${r.id}`)} />
                ))}
              </Card>
            </section>
          )}
        </div>
      </div>
    ) : (
      <div className="web-scroll web-center">
        <EmptyState icon={<Inbox />} title={t("home.inboxEmptyTitle")} description={t("home.inboxEmptyBody")} action={<Button onClick={() => setView("chat")}>{t("home.toChat")}</Button>} />
      </div>
    );

  /* ---------- frame ---------- */
  const sidebar = (
    <Sidebar title={workspace.name}>
      <ListItem icon={<MessageSquare />} label={t("home.chat")} active={view === "chat"} onClick={() => setView("chat")} />
      <ListItem icon={<Inbox />} label={t("home.inbox")} meta={decisions.open.length || undefined} active={view === "inbox"} onClick={() => setView("inbox")} />
      <SectionHeader label="Project" count={active.length} />
      {projects.isPending ? (
        <Skeleton lines={3} label={t("app.loading")} />
      ) : (
        active.map((p) => <ListItem key={p.id} label={p.name} {...link(`/projects/${p.id}/board`)} />)
      )}
      <ListItem icon={<FolderPlus />} label={t("overview.newProject")} onClick={() => setCreateOpen(true)} />
    </Sidebar>
  );

  const stage = (
    <>
      <StageHeader
        breadcrumb={workspace.name}
        title={t("nav.homeTab")}
        inspectorToggle={view === "inbox"}
        actions={
          view && (
            <Tabs
              label={t("home.viewLabel")}
              value={view}
              onValueChange={setView}
              items={[
                { value: "chat", label: t("home.chat") },
                { value: "inbox", label: t("home.inbox") },
              ]}
            />
          )
        }
      />
      {view === null ? (
        <div className="web-scroll web-center" aria-busy="true">
          <Skeleton lines={3} label={t("app.loading")} />
        </div>
      ) : view === "chat" ? (
        chat
      ) : (
        inbox
      )}
    </>
  );

  const inspector =
    view === "inbox" ? (
      <Inspector title={t("home.agentTab")}>
        <Card>
          <p className="web-muted">{t("home.agentSide")}</p>
          <Composer
            label={t("home.composerLabel")}
            placeholder={t("home.sidePlaceholder")}
            onSend={(text) => {
              setView("chat");
              ask(text.trim());
            }}
          />
        </Card>
      </Inspector>
    ) : undefined;

  return (
    <>
      <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} defaultInspectorOpen={view === "inbox"} />
      <CreateProjectDrawer teamId={team?.id} open={createOpen} onOpenChange={setCreateOpen} />
      {runProject && <NewRunDrawer projectId={runProject.id} open={runPrompt !== null} onOpenChange={(o) => !o && setRunPrompt(null)} initialPrompt={runPrompt ?? ""} />}
    </>
  );
}
