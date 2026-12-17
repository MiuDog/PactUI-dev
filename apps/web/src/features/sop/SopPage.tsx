import { Badge, Button, Card, Checkbox, DecisionCard, EmptyState, Inspector, ListItem, Progress, SectionHeader, Sidebar, StageHeader } from "@pactui/ui";
import { ArrowLeft, Check, Cpu, ListChecks, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useNavigate, useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import type { CoreCapabilities, Workspace } from "../../workspace/workspaceModel";
import { useCoreCapabilities } from "../../workspace/workspaceStore";
import { SOP_STEPS } from "./sopContent";
import { DEMO_TASKS, TASK_TYPES, markTone, typeById, type DemoTask, type MarkKind, type SubStep, type TypeId } from "./sopModel";

type StepState = "done" | "current" | "waiting" | "todo";
const STATE_TONE: Record<StepState, "ok" | "info" | "warn" | "dim"> = { done: "ok", current: "info", waiting: "warn", todo: "dim" };
const MARKS: MarkKind[] = ["has", "partial", "planned", "none", "practice"];

/**
 * Prototype of the unified SOP (docs/sop/): pick a task type, walk the eight generic main steps,
 * each with the sub-steps for that type, the acceptance criteria and the decisions waiting at that step.
 * Everything is demo data held in component state; nothing reaches the server.
 */
export function SopPage() {
  const { workspace, core } = useCoreCapabilities();
  // One work interface, many workspaces: each workspace has its own tasks and answers (keyed remount).
  return <SopWorkspace key={workspace.id} workspace={workspace} core={core} />;
}

/** What this step does with the workspace's core capabilities (steps 4 and 5 use them). */
function coreLine(t: TFunction, core: CoreCapabilities, n: number): string | null {
  const llm = core.llm.provider === "none" ? null : `${t(`ws.provider_${core.llm.provider}`)}${core.llm.model ? ` · ${core.llm.model}` : ""}`;
  if (n === 4) return core.agents.length ? t("ws.atStep4", { agents: core.agents.map((a) => t(`ws.agent_${a}`)).join("、"), runtime: t(`ws.runtime_${core.runtime}`) }) : t("ws.atStep4None");
  if (n === 5) return llm ? t("ws.atStep5", { llm }) : t("ws.atStep5None");
  return null;
}

function SopWorkspace({ workspace, core }: { workspace: Workspace; core: CoreCapabilities }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tasks, setTasks] = useState<DemoTask[]>(() =>
    DEMO_TASKS.filter((x) => workspace.sopTaskIds.includes(x.id)).map((x) => ({ ...x, criteria: x.criteria.map((c) => ({ ...c })) })),
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Set<string>>(() => new Set());

  const picking = params.get("new") === "1";
  const typeFilter = params.get("type") as TypeId | null;
  const task = tasks.find((x) => x.id === (params.get("task") ?? tasks[0]?.id));
  const stepParam = Number(params.get("step"));
  const stepN = task ? (stepParam >= 1 && stepParam <= 8 ? stepParam : Math.min(task.step, 8)) : 1;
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

  const openDecisions = (x: DemoTask, n: number) => x.decisions.filter((d) => d.step === n && !answers[`${x.id}:${d.id}`]);
  const stateOf = (x: DemoTask, n: number): StepState => (n < x.step ? "done" : n > x.step ? "todo" : openDecisions(x, n).length ? "waiting" : "current");
  const stepLabel = (n: number) => (SOP_STEPS[n - 1] ? t("sop.stepName", { n, name: SOP_STEPS[n - 1]!.name }) : t("sop.finished"));

  const createTask = (type: TypeId) => {
    const info = typeById(type);
    const id = `new-${tasks.length + 1}`;
    setTasks((all) => [...all, { id, number: 20 + all.length, title: t("sop.newTaskTitle", { name: info.name }), type, example: info.examples[0]!, step: 2, criteria: [], decisions: [] }]);
    go({ new: null, type: null, task: id, step: null });
  };

  const completeStep = () => {
    if (!task) return;
    setTasks((all) => all.map((x) => (x.id === task.id ? { ...x, step: x.step + 1 } : x)));
    go({ step: String(Math.min(task.step + 1, 8)) });
  };

  const toggleCriterion = (id: string, met: boolean) => task && setTasks((all) => all.map((x) => (x.id === task.id ? { ...x, criteria: x.criteria.map((c) => (c.id === id ? { ...c, met } : c)) } : x)));

  const markShort = (s: SubStep) => (s.mark.kind === "planned" && s.mark.milestone ? s.mark.milestone : t(`sop.markShort_${s.mark.kind}`));

  const subStepList = (items: SubStep[], prefix: string) => (
    <ul className="web-sop-substeps">
      {items.map((s, i) => {
        const key = `${task?.id}:${stepN}:${prefix}${i}`;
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

  const visibleTasks = typeFilter ? tasks.filter((x) => x.type === typeFilter) : tasks;

  const sidebar = (
    <Sidebar title={t("sop.title")}>
      <SectionHeader label={t("sop.tasks")} count={visibleTasks.length} />
      {visibleTasks.map((x) => {
        const waiting = x.decisions.filter((d) => !answers[`${x.id}:${d.id}`] && d.step === x.step).length;
        return (
          <ListItem
            key={x.id}
            icon={<ListChecks />}
            label={x.title}
            description={`${t("sop.typeLabel", { id: x.type })} · ${stepLabel(Math.min(x.step, 9))}`}
            meta={waiting ? <Badge tone="warn" count={waiting} /> : undefined}
            active={!picking && task?.id === x.id}
            onClick={() => go({ new: null, task: x.id, step: null })}
          />
        );
      })}
      <SectionHeader label={t("sop.types")} />
      <ListItem label={t("sop.allTypes")} meta={tasks.length} active={!typeFilter} onClick={() => go({ type: null })} />
      {TASK_TYPES.map((ty) => (
        <ListItem key={ty.id} label={`${ty.id}　${ty.name}`} meta={tasks.filter((x) => x.type === ty.id).length || undefined} active={typeFilter === ty.id} onClick={() => go({ type: typeFilter === ty.id ? null : ty.id })} />
      ))}
    </Sidebar>
  );

  const newButton = (
    <Button size="sm" variant="primary" icon={<Plus />} onClick={() => go({ new: "1" })}>
      {t("sop.newTask")}
    </Button>
  );

  let stage;
  if (picking) {
    stage = (
      <>
        <StageHeader breadcrumb={t("sop.demoBadge")} title={t("sop.pickTitle")} actions={(
              <Button size="sm" variant="ghost" icon={<ArrowLeft />} onClick={() => go({ new: null })}>
                {t("sop.back")}
              </Button>
            )} />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <p className="web-p web-muted">{t("sop.pickLead")}</p>
            <ul className="web-sop-types" aria-label={t("sop.types")}>
              {TASK_TYPES.map((ty) => (
                <li key={ty.id}>
                  <Card as="div" interactive role="button" tabIndex={0} title={`${ty.id}　${ty.name}`} subtitle={t("sop.examplesCount", { count: ty.examples.length })} onClick={() => createTask(ty.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), createTask(ty.id))}>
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
          </div>
        </div>
      </>
    );
  } else if (!task) {
    stage = (
      <>
        <StageHeader title={t("sop.title")} actions={newButton} />
        <div className="web-scroll web-center">
          <EmptyState icon={<ListChecks />} title={t("sop.emptyTitle")} />
        </div>
      </>
    );
  } else {
    const info = typeById(task.type);
    const typed = step.byType[task.type];
    const open = openDecisions(task, stepN);
    const stepDecisions = task.decisions.filter((d) => d.step === stepN);
    const met = task.criteria.filter((c) => c.met).length;
    const showCriteria = stepN === 2 || stepN === 5 || stepN === 6;
    const finished = task.step > 8;
    stage = (
      <>
        <StageHeader
          breadcrumb={`${workspace.name} · ${t("sop.demoBadge")} · #${task.number}`}
          title={task.title}
          meta={<Badge tone="info">{`${t("sop.typeLabel", { id: task.type })}　${info.name}`}</Badge>}
          actions={newButton}
        />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <nav aria-label={t("sop.steps")}>
              <ol className="web-sop-steps">
                {SOP_STEPS.map((s) => {
                  const st = stateOf(task, s.n);
                  return (
                    <li key={s.n}>
                      <button type="button" className="web-sop-step" data-state={st} aria-current={s.n === stepN ? "step" : undefined} onClick={() => go({ step: String(s.n) })}>
                        <span className="web-sop-step__n">{s.n}</span>
                        <span className="web-sop-step__name">{s.name}</span>
                        <Badge tone={STATE_TONE[st]} dot>
                          {t(`sop.stepState_${st}`)}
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
              <SectionHeader level={3} label={t("sop.typeSpecific", { id: task.type, name: info.name })} count={typed?.length ?? 0} />
              {typed ? subStepList(typed, "t") : <p className="web-p web-muted">{t("sop.typeSpecificNone")}</p>}
              {coreLine(t, core, stepN) && (
                <p className="web-sop-core">
                  <Badge tone="info">{t("ws.core")}</Badge>
                  <span>{coreLine(t, core, stepN)}</span>
                </p>
              )}
            </Card>

            {showCriteria && (
              <Card title={t("sop.criteria")} subtitle={t("sop.criteriaHint")}>
                {task.criteria.length ? (
                  <div className="web-stack">
                    <Progress value={(met / task.criteria.length) * 100} label={t("sop.criteriaProgress", { met, total: task.criteria.length })} showValue tone="ok" />
                    <ul className="web-sop-substeps">
                      {task.criteria.map((c) => (
                        <li key={c.id}>
                          <Checkbox label={c.text} description={<Badge tone="dim">{t(`sop.level_${c.level}`)}</Badge>} checked={c.met} onCheckedChange={(on) => toggleCriterion(c.id, on)} />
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
                {stepDecisions.map((d) => {
                  const answered = answers[`${task.id}:${d.id}`];
                  return (
                    <DecisionCard
                      key={d.id}
                      kindLabel={t(`sop.kind_${d.kind}`)}
                      source={t("sop.decisionSource", { task: task.title, n: stepN })}
                      question={d.question}
                      context={d.context}
                      options={d.options}
                      status={answered ? "answered" : "open"}
                      answeredOptionId={answered}
                      answeredBy={answered ? t("sop.answeredByYou") : undefined}
                      onAnswer={(opt) => setAnswers((a) => ({ ...a, [`${task.id}:${d.id}`]: opt }))}
                    />
                  );
                })}
              </section>
            )}

            <div className="web-sop-actions">
              <Button variant="ghost" icon={<ArrowLeft />} disabled={stepN <= 1} onClick={() => go({ step: String(stepN - 1) })}>
                {t("sop.prevStep")}
              </Button>
              {finished ? (
                <Badge tone="ok">{t("sop.finished")}</Badge>
              ) : stepN === task.step ? (
                <Button variant="primary" icon={<Check />} disabled={open.length > 0} title={open.length ? t("sop.completeBlocked") : undefined} onClick={completeStep}>
                  {open.length ? t("sop.completeBlocked") : t("sop.completeStep")}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </>
    );
  }

  const inspector = (
    <Inspector title={t("sop.stepInfo")}>
      {!picking && task && (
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
      {!picking && task && (
        <Card title={t("sop.taskInfo")}>
          <dl className="web-dl web-dl--stack">
            <div>
              <dt>{t("sop.typeLabel", { id: task.type })}</dt>
              <dd>{typeById(task.type).name}</dd>
            </div>
            <div>
              <dt>{t("sop.doneWhen")}</dt>
              <dd>{typeById(task.type).doneWhen}</dd>
            </div>
            <div>
              <dt>{t("sop.devTypes")}</dt>
              <dd>{typeById(task.type).devTypes}</dd>
            </div>
            <div>
              <dt>{t("sop.source")}</dt>
              <dd>{t("sop.exampleRef", { n: String(task.example).padStart(2, "0") })}</dd>
            </div>
          </dl>
        </Card>
      )}
      <Card title={t("ws.coreOf", { name: workspace.name })}>
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("ws.llm")}</dt>
            <dd>{core.llm.provider === "none" ? t("ws.notSet") : `${t(`ws.provider_${core.llm.provider}`)}${core.llm.model ? ` · ${core.llm.model}` : ""}`}</dd>
          </div>
          <div>
            <dt>{t("ws.agents")}</dt>
            <dd>{core.agents.length ? core.agents.map((a) => t(`ws.agent_${a}`)).join("、") : t("ws.notSet")}</dd>
          </div>
          <div>
            <dt>{t("ws.runtime")}</dt>
            <dd>{t(`ws.runtime_${core.runtime}`)}</dd>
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
      </Card>
      <Card title={t("sop.demoBadge")}>
        <p className="web-p">{t("sop.demoNote")}</p>
        <p className="web-p web-muted">{t("sop.docLink")}</p>
      </Card>
    </Inspector>
  );

  return <AppFrame sidebar={sidebar} stage={stage} inspector={inspector} />;
}
