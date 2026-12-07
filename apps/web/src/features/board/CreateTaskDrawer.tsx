import { TASK_BOARD_COLUMNS, type Assignee, type TaskStatus } from "@pactui/protocol";
import { Button, Drawer, Select, TextField, useToast } from "@pactui/ui";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useIsPhone } from "../../app/useMedia";
import { useCreateTask, useDirectory } from "../../data/queries";

export function CreateTaskDrawer({
  projectId,
  open,
  initialStatus,
  onOpenChange,
  onCreated,
}: {
  projectId: string;
  open: boolean;
  initialStatus: TaskStatus;
  onOpenChange: (o: boolean) => void;
  onCreated: (taskId: string) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useIsPhone();
  const dir = useDirectory();
  const create = useCreateTask(projectId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>(initialStatus);
  const [assignee, setAssignee] = useState("");
  const [labels, setLabels] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setStatus(initialStatus);
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialStatus]);

  const titleError = touched && !title.trim() ? t("auth.required") : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!title.trim()) return;
    const [kind, id] = assignee.split(":") as ["user" | "worker", string];
    const a: Assignee | null = assignee ? { kind, id } : null;
    try {
      const task = await create.mutateAsync({
        title: title.trim(),
        description,
        status,
        assignee: a,
        labels: labels
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast.show({ title: t("task.created", { number: task.number }), tone: "ok" });
      setTitle("");
      setDescription("");
      setLabels("");
      setAssignee("");
      setTouched(false);
      onOpenChange(false);
      onCreated(task.id);
    } catch {
      /* shown inline */
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("task.createTitle")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="create-task" loading={create.isPending}>
            {t("task.create")}
          </Button>
        </>
      }
    >
      <form id="create-task" className="web-form" onSubmit={submit} noValidate>
        <TextField label={t("task.title")} placeholder={t("task.titlePlaceholder")} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => setTouched(true)} error={titleError} autoFocus required maxLength={200} />
        <TextField multiline rows={4} label={t("task.description")} placeholder={t("task.descriptionPlaceholder")} value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="web-form__row">
          <Select label={t("task.status")} value={status} onValueChange={(v) => setStatus(v as TaskStatus)} options={TASK_BOARD_COLUMNS.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
          <Select
            label={t("task.assignee")}
            value={assignee}
            onValueChange={setAssignee}
            options={[
              { value: "", label: t("task.unassigned") },
              ...dir.entries.map((e) => ({ value: `${e.kind}:${e.id}`, label: e.id === dir.meId ? t("task.you", { name: e.name }) : e.name })),
            ]}
          />
        </div>
        <TextField label={t("task.labels")} hint={t("task.labelsHint")} value={labels} onChange={(e) => setLabels(e.target.value)} />
        {create.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(create.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}
