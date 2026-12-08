import { TASK_TRANSITIONS, type Assignee, type Task, type TaskStatus } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { Badge, Button, Card, Checkbox, Chip, EmptyState, Markdown, Select, TextField, useToast } from "@pactui/ui";
import { AlertTriangle, Pencil, SearchX } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useAssignTask, useDirectory, useTransitionTask, useUpdateTask } from "../../data/queries";
import { TaskAgentPanel } from "../agents/TaskAgentPanel";

const STATUS_TONE: Record<TaskStatus, "ok" | "warn" | "danger" | "info" | "dim"> = {
  todo: "dim",
  in_progress: "info",
  blocked: "danger",
  in_review: "warn",
  done: "ok",
  cancelled: "dim",
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { t } = useTranslation();
  return (
    <Badge tone={STATUS_TONE[status]} dot>
      {t(`status.${status}`)}
    </Badge>
  );
}

function useFormat() {
  const { i18n } = useTranslation();
  const rtf = new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" });
  return (iso: string) => {
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    if (abs < 60) return rtf.format(Math.round(diff), "second");
    if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
    if (abs < 86_400) return rtf.format(Math.round(diff / 3600), "hour");
    if (abs < 86_400 * 30) return rtf.format(Math.round(diff / 86_400), "day");
    return new Date(iso).toLocaleDateString(i18n.language);
  };
}

export function TaskDetail({ task, projectId, readOnly }: { task: Task | undefined; projectId: string; readOnly: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const dir = useDirectory();
  const fmt = useFormat();
  const update = useUpdateTask(projectId);
  const transition = useTransitionTask(projectId);
  const assign = useAssignTask(projectId);
  const [title, setTitle] = useState(task?.title ?? "");
  const [editingDesc, setEditingDesc] = useState(false);
  const [desc, setDesc] = useState(task?.description ?? "");
  const [newLabel, setNewLabel] = useState("");

  // Follow remote changes unless the field is being edited.
  useEffect(() => setTitle(task?.title ?? ""), [task?.id, task?.title]);
  useEffect(() => {
    if (!editingDesc) setDesc(task?.description ?? "");
  }, [task?.id, task?.description, editingDesc]);
  useEffect(() => setEditingDesc(false), [task?.id]);

  if (!task) return <EmptyState size="sm" icon={<SearchX />} title={t("task.notFound")} />;

  const fail = (e: unknown) => {
    if (e instanceof PactApiError && e.code === "conflict") toast.show({ title: t("board.conflict"), tone: "warn" });
    else toast.show({ title: t("task.saveFailed", { message: e instanceof Error ? e.message : String(e) }), tone: "danger" });
  };

  const save = (patch: Parameters<typeof update.mutate>[0]["patch"]) => update.mutate({ task, patch }, { onError: fail });

  const commitTitle = () => {
    const v = title.trim();
    if (!v) return setTitle(task.title);
    if (v !== task.title) save({ title: v });
  };

  const addLabel = () => {
    const v = newLabel.trim();
    if (!v || task.labels.includes(v)) return setNewLabel("");
    save({ labels: [...task.labels, v] });
    setNewLabel("");
  };

  const assigneeValue = task.assignee ? `${task.assignee.kind}:${task.assignee.id}` : "";
  const assigneeOptions = [
    { value: "", label: t("task.unassigned") },
    ...dir.entries
      .filter((e) => e.kind === "user")
      .map((e) => ({ value: `user:${e.id}`, label: e.id === dir.meId ? t("task.you", { name: e.name }) : e.name })),
    ...dir.entries.filter((e) => e.kind === "worker").map((e) => ({ value: `worker:${e.id}`, label: `${e.name}` })),
  ];
  if (task.assignee && !assigneeOptions.some((o) => o.value === assigneeValue))
    assigneeOptions.push({ value: assigneeValue, label: dir.nameOf(task.assignee, { user: t("task.member"), worker: t("task.worker") }) ?? assigneeValue });

  const statusOptions = [task.status, ...TASK_TRANSITIONS[task.status]].map((s) => ({ value: s, label: t(`status.${s}`) }));

  return (
    <div className="web-task">
      <div className="web-task__head">
        <span className="web-task__num">{t("task.detail", { number: task.number })}</span>
        <TextField
          hideLabel
          label={t("task.title")}
          className="web-task__title"
          value={title}
          disabled={readOnly}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") setTitle(task.title);
          }}
          maxLength={200}
        />
        <div className="web-task__badges">
          <StatusBadge status={task.status} />
          {task.labels.map((l) => (
            <Badge key={l}>{l}</Badge>
          ))}
        </div>
      </div>

      {task.status === "blocked" && (
        <div className="web-task__blocked" role="note">
          <AlertTriangle aria-hidden="true" size={16} color="var(--pactui-color-task-blocked)" />
          {t("task.blocked")}
        </div>
      )}

      <Card padding="md">
        <div className="web-task__fields">
          <Select
            label={t("task.status")}
            size="sm"
            value={task.status}
            disabled={readOnly || TASK_TRANSITIONS[task.status].length === 0}
            options={statusOptions}
            onValueChange={(v) => v !== task.status && transition.mutate({ task, to: v as TaskStatus }, { onError: fail })}
          />
          <Select
            label={t("task.assignee")}
            size="sm"
            value={assigneeValue}
            disabled={readOnly}
            options={assigneeOptions}
            onValueChange={(v) => {
              const [kind, id] = v.split(":") as ["user" | "worker", string];
              const next: Assignee | null = v ? { kind, id } : null;
              assign.mutate({ task, assignee: next }, { onError: fail });
            }}
          />
        </div>
      </Card>

      <TaskAgentPanel task={task} readOnly={readOnly} />

      <Card title={t("task.description")} actions={!readOnly && !editingDesc ? <Button size="sm" variant="ghost" icon={<Pencil />} onClick={() => setEditingDesc(true)}>{t("task.edit")}</Button> : undefined}>
        {editingDesc ? (
          <div className="web-task__desc-edit">
            <TextField multiline rows={6} hideLabel label={t("task.description")} placeholder={t("task.descriptionPlaceholder")} value={desc} onChange={(e) => setDesc(e.target.value)} autoFocus />
            <div className="web-row web-row--end">
              <Button size="sm" variant="ghost" onClick={() => (setDesc(task.description), setEditingDesc(false))}>
                {t("task.cancel")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  if (desc !== task.description) save({ description: desc });
                  setEditingDesc(false);
                }}
              >
                {t("task.save")}
              </Button>
            </div>
          </div>
        ) : task.description ? (
          <Markdown>{task.description}</Markdown>
        ) : (
          <p className="web-muted">{t("task.descriptionEmpty")}</p>
        )}
      </Card>

      <Card title={t("task.criteria")} subtitle={task.acceptanceCriteria.length ? `${task.acceptanceCriteria.filter((c) => c.met).length}/${task.acceptanceCriteria.length}` : undefined}>
        {task.acceptanceCriteria.length ? (
          <div className="web-task__criteria">
            {task.acceptanceCriteria.map((c) => (
              <Checkbox
                key={c.id}
                label={c.text}
                checked={c.met}
                disabled={readOnly}
                onCheckedChange={(met) => save({ acceptanceCriteria: task.acceptanceCriteria.map((x) => (x.id === c.id ? { ...x, met } : x)) })}
              />
            ))}
          </div>
        ) : (
          <p className="web-muted">{t("task.criteriaEmpty")}</p>
        )}
      </Card>

      <Card title={t("task.labels")}>
        <div className="web-task__labels">
          {task.labels.map((l) => (
            <Chip key={l} onRemove={readOnly ? undefined : () => save({ labels: task.labels.filter((x) => x !== l) })} removeLabel={t("task.removeLabel", { label: l })}>
              {l}
            </Chip>
          ))}
          {!readOnly && (
            <TextField
              hideLabel
              label={t("task.addLabel")}
              placeholder={t("task.labelPlaceholder")}
              value={newLabel}
              className="web-task__label-input"
              onChange={(e) => setNewLabel(e.target.value)}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addLabel();
                }
              }}
              onBlur={addLabel}
              maxLength={40}
            />
          )}
        </div>
      </Card>

      <p className="web-task__meta">{t("task.meta", { created: fmt(task.createdAt), updated: fmt(task.updatedAt) })}</p>
    </div>
  );
}
