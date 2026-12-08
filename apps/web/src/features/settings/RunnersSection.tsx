import type { ExecutionEnvironment, Runner } from "@pactui/protocol";
import { Badge, Button, Card, EmptyState, ErrorState, OfflineBanner, Skeleton, StageHeader, Table, useToast, type TableColumn } from "@pactui/ui";
import { Ban, Link2, RefreshCw, Server } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useCheckEnvironment, useEnvironments, useRevokeRunner, useRunners } from "../../data/agentQueries";
import { useAgentNames, useRelativeTime } from "../agents/labels";
import { PairingDrawer } from "./PairingDrawer";

const RUNNER_TONE = { online: "ok", offline: "danger", revoked: "dim" } as const;
const ENV_TONE = { available: "ok", unavailable: "danger", checking: "info" } as const;

/** Settings → 執行環境: Host Runners (pair, revoke) and the environments they report. */
export function RunnersSection() {
  const { t } = useTranslation();
  const toast = useToast();
  const { team } = useSession();
  const [params, setParams] = useSearchParams();
  const runners = useRunners(team?.id);
  const envs = useEnvironments(team?.id);
  const revoke = useRevokeRunner(team?.id ?? "");
  const check = useCheckEnvironment(team?.id ?? "");
  const names = useAgentNames();
  const rel = useRelativeTime();
  const phone = useIsPhone();
  const [pairOpen, setPairOpen] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);

  // ?pair=1 (from empty states elsewhere) opens the pairing drawer.
  useEffect(() => {
    if (params.get("pair")) {
      setPairOpen(true);
      setParams((p) => {
        const n = new URLSearchParams(p);
        n.delete("pair");
        return n;
      }, { replace: true });
    }
  }, [params, setParams]);

  const list = runners.data ?? [];
  const live = list.filter((r) => r.status !== "revoked");
  const allOffline = live.length > 0 && live.every((r) => r.status !== "online");

  const runnerCols: TableColumn<Runner>[] = [
    {
      key: "name",
      header: t("runners.name"),
      render: (r) => (
        <span className="web-cell-title">
          <b>{r.name}</b>
          <span className="web-muted">{r.kind === "host" ? t("runners.kindHost") : t("runners.kindRemote")}{r.ephemeral ? ` · ${t("runners.ephemeral")}` : ""}</span>
        </span>
      ),
    },
    { key: "os", header: t("runners.os"), render: (r) => [r.os, r.arch].filter(Boolean).join(" / ") || "—", hideOnNarrow: true },
    { key: "version", header: t("runners.version"), render: (r) => (r.runnerVersion ? `v${r.runnerVersion}` : "—"), hideOnNarrow: true },
    { key: "status", header: t("runners.status"), render: (r) => <Badge tone={RUNNER_TONE[r.status]} dot>{t(`runners.status_${r.status}`)}</Badge> },
    { key: "seen", header: t("runners.lastSeen"), render: (r) => (r.status === "online" ? t("runners.now") : r.lastSeenAt ? rel(r.lastSeenAt) : "—"), hideOnNarrow: true },
    {
      key: "actions",
      header: <span className="pui-visually-hidden">{t("runners.actions")}</span>,
      align: "end",
      render: (r) =>
        r.status === "revoked" ? null : confirmRevoke === r.id ? (
          <span className="web-row web-row--end">
            <Button size="sm" variant="ghost" onClick={() => setConfirmRevoke(null)}>
              {t("task.cancel")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={revoke.isPending}
              onClick={() =>
                revoke.mutate(r.id, {
                  onSuccess: () => {
                    setConfirmRevoke(null);
                    toast.show({ title: t("runners.revoked", { name: r.name }), tone: "ok" });
                  },
                  onError: (e) => toast.show({ title: t("runners.revokeFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" }),
                })
              }
            >
              {t("runners.confirmRevoke")}
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="ghost" icon={<Ban />} onClick={() => setConfirmRevoke(r.id)}>
            {t("runners.revoke")}
          </Button>
        ),
    },
  ];

  const detected = (e: ExecutionEnvironment) => {
    const cmds = Object.entries(e.capabilities.agentCommands);
    const extra = [e.capabilities.gpu, e.capabilities.ollama?.online ? `Ollama（${e.capabilities.ollama.models.length}）` : null].filter(Boolean);
    return (
      <span className="web-cmds">
        {cmds.map(([cmd, ok]) => (
          <span key={cmd} className="web-cmd" data-ok={ok ? "" : undefined} title={ok ? t("environments.found") : t("environments.missing")}>
            <span aria-hidden="true">{ok ? "✓" : "✗"}</span> {cmd}
            <span className="pui-visually-hidden">{ok ? t("environments.found") : t("environments.missing")}</span>
          </span>
        ))}
        {extra.map((x) => (
          <span key={x as string} className="web-cmd" data-ok="">
            {x}
          </span>
        ))}
        {!cmds.length && !extra.length && <span className="web-muted">{t("environments.detecting")}</span>}
      </span>
    );
  };

  const envCols: TableColumn<ExecutionEnvironment>[] = [
    {
      key: "name",
      header: t("environments.name"),
      render: (e) => (
        <span className="web-cell-title">
          <b>{e.name}</b>
          <span className="web-muted">
            {t(`environments.kind_${e.kind}`)} · {t("environments.via", { runner: names.runnerName(e.runnerId) })}
          </span>
          {phone && detected(e)}
        </span>
      ),
    },
    { key: "roots", header: t("environments.allowedRoots"), render: (e) => <span className="web-mono web-wrap">{e.allowedRoots.join("\n") || "—"}</span>, hideOnNarrow: true },
    ...(phone ? [] : [{ key: "detected", header: t("environments.detected"), render: detected }]),
    { key: "status", header: t("environments.status"), render: (e) => <Badge tone={ENV_TONE[e.status]} dot>{t(`environments.status_${e.status}`)}</Badge> },
    {
      key: "actions",
      header: <span className="pui-visually-hidden">{t("runners.actions")}</span>,
      align: "end",
      render: (e) => (
        <Button
          size="sm"
          variant="ghost"
          icon={<RefreshCw />}
          aria-label={phone ? `${t("environments.check")} ${e.name}` : undefined}
          loading={check.isPending && check.variables === e.id}
          onClick={() => check.mutate(e.id, { onError: (err) => toast.show({ title: errorMessage(err, t("errors.network")), tone: "danger" }) })}
        >
          {phone ? null : t("environments.check")}
        </Button>
      ),
    },
  ];

  let body;
  if (runners.isPending) body = <Skeleton variant="block" height="160px" />;
  else if (runners.error)
    body = <ErrorState title={t("runners.loadError")} description={errorMessage(runners.error, t("errors.network"))} details={errorDetails(runners.error)} onRetry={() => void runners.refetch()} />;
  else if (!list.length)
    body = (
      <EmptyState
        icon={<Server />}
        title={t("runners.emptyTitle")}
        description={t("runners.emptyBody")}
        action={
          <Button variant="primary" icon={<Link2 />} onClick={() => setPairOpen(true)}>
            {t("runners.pair")}
          </Button>
        }
      />
    );
  else
    body = (
      <>
        <Card title={t("runners.title")} subtitle={t("runners.lead")} padding="none">
          <Table caption={t("runners.title")} columns={runnerCols} rows={list} rowKey={(r) => r.id} density="compact" />
        </Card>
        <Card title={t("environments.title")} subtitle={t("environments.lead")} padding="none">
          {envs.isPending ? (
            <Skeleton lines={3} />
          ) : (
            <Table
              caption={t("environments.title")}
              columns={envCols}
              rows={envs.data ?? []}
              rowKey={(e) => e.id}
              density="compact"
              empty={<p className="web-muted web-pad">{t("environments.empty")}</p>}
            />
          )}
        </Card>
        <p className="web-muted">{t("environments.sshNote")}</p>
      </>
    );

  return (
    <>
      <StageHeader
        breadcrumb={t("settings.teamSettings")}
        title={t("settings.runners")}
        inspectorToggle={false}
        actions={
          <Button variant="primary" icon={<Link2 />} onClick={() => setPairOpen(true)}>
            {t("runners.pair")}
          </Button>
        }
      />
      {allOffline && <OfflineBanner kind="unavailable" message={t("runners.offlineBanner")} />}
      <div className="web-scroll">
        <div className="web-settings">{body}</div>
      </div>
      <PairingDrawer open={pairOpen} onOpenChange={setPairOpen} />
    </>
  );
}
