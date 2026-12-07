import { Button, Drawer, TextField, useToast } from "@pactui/ui";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { errorMessage } from "../../app/FullPageError";
import { useIsPhone } from "../../app/useMedia";
import { useCreateProject } from "../../data/queries";

export function CreateProjectDrawer({ teamId, open, onOpenChange }: { teamId: string | undefined; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const create = useCreateProject(teamId);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [touched, setTouched] = useState(false);
  const nameError = touched && !name.trim() ? t("auth.required") : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim()) return;
    try {
      const p = await create.mutateAsync({ name: name.trim(), goal: goal.trim() });
      toast.show({ title: t("overview.created", { name: p.name }), tone: "ok", action: { label: t("overview.openBoard"), onClick: () => navigate(`/projects/${p.id}/board`) } });
      setName("");
      setGoal("");
      setTouched(false);
      onOpenChange(false);
    } catch {
      /* error shown inline below */
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("overview.createTitle")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("overview.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="create-project" loading={create.isPending}>
            {t("overview.create")}
          </Button>
        </>
      }
    >
      <form id="create-project" className="web-form" onSubmit={submit} noValidate>
        <TextField label={t("overview.name")} placeholder={t("overview.namePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} error={nameError} required autoFocus maxLength={80} />
        <TextField multiline rows={3} label={t("overview.goal")} placeholder={t("overview.goalPlaceholder")} value={goal} onChange={(e) => setGoal(e.target.value)} />
        {create.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(create.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}
