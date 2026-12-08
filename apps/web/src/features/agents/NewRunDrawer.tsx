import type { AgentSourceWithStatus, HarnessRef, Run } from "@pactui/protocol";
import { Button, Drawer, OfflineBanner, Select, TextField, useToast } from "@pactui/ui";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useAgentSources, useCreateRun, useRunnerHealth } from "../../data/agentQueries";
import { useProject, useTasks } from "../../data/queries";
import { FOCUS_HARNESS, harnessLabel, reasonLabel, useAgentNames } from "./labels";

export interface NewRunDrawerProps {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-select a task ("交給 agent" from the task inspector). */
  taskId?: string | null;
  /** Initial prompt (the task as context). */
  initialPrompt?: string;
  /** Default harness: builtin.focus (task hand-off) or passthrough (null). */
  defaultHarness?: HarnessRef | null;
  onCreated?: (run: Run) => void;
}

export function isAvailable(s: AgentSourceWithStatus): boolean {
  return s.availability.some((a) => a.status === "available");
}

/** Best reason a source cannot run anywhere (for the picker and hints). */
export function unavailableReason(s: AgentSourceWithStatus): string | null {
  if (isAvailable(s)) return null;
  return s.availability.find((a) => a.reason)?.reason ?? "unknown";
}

/** Start a run: agent source (with availability), harness, optional task, prompt. */
export function NewRunDrawer({ projectId, open, onOpenChange, taskId = null, initialPrompt = "", defaultHarness = FOCUS_HARNESS, onCreated }: NewRunDrawerProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useIsPhone();
  const link = useLink();
  const { team } = useSession();
  const names = useAgentNames();
  const project = useProject(projectId);
  const tasks = useTasks(projectId);
  const sources = useAgentSources(team?.id);
  const { health } = useRunnerHealth(team?.id);
  const create = useCreateRun(projectId);

  const [sourceId, setSourceId] = useState("");
  const [harness, setHarness] = useState<string>(defaultHarness ? defaultHarness.id : "");
  const [task, setTask] = useState(taskId ?? "");
  const [prompt, setPrompt] = useState(initialPrompt);
  const [touched, setTouched] = useState(false);

  const list = useMemo(() => sources.data ?? [], [sources.data]);
  useEffect(() => {
    if (!open) return;
    create.reset();
    setTask(taskId ?? "");
    setPrompt(initialPrompt);
    setHarness(defaultHarness ? defaultHarness.id : "");
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open || (sourceId && list.some((s) => s.source.id === sourceId))) return;
    setSourceId((list.find(isAvailable) ?? list[0])?.source.id ?? "");
  }, [open, list, sourceId]);

  const selected = list.find((s) => s.source.id === sourceId);
  const reason = selected ? unavailableReason(selected) : null;
  const preferredEnv = project.data?.workspace?.environmentId;
  const runEnv = selected?.availability.find((a) => a.status === "available" && a.environmentId === preferredEnv) ?? selected?.availability.find((a) => a.status === "available");
  const promptError = touched && !prompt.trim() ? t("auth.required") : undefined;
  const blocked = health !== "online" || !selected || !!reason;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!prompt.trim() || blocked || !selected) return;
    try {
      const run = await create.mutateAsync({
        agentSourceId: selected.source.id,
        harness: harness === FOCUS_HARNESS.id ? FOCUS_HARNESS : null,
        ...(task ? { taskId: task as `tsk_${string}` } : {}),
        input: [{ type: "text", text: prompt.trim() }],
      });
      toast.show({ title: t("runs.created", { title: run.title }), tone: "ok" });
      onOpenChange(false);
      onCreated?.(run);
    } catch {
      /* shown inline */
    }
  };

  const openTasks = (tasks.data ?? []).filter((x) => x.status !== "done" && x.status !== "cancelled");
  const taskOptions = [{ value: "", label: t("runs.noTask") }, ...openTasks.map((x) => ({ value: x.id, label: `#${x.number} ${x.title}` }))];
  if (task && !taskOptions.some((o) => o.value === task)) {
    const x = tasks.data?.find((y) => y.id === task);
    if (x) taskOptions.push({ value: x.id, label: `#${x.number} ${x.title}` });
  }

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={task ? t("runs.handOffTitle") : t("runs.newTitle")}
      description={t("runs.newLead")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="new-run" loading={create.isPending} disabled={blocked}>
            {t("runs.start")}
          </Button>
        </>
      }
    >
      <form id="new-run" className="web-form" onSubmit={submit} noValidate>
        {health === "none" && (
          <OfflineBanner
            kind="unavailable"
            message={
              <>
                {t("runners.noneBanner")}{" "}
                <a className="web-link" {...link("/settings/runners?pair=1", () => onOpenChange(false))}>
                  {t("runners.pair")}
                </a>
              </>
            }
          />
        )}
        {health === "offline" && <OfflineBanner kind="unavailable" message={t("runners.offlineBanner")} />}
        <Select
          label={t("runs.agentSource")}
          value={sourceId}
          onValueChange={setSourceId}
          options={list.length ? list.map((s) => ({ value: s.source.id, label: isAvailable(s) ? `${s.source.name} · ${t("sources.available")}` : `${s.source.name} · ${t("sources.unavailable")}` })) : [{ value: "", label: t("runs.noSources") }]}
          hint={
            selected && !reason ? (
              t("runs.willRunOn", { env: names.envName(runEnv?.environmentId) })
            ) : selected ? (
              reasonLabel(t, reason)
            ) : (
              <a className="web-link" {...link("/settings/agents", () => onOpenChange(false))}>
                {t("sources.add")}
              </a>
            )
          }
          error={selected && reason && health === "online" ? reasonLabel(t, reason) : undefined}
        />
        <Select
          label={t("runs.harness")}
          value={harness}
          onValueChange={setHarness}
          options={[
            { value: FOCUS_HARNESS.id, label: harnessLabel(t, FOCUS_HARNESS) },
            { value: "", label: harnessLabel(t, null) },
          ]}
          hint={harness ? t("runs.harnessFocusHint") : t("runs.harnessPassthroughHint")}
        />
        <Select label={t("runs.task")} value={task} onValueChange={setTask} options={taskOptions} />
        <TextField
          multiline
          rows={6}
          label={t("runs.prompt")}
          placeholder={t("runs.promptPlaceholder")}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onBlur={() => setTouched(true)}
          error={promptError}
          required
          autoFocus={!initialPrompt}
        />
        {create.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(create.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}
