import type { AcceptanceCriterion, CoreView, Decision, Project, Task } from "@pactui/protocol";
import { Badge, Button, Card, Checkbox, EmptyState, ErrorState, Inspector, ListItem, Progress, SectionHeader, Sidebar, Skeleton, StageHeader, useToast } from "@pactui/ui";
import { ArrowLeft, Check, Cpu, FolderKanban, ListChecks, Plus, Puzzle } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useNavigate, useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { errorMessage } from "../../app/FullPageError";
import { getLastProjectId, setLastProjectId } from "../../app/links";
import { useSession } from "../../app/session";
import { client } from "../../data/client";
import { useDecisions } from "../../data/agentQueries";
import { useCreateTask, useProjects, useTasks, useTransitionTask, useUpdateTask } from "../../data/queries";
import { useCore, useInvokeAction, useSopStates, type SopState } from "../../data/workspaceQueries";
import { DecisionView } from "../agents/DecisionView";
import { SOP_STEPS } from "./sopContent";
import { TASK_TYPES, markTone, typeById, type MarkKind, type SubStep, type TypeId } from "./sopModel";
import { useQueryClient } from "@tanstack/react-query";

type StepState = "done" | "current" | "waiting" | "todo";
const STATE_TONE: Record<StepState, "ok" | "info" | "warn" | "dim"> = { done: "ok", current: "info", waiting: "warn", todo: "dim" };
const MARKS: MarkKind[] = ["has", "partial", "planned", "none", "practice"];
const SOP = "pactui.sop";

/** A task as the SOP page sees it: the task plus its SOP state (type, step), if classified. */
export interface SopTask {
  task: Task;
  state: SopState | null;
}

export function mergeSop(tasks: Task[], states: SopState[]): SopTask[] {
  const byTask = new Map(states.map((s) => [s.taskId, s]));
  return tasks.filter((t) => t.status !== "cancelled").map((task) => ({ task, state: byTask.get(task.id) ?? null }));
}

/** A decision belongs to the step written in its context (`sopStep`), else to the task's current step. */
export function decisionStep(d: Decision, current: number): number {
  const n = Number((d.context as { sopStep?: unknown }).sopStep);
  return n >= 1 && n <= 8 ? n : current;
}

/** What this step does with the workspace's core capabilities (steps 4 and 5 use them). */
function coreLine(t: TFunction, core: CoreView | undefined, n: number): string | null {
  if (!core) return null;
  if (n === 4)
    return core.agents.length ? t("ws.atStep4", { agents: core.agents.map((a) => a.name).join("、"), runtime: core.runtime?.name ?? t("ws.notSet") }) : t("ws.atStep4None");
  if (n === 5) return core.llm ? t("ws.atStep5", { llm: `${t(`ws.provider_${core.llm.provider}`)} · ${core.llm.model}` }) : t("ws.atStep5None");
  return null;
}

/**
 * The unified SOP (docs/sop/) as a work interface of the `pactui.sop` module: tasks of a project with
 * the module attached, each with its type and step from the module's `task_state` records, its
 * acceptance criteria and its open decisions, all read from and written to the server.
 */
export function SopPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { workspace } = useSession();
  const W = workspace?.id;
  const [params, setParams] = useSearchParams();
  const projects = useProjects(W);
  const core = useCore(W);
  const active = (projects.data ?? []).filter((p) => p.status === "active");
  const withSop = active.filter((p) => p.modules.some((m) => m.id === SOP));
  const wanted = params.get("project") ?? getLastProjectId();
  const project: Project | undefined = active.find((p) => p.id === wanted) ?? withSop[0] ?? active[0];
  const attached = !!project?.modules.some((m) => m.id === SOP);
  const tasks = useTasks(attached ? project?.id : undefined);
  const states = useSopStates(W, attached ? project?.id : undefined);
  const decisions = useDecisions(attached ? project?.id : undefined);
  const invoke = useInvokeAction(project?.id);
  const createTask = useCreateTask(project?.id ?? "");
  const updateTask = useUpdateTask(project?.id ?? "");
  const transition = useTransitionTask(project?.id ?? "");
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [attaching, setAttaching] = useState(false);

  const list = useMemo(() => mergeSop(tasks.data ?? [], states.data ?? []), [tasks.data, states.data]);
  const picking = params.get("new") === "1";
  const typeFilter = params.get("type") as TypeId | null;
  const selected = list.find((x) => x.task.id === params.get("task")) ?? list.find((x) => x.state) ?? list[0];
  const sopStep = selected?.state?.step ?? 1;
  const stepParam = Number(params.get("step"));
  const stepN = selected?.state ? (stepParam >= 1 && stepParam <= 8 ? stepParam : sopStep) : 1;
  const step = SOP_STEPS[stepN - 1]!;

  const go = (next: Record<string, string | null>) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(next)) if (v === null) n.delete(k);
        else n.set(k, v);
        return n;
      },
      { replace: true },
    );
  const fail = (e: unknown) => toast.show({ title: errorMessage(e, t("errors.network")), tone: "danger" });

  const openOf = (x: SopTask) => (decisions.data ?? []).filter((d) => d.taskId === x.task.id && d.status === "open");
  const openAt = (x: SopTask, n: number) => openOf(x).filter((d) => decisionStep(d, x.state?.step ?? 1) === n);
  const finished = (x: SopTask) => x.task.status === "done" && (x.state?.step ?? 0) >= 8;
  const stateOf = (x: SopTask, n: number): StepState => {
    const cur = x.state?.step ?? 1;
    if (finished(x) || n < cur) return "done";
    if (n > cur) return "todo";
    return openAt(x, n).length ? "waiting" : "current";
  };
  const stepLabel = (n: number) => (SOP_STEPS[n - 1] ? t("sop.stepName", { n, name: SOP_STEPS[n - 1]!.name }) : t("sop.finished"));

  const classify = async (x: SopTask | null, type: TypeId) => {
    try {
      let task = x?.task;
      if (!task) {
        const info = typeById(type);
        task = await createTask.mutateAsync({ title: t("sop.newTaskTitle", { name: info.name }), description: "", acceptanceCriteria: [], labels: [] });
      }
      await invoke.mutateAsync({ actionId: `${SOP}.classify`, input: { taskId: task.id, type } });
      go({ new: null, type: null, task: task.id, step: null });
    } catch (e) {
      fail(e);
    }
  };

  const completeStep = async () => {
    if (!selected?.state) return;
    try {
      if (selected.state.step < 8) {
        if (selected.task.status === "todo") await transition.mutateAsync({ task: selected.task, to: "in_progress" });
        await invoke.mutateAsync({ actionId: `${SOP}.advance`, input: { taskId: selected.task.id, direction: "forward" } });
        go({ step: String(selected.state.step + 1) });
      } else {
        // Step 8 done: the task itself is done.
        let task = selected.task;
        if (task.status === "todo") task = await transition.mutateAsync({ task, to: "in_progress" });
        if (task.status !== "done") await transition.mutateAsync({ task, to: "done" });
      }
    } catch (e) {
      fail(e);
    }
  };

  const toggleCriterion = (c: AcceptanceCriterion, met: boolean) =>
    selected &&
    updateTask.mutate(
      { task: selected.task, patch: { acceptanceCriteria: selected.task.acceptanceCriteria.map((x) => (x.id === c.id ? { ...x, met } : x)) } },
      { onError: fail },
    );

  const attach = async () => {
    if (!project) return;
    setAttaching(true);
    try {
      await client.modules.attach(project.id, { moduleId: SOP });
      await qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      fail(e);
    } finally {
      setAttaching(false);
    }
  };

  const markShort = (s: SubStep) => (s.mark.kind === "planned" && s.mark.milestone ? s.mark.milestone : t(`sop.markShort_${s.mark.kind}`));
  const subStepList = (items: SubStep[], prefix: string) => (
    <ul className="web-sop-substeps">
      {items.map((s, i) => {
        const key = `${selected?.task.id}:${stepN}:${prefix}${i}`;
        return (
          <li key={key}>
            <Checkbox
              label={s.text}
              description={
                <span className="web-sop-mark">
                  <Badge tone={markTone(s.mark.kind)}>{markShort(s)}</Badge>
                  <span className="web-muted">
                    {s.mark.text}；{t("sop.basis")}：{s.basis}
                  </span>
                </span>
              }
              checked={checked.has(key)}
              onCheckedChange={(on) =>
                setChecked((prev) => {
                  const n = new Set(prev);
                  if (on) n.add(key);
                  else n.delete(key);
                  return n;
                })
              }
            />
          </li>
        );
      })}
    </ul>
  );

  const classified = list.filter((x) => x.state && (!typeFilter || x.state.type === typeFilter));
  const unclassified = typeFilter ? [] : list.filter((x) => !x.state);

  const taskItem = (x: SopTask) => {
    const waiting = openOf(x).length;
    return (
      <ListItem
        key={x.task.id}
        icon={<ListChecks />}
        label={x.task.title}
        description={x.state ? `${t("sop.typeLabel", { id: x.state.type })} · ${finished(x) ? t("sop.finished") : stepLabel(x.state.step)}` : `#${x.task.number}`}
        meta={waiting ? <Badge tone="warn" count={waiting} /> : undefined}
        active={!picking && selected?.task.id === x.task.id}
        onClick={() => go({ new: null, task: x.task.id, step: null })}
      />
    );
  };

  const sidebar = (
    <Sidebar title={t("sop.title")}>
      {active.length > 1 && (
        <>
          <SectionHeader label={t("sop.projects")} count={active.length} />
          {active.map((p) => (
            <ListItem
              key={p.id}
              icon={<FolderKanban />}
              label={p.name}
              meta={p.modules.some((m) => m.id === SOP) ? undefined : t("sop.notAttachedShort")}
              active={project?.id === p.id}
              onClick={() => {
                setLastProjectId(p.id);
                go({ project: p.id, task: null, step: null, new: null });
              }}
            />
          ))}
        </>
      )}
      <SectionHeader label={t("sop.tasks")} count={classified.length} />
      {classified.map(taskItem)}
      {unclassified.length > 0 && (
        <>
          <SectionHeader label={t("sop.unclassified")} count={unclassified.length} />
          {unclassified.map(taskItem)}
        </>
      )}
      <SectionHeader label={t("sop.types")} />
      <ListItem label={t("sop.allTypes")} meta={list.filter((x) => x.state).length} active={!typeFilter} onClick={() => go({ type: null })} />
      {TASK_TYPES.map((ty) => (
        <ListItem key={ty.id} label={`${ty.id}　${ty.name}`} meta={list.filter((x) => x.state?.type === ty.id).length || undefined} active={typeFilter === ty.id} onClick={() => go({ type: typeFilter === ty.id ? null : ty.id })} />
      ))}
    </Sidebar>
  );

  const newButton = (
    <Button size="sm" variant="primary" icon={<Plus />} disabled={!attached} onClick={() => go({ new: "1" })}>
      {t("sop.newTask")}
    </Button>
  );

  const typePicker = (forTask: SopTask | null) => (
    <ul className="web-sop-types" aria-label={t("sop.types")}>
      {TASK_TYPES.map((ty) => (
        <li key={ty.id}>
          <Card
            as="div"
            interactive
            role="button"
            tabIndex={0}
            title={`${ty.id}　${ty.name}`}
            subtitle={t("sop.examplesCount", { count: ty.examples.length })}
            onClick={() => void classify(forTask, ty.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), void classify(forTask, ty.id))}
          >
            <dl className="web-dl web-dl--stack">
              <div>
                <dt>{t("sop.delivers")}</dt>
                <dd>{ty.delivers}</dd>
              </div>
              <div>
                <dt>{t("sop.doneWhen")}</dt>
                <dd>{ty.doneWhen}</dd>
              </div>
            </dl>
          </Card>
        </li>
      ))}
    </ul>
  );

  const loading = projects.isPending || (attached && (tasks.isPending || states.isPending));
  const loadError = projects.error ?? tasks.error ?? states.error;

  let stage;
  if (loading) {
    stage = (
      <>
        <StageHeader breadcrumb={workspace?.name} title={t("sop.title")} />
        <div className="web-scroll web-reading web-reading--pad">
          <Skeleton lines={6} label={t("app.loading")} />
        </div>
      </>
    );
  } else if (loadError) {
    stage = (
      <>
        <StageHeader breadcrumb={workspace?.name} title={t("sop.title")} />
        <div className="web-scroll web-center">
          <ErrorState title={t("errors.generic")} description={errorMessage(loadError, t("errors.network"))} onRetry={() => void projects.refetch()} retryLabel={t("errors.retry")} />
        </div>
      </>
    );
  } else if (!project) {
    stage = (
      <>
        <StageHeader breadcrumb={workspace?.name} title={t("sop.title")} />
        <div className="web-scroll web-center">
          <EmptyState icon={<FolderKanban />} title={t("sop.noProject")} description={t("sop.noProjectBody")} action={<Button onClick={() => navigate("/?new=project")}>{t("overview.newProject")}</Button>} />
        </div>
      </>
    );
  } else if (!attached) {
    stage = (
      <>
        <StageHeader breadcrumb={workspace?.name} title={project.name} />
        <div className="web-scroll web-center">
          <EmptyState
            icon={<Puzzle />}
            title={t("sop.notAttached", { name: project.name })}
            description={t("sop.notAttachedBody")}
            action={
              <Button loading={attaching} onClick={() => void attach()}>
                {t("sop.attach")}
              </Button>
            }
          />
        </div>
      </>
    );
  } else if (picking) {
    stage = (
      <>
        <StageHeader
          breadcrumb={project.name}
          title={t("sop.pickTitle")}
          actions={
            <Button size="sm" variant="ghost" icon={<ArrowLeft />} onClick={() => go({ new: null })}>
              {t("sop.back")}
            </Button>
          }
        />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <p className="web-p web-muted">{t("sop.pickLead")}</p>
            {typePicker(null)}
          </div>
        </div>
      </>
    );
  } else if (!selected) {
    stage = (
      <>
        <StageHeader breadcrumb={project.name} title={t("sop.title")} actions={newButton} />
        <div className="web-scroll web-center">
          <EmptyState icon={<ListChecks />} title={t("sop.emptyTitle")} description={t("sop.emptyBody")} />
        </div>
      </>
    );
  } else if (!selected.state) {
    stage = (
      <>
        <StageHeader breadcrumb={`${project.name} · #${selected.task.number}`} title={selected.task.title} actions={newButton} />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <p className="web-p web-muted">{t("sop.classifyLead")}</p>
            {typePicker(selected)}
          </div>
        </div>
      </>
    );
  } else {
    const x = selected;
    const st = x.state!;
    const info = typeById(st.type);
    const typed = step.byType[st.type];
    const open = openAt(x, stepN);
    const stepDecisions = (decisions.data ?? []).filter((d) => d.taskId === x.task.id && decisionStep(d, st.step) === stepN);
    const criteria = x.task.acceptanceCriteria;
    const met = criteria.filter((c) => c.met).length;
    const showCriteria = stepN === 2 || stepN === 5 || stepN === 6;
    const done = finished(x);
    const busy = invoke.isPending || transition.isPending;
    stage = (
      <>
        <StageHeader
          breadcrumb={`${project.name} · #${x.task.number}`}
          title={x.task.title}
          meta={<Badge tone="info">{`${t("sop.typeLabel", { id: st.type })}　${info.name}`}</Badge>}
          actions={newButton}
        />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <nav aria-label={t("sop.steps")}>
              <ol className="web-sop-steps">
                {SOP_STEPS.map((s) => {
                  const state = stateOf(x, s.n);
                  return (
                    <li key={s.n}>
                      <button type="button" className="web-sop-step" data-state={state} aria-current={s.n === stepN ? "step" : undefined} onClick={() => go({ step: String(s.n) })}>
                        <span className="web-sop-step__n">{s.n}</span>
                        <span className="web-sop-step__name">{s.name}</span>
                        <Badge tone={STATE_TONE[state]} dot>
                          {t(`sop.stepState_${state}`)}
                        </Badge>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            <Card title={stepLabel(stepN)} subtitle={step.purpose}>
              <SectionHeader level={3} label={t("sop.generic")} count={step.generic.length} />
              {subStepList(step.generic, "g")}
              <SectionHeader level={3} label={t("sop.typeSpecific", { id: st.type, name: info.name })} count={typed?.length ?? 0} />
              {typed ? subStepList(typed, "t") : <p className="web-p web-muted">{t("sop.typeSpecificNone")}</p>}
              {coreLine(t, core.data, stepN) && (
                <p className="web-sop-core">
                  <Badge tone="info">{t("ws.core")}</Badge>
                  <span>{coreLine(t, core.data, stepN)}</span>
                </p>
              )}
            </Card>

            {showCriteria && (
              <Card title={t("sop.criteria")} subtitle={t("sop.criteriaHint")}>
                {criteria.length ? (
                  <div className="web-stack">
                    <Progress value={(met / criteria.length) * 100} label={t("sop.criteriaProgress", { met, total: criteria.length })} showValue tone="ok" />
                    <ul className="web-sop-substeps">
                      {criteria.map((c) => (
                        <li key={c.id}>
                          <Checkbox label={c.text} description={<Badge tone="dim">{t(`sop.level_${c.level}`)}</Badge>} checked={c.met} onCheckedChange={(on) => toggleCriterion(c, on)} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="web-p web-muted">{t("sop.criteriaEmpty")}</p>
                )}
              </Card>
            )}

            {stepDecisions.length > 0 && (
              <section className="web-stack" aria-label={t("sop.decisions")}>
                <SectionHeader label={t("sop.decisions")} count={open.length} />
                {stepDecisions.map((d) => (
                  <DecisionView key={d.id} decision={d} showSource={false} />
                ))}
              </section>
            )}

            <div className="web-sop-actions">
              <Button
                variant="ghost"
                icon={<ArrowLeft />}
                disabled={stepN <= 1}
                onClick={() => go({ step: String(stepN - 1) })}
              >
                {t("sop.prevStep")}
              </Button>
              {done ? (
                <Badge tone="ok">{t("sop.finished")}</Badge>
              ) : stepN === st.step ? (
                <Button variant="primary" icon={<Check />} loading={busy} disabled={open.length > 0} title={open.length ? t("sop.completeBlocked") : undefined} onClick={() => void completeStep()}>
                  {open.length ? t("sop.completeBlocked") : st.step === 8 ? t("sop.completeTask") : t("sop.completeStep")}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </>
    );
  }

  const coreView = core.data;
  const inspector = (
    <Inspector title={t("sop.stepInfo")}>
      {!picking && selected?.state && (
        <Card title={stepLabel(stepN)}>
          <dl className="web-dl web-dl--stack">
            <div>
              <dt>{t("sop.purpose")}</dt>
              <dd>{step.purpose}</dd>
            </div>
            <div>
              <dt>{t("sop.lead")}</dt>
              <dd>{step.lead}</dd>
            </div>
            <div>
              <dt>{t("sop.gates")}</dt>
              <dd>{step.gates}</dd>
            </div>
          </dl>
        </Card>
      )}
      {!picking && selected?.state && (
        <Card title={t("sop.taskInfo")}>
          <dl className="web-dl web-dl--stack">
            <div>
              <dt>{t("sop.typeLabel", { id: selected.state.type })}</dt>
              <dd>{typeById(selected.state.type).name}</dd>
            </div>
            <div>
              <dt>{t("sop.doneWhen")}</dt>
              <dd>{typeById(selected.state.type).doneWhen}</dd>
            </div>
            <div>
              <dt>{t("sop.devTypes")}</dt>
              <dd>{typeById(selected.state.type).devTypes}</dd>
            </div>
            {selected.state.exampleRef != null && (
              <div>
                <dt>{t("sop.source")}</dt>
                <dd>{t("sop.exampleRef", { n: String(selected.state.exampleRef).padStart(2, "0") })}</dd>
              </div>
            )}
          </dl>
        </Card>
      )}
      <Card title={t("ws.coreOf", { name: workspace?.name ?? "" })}>
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("ws.llm")}</dt>
            <dd>{coreView?.llm ? `${t(`ws.provider_${coreView.llm.provider}`)} · ${coreView.llm.model}` : t("ws.notSet")}</dd>
          </div>
          <div>
            <dt>{t("ws.agents")}</dt>
            <dd>{coreView?.agents.length ? coreView.agents.map((a) => a.name).join("、") : t("ws.notSet")}</dd>
          </div>
          <div>
            <dt>{t("ws.runtime")}</dt>
            <dd>{coreView?.runtime?.name ?? t("ws.notSet")}</dd>
          </div>
        </dl>
        <div className="web-row">
          <Button size="sm" variant="ghost" icon={<Cpu />} onClick={() => navigate("/settings/core")}>
            {t("ws.editCore")}
          </Button>
        </div>
      </Card>
      <Card title={t("sop.legend")}>
        <ul className="web-sop-legend">
          {MARKS.map((k) => (
            <li key={k}>
              <Badge tone={markTone(k)}>{t(`sop.markShort_${k}`)}</Badge>
              <span>{t(`sop.mark_${k}`)}</span>
            </li>
          ))}
        </ul>
        <p className="web-p web-muted">{t("sop.docLink")}</p>
      </Card>
    </Inspector>
  );

  return <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} />;
}
