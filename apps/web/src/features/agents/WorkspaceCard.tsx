import type { Project, Workspace } from "@pactui/protocol";
import { Badge, Button, Card, Drawer, Select, TextField, useToast } from "@pactui/ui";
import { FolderGit2, Pencil } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useBindWorkspace, useEnvironments } from "../../data/agentQueries";
import { useAgentNames } from "./labels";

/** Project workspace (environment + root path + mode): shown in the board and runs inspectors, bound from a drawer. */
export function WorkspaceCard({ project, readOnly = false }: { project: Project; readOnly?: boolean }) {
  const { t } = useTranslation();
  const names = useAgentNames();
  const [open, setOpen] = useState(false);
  const ws = project.workspace;
  return (
    <Card
      title={t("workspace.title")}
      actions={
        !readOnly && (
          <Button size="sm" variant="ghost" icon={ws ? <Pencil /> : <FolderGit2 />} onClick={() => setOpen(true)}>
            {ws ? t("workspace.change") : t("workspace.bind")}
          </Button>
        )
      }
    >
      {ws ? (
        <dl className="web-dl web-dl--stack">
          <div>
            <dt>{t("workspace.environment")}</dt>
            <dd>{names.envName(ws.environmentId)}</dd>
          </div>
          <div>
            <dt>{t("workspace.root")}</dt>
            <dd className="web-mono">{ws.rootPath}</dd>
          </div>
          <div>
            <dt>{t("workspace.mode")}</dt>
            <dd>
              <Badge>{t(`workspace.mode_${ws.mode}`)}</Badge>
              {ws.branch && <span className="web-mono"> {ws.branch}</span>}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="web-muted">{t("workspace.none")}</p>
      )}
      <WorkspaceDrawer project={project} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

function WorkspaceDrawer({ project, open, onOpenChange }: { project: Project; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useIsPhone();
  const link = useLink();
  const { team } = useSession();
  const envs = useEnvironments(team?.id);
  const bind = useBindWorkspace(project);
  const [envId, setEnvId] = useState("");
  const [root, setRoot] = useState("");
  const [mode, setMode] = useState<Workspace["mode"]>("directory");
  const [branch, setBranch] = useState("");

  const list = (envs.data ?? []).filter((e) => e.status !== "unavailable" || e.id === project.workspace?.environmentId);
  useEffect(() => {
    if (!open) return;
    bind.reset();
    const ws = project.workspace;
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
      await bind.mutateAsync({ environmentId: envId, rootPath: root.trim(), mode, ...(mode === "worktree" && branch.trim() ? { branch: branch.trim() } : {}), isolation: project.workspace?.isolation ?? "project" });
      toast.show({ title: t("workspace.saved"), tone: "ok" });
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
      title={t("workspace.drawerTitle", { name: project.name })}
      description={t("workspace.drawerLead")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="bind-workspace" loading={bind.isPending} disabled={!envId || !root.trim()}>
            {t("task.save")}
          </Button>
        </>
      }
    >
      <form id="bind-workspace" className="web-form" onSubmit={submit} noValidate>
        {list.length === 0 ? (
          <p className="web-muted">
            {t("workspace.noEnvironments")}{" "}
            <a className="web-link" {...link("/settings/runners?pair=1", () => onOpenChange(false))}>
              {t("runners.pair")}
            </a>
          </p>
        ) : (
          <>
            <Select label={t("workspace.environment")} value={envId} onValueChange={setEnvId} options={list.map((e) => ({ value: e.id, label: `${e.name} · ${t(`environments.kind_${e.kind}`)}` }))} />
            <TextField
              label={t("workspace.root")}
              value={root}
              onChange={(e) => setRoot(e.target.value)}
              placeholder={env?.allowedRoots[0] ? `${env.allowedRoots[0]}${env.allowedRoots[0].includes("\\") ? "\\" : "/"}my-repo` : ""}
              hint={env ? t("workspace.allowedRoots", { roots: env.allowedRoots.join("、") }) : undefined}
              required
            />
            <Select
              label={t("workspace.mode")}
              value={mode}
              onValueChange={(v) => setMode(v as Workspace["mode"])}
              options={[
                { value: "directory", label: t("workspace.mode_directory") },
                { value: "worktree", label: t("workspace.mode_worktree") },
              ]}
              hint={mode === "worktree" ? t("workspace.worktreeHint") : t("workspace.directoryHint")}
            />
            {mode === "worktree" && <TextField label={t("workspace.branch")} value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="feat/checkout" />}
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
