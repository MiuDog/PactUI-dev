import type { PairingCodeResponse } from "@pactui/protocol";
import { Badge, Button, CopyField, Countdown, Drawer, ErrorState } from "@pactui/ui";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useCreatePairingCode, useEnvironments, useRunners } from "../../data/agentQueries";

/** Server origin the runner should talk to (the API origin when the web app is served elsewhere). */
export function serverOrigin(): string {
  const api = import.meta.env.VITE_PACTUI_API as string | undefined;
  if (api) return api.replace(/\/+$/, "");
  return typeof window === "undefined" ? "http://localhost:7300" : window.location.origin;
}

export function pairCommand(origin: string, code: string): string {
  return `pactui runner pair --url ${origin} --code ${code}`;
}

/**
 * One-time pairing code (10-minute countdown) and the exact command to run on the host; waits for the
 * runner to come online (team-scope realtime) and confirms with its detected environment.
 */
export function PairingDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const { team } = useSession();
  const runners = useRunners(team?.id);
  const envs = useEnvironments(team?.id);
  const create = useCreatePairingCode(team?.id ?? "");
  const [code, setCode] = useState<PairingCodeResponse | null>(null);
  const [expired, setExpired] = useState(false);
  const known = useRef<Set<string> | null>(null);

  const generate = () => {
    setExpired(false);
    setCode(null);
    known.current = new Set((runners.data ?? []).map((r) => r.id));
    create.mutate(undefined, { onSuccess: setCode });
  };

  useEffect(() => {
    if (open) generate();
    else {
      setCode(null);
      known.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const paired = code && known.current ? (runners.data ?? []).find((r) => !known.current!.has(r.id)) : undefined;
  const online = paired?.status === "online";
  const pairedEnvs = paired ? (envs.data ?? []).filter((e) => e.runnerId === paired.id) : [];
  const origin = serverOrigin();

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("runners.pairTitle")}
      description={t("runners.pairLead")}
      footer={
        paired ? (
          <Button variant="primary" onClick={() => onOpenChange(false)}>
            {t("runners.done")}
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
        )
      }
    >
      <div className="web-pair">
        {create.error ? (
          <ErrorState size="sm" title={t("runners.codeFailed")} description={errorMessage(create.error, t("errors.network"))} onRetry={generate} retrying={create.isPending} />
        ) : paired ? (
          <div className="web-pair__done" role="status">
            <CheckCircle2 aria-hidden="true" />
            <div>
              <div className="web-pair__done-title">{online ? t("runners.pairedOnline", { name: paired.name }) : t("runners.pairedWaiting", { name: paired.name })}</div>
              <p className="web-muted">
                {[paired.os, paired.arch, paired.runnerVersion && `v${paired.runnerVersion}`].filter(Boolean).join(" · ")}
              </p>
              {pairedEnvs.map((e) => (
                <div key={e.id} className="web-pair__env">
                  <Badge tone={e.status === "available" ? "ok" : e.status === "checking" ? "info" : "danger"} dot>
                    {t(`environments.status_${e.status}`)}
                  </Badge>
                  <span>{e.name}</span>
                  <span className="web-muted">
                    {Object.entries(e.capabilities.agentCommands)
                      .filter(([, ok]) => ok)
                      .map(([cmd]) => cmd)
                      .join("、") || t("environments.detecting")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <ol className="web-steps">
              <li>
                <span>{t("runners.step1")}</span>
              </li>
              <li>
                <span>{t("runners.step2")}</span>
                {code ? (
                  <>
                    <CopyField label={t("runners.command")} value={pairCommand(origin, code.code)} />
                    <div className="web-pair__code">
                      <CopyField size="lg" label={t("runners.code")} value={code.code} />
                      <Countdown until={code.expiresAt} label={t("runners.validFor")} expiredLabel={t("runners.codeExpired")} onExpire={() => setExpired(true)} />
                    </div>
                  </>
                ) : (
                  <span className="web-muted">{t("runners.generating")}</span>
                )}
              </li>
              <li>
                <span>{t("runners.step3")}</span>
                {expired ? (
                  <Button size="sm" icon={<RefreshCw />} onClick={generate} loading={create.isPending}>
                    {t("runners.newCode")}
                  </Button>
                ) : (
                  <span className="web-pair__waiting" role="status">
                    <span className="pui-spinner" aria-hidden="true" />
                    {t("runners.waiting")}
                  </span>
                )}
              </li>
            </ol>
            <p className="web-muted">{t("runners.pairNote")}</p>
          </>
        )}
      </div>
    </Drawer>
  );
}
