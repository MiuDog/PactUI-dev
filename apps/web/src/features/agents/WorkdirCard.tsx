import type { Project, Workdir } from "@pactui/protocol";
import { Badge, Button, Card, Drawer, Select, TextField, useToast } from "@pactui/ui";
import { FolderGit2, Pencil } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useBindWorkdir, useEnvironments } from "../../data/agentQueries";
import { useAgentNames } from "./labels";

/** Project working directory (environment + root path + mode): shown in the board and runs inspectors, bound from a drawer. */
export function WorkdirCard({ project, readOnly = false }: { project: Project; readOnly?: boolean }) {
  const { t } = useTranslation();
  const names = useAgentNames();
  const [open, setOpen] = useState(false);
  const ws = project.workdir;
  return (
    <Card
      title={t("workdir.title")}
      actions={
        !readOnly && (
          <Button size="sm" variant="ghost" icon={ws ? <Pencil /> : <FolderGit2 />} onClick={() => setOpen(true)}>
            {ws ? t("workdir.change") : t("workdir.bind")}
          </Button>
        )
      }
    >
      {ws ? (
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("workdir.environment")}</dt>
            <dd>{names.envName(ws.environmentId)}</dd>
          </div>
          <div>
            <dt>{t("workdir.root")}</dt>
            <dd className="web-mono">{ws.rootPath}</dd>
          </div>
          <div>
            <dt>{t("workdir.mode")}</dt>
            <dd>
              <Badge>{t(`workdir.mode_${ws.mode}`)}</Badge>
              {ws.branch && <span className="web-mono"> {ws.branch}</span>}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="web-muted">{t("workdir.none")}</p>
      )}
      <WorkdirDrawer project={project} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

function WorkdirDrawer({ project, open, onOpenChange }: { project: Project; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useIsPhone();
  const link = useLink();
  const { team } = useSession();
  const envs = useEnvironments(team?.id);
  const bind = useBindWorkdir(project);
  const [envId, setEnvId] = useState("");
  const [root, setRoot] = useState("");
  const [mode, setMode] = useState<Workdir["mode"]>("directory");
  const [branch, setBranch] = useState("");

  const list = (envs.data ?? []).filter((e) => e.status !== "unavailable" || e.id === project.workdir?.environmentId);
  useEffect(() => {
    if (!open) return;
    bind.reset();
    const ws = project.workdir;
    setEnvId(ws?.environmentId ?? list[0]?.id ?? "");
    setRoot(ws?.rootPath ?? "");
    setMode(ws?.mode ?? "directory");
    setBranch(ws?.branch ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const env = list.find((e) => e.id === envId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!envId || !root.trim()) return;
    try {
      await bind.mutateAsync({ environmentId: envId, rootPath: root.trim(), mode, ...(mode === "worktree" && branch.trim() ? { branch: branch.trim() } : {}), isolation: project.workdir?.isolation ?? "project" });
      toast.show({ title: t("workdir.saved"), tone: "ok" });
      onOpenChange(false);
    } catch {
      /* shown inline */
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("workdir.drawerTitle", { name: project.name })}
      description={t("workdir.drawerLead")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="bind-workdir" loading={bind.isPending} disabled={!envId || !root.trim()}>
            {t("task.save")}
          </Button>
        </>
      }
    >
      <form id="bind-workdir" className="web-form" onSubmit={submit} noValidate>
        {list.length === 0 ? (
          <p className="web-muted">
            {t("workdir.noEnvironments")}{" "}
            <a className="web-link" {...link("/settings/runners?pair=1", () => onOpenChange(false))}>
              {t("runners.pair")}
            </a>
          </p>
        ) : (
          <>
            <Select label={t("workdir.environment")} value={envId} onValueChange={setEnvId} options={list.map((e) => ({ value: e.id, label: `${e.name} · ${t(`environments.kind_${e.kind}`)}` }))} />
            <TextField
              label={t("workdir.root")}
              value={root}
              onChange={(e) => setRoot(e.target.value)}
              placeholder={env?.allowedRoots[0] ? `${env.allowedRoots[0]}${env.allowedRoots[0].includes("\\") ? "\\" : "/"}my-repo` : ""}
              hint={env ? t("workdir.allowedRoots", { roots: env.allowedRoots.join("、") }) : undefined}
              required
            />
            <Select
              label={t("workdir.mode")}
              value={mode}
              onValueChange={(v) => setMode(v as Workdir["mode"])}
              options={[
                { value: "directory", label: t("workdir.mode_directory") },
                { value: "worktree", label: t("workdir.mode_worktree") },
              ]}
              hint={mode === "worktree" ? t("workdir.worktreeHint") : t("workdir.directoryHint")}
            />
            {mode === "worktree" && <TextField label={t("workdir.branch")} value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="feat/checkout" />}
          </>
        )}
        {bind.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(bind.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}
