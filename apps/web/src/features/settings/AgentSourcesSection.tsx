import { AGENT_SOURCE_TEMPLATES, type AgentSourceWithStatus } from "@pactui/protocol";
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, OfflineBanner, Skeleton, StageHeader, TextField, useToast } from "@pactui/ui";
import { Bot, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorDetails, errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useIsPhone } from "../../app/useMedia";
import { useAgentSources, useCheckAgentSource, useCreateAgentSource, useRemoveAgentSource, useRunnerHealth } from "../../data/agentQueries";
import { reasonLabel, useAgentNames } from "../agents/labels";

const AVAIL_TONE = { available: "ok", unavailable: "danger", unknown: "dim" } as const;

/** "KEY=VALUE" per line → record; ignores blank lines and lines without "=". */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const i = line.indexOf("=");
    if (i <= 0) continue;
    const key = line.slice(0, i).trim();
    if (key) out[key] = line.slice(i + 1).trim();
  }
  return out;
}

/** Split args like a shell would for simple cases: spaces separate, "double quotes" group. */
export function parseArgs(text: string): string[] {
  return [...text.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]!);
}

function SourceCard({ item }: { item: AgentSourceWithStatus }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { team } = useSession();
  const names = useAgentNames();
  const check = useCheckAgentSource(team?.id ?? "");
  const remove = useRemoveAgentSource(team?.id ?? "");
  const [confirm, setConfirm] = useState(false);
  const s = item.source;
  const template = s.kind === "acp" ? AGENT_SOURCE_TEMPLATES.find((x) => x.registryId === s.config.registryId) : undefined;
  return (
    <Card
      as="article"
      title={s.name}
      subtitle={template ? t("sources.fromTemplate", { name: template.name }) : s.kind === "acp" ? t("sources.customAcp") : "Ollama"}
      actions={
        confirm ? (
          <span className="web-row">
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              {t("task.cancel")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={remove.isPending}
              onClick={() => remove.mutate(s.id, { onSuccess: () => toast.show({ title: t("sources.removed", { name: s.name }), tone: "ok" }), onError: (e) => toast.show({ title: errorMessage(e, t("errors.network")), tone: "danger" }) })}
            >
              {t("sources.confirmRemove")}
            </Button>
          </span>
        ) : (
          <span className="web-row">
            <Button size="sm" icon={<RefreshCw />} loading={check.isPending} onClick={() => check.mutate(s.id, { onError: (e) => toast.show({ title: errorMessage(e, t("errors.network")), tone: "danger" }) })}>
              {t("sources.check")}
            </Button>
            <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={() => setConfirm(true)} aria-label={t("sources.remove", { name: s.name })}>
              {t("sources.removeShort")}
            </Button>
          </span>
        )
      }
    >
      <dl className="web-dl web-dl--stack">
        {s.kind === "acp" ? (
          <>
            <div>
              <dt>{t("sources.command")}</dt>
              <dd className="web-mono">{[s.config.command, ...s.config.args].join(" ")}</dd>
            </div>
            <div>
              <dt>{t("sources.env")}</dt>
              <dd>
                {Object.keys(s.config.env).length ? (
                  <span className="web-cmds">
                    {Object.entries(s.config.env).map(([k, v]) => (
                      <span key={k} className="web-cmd web-mono">
                        {k}={v}
                      </span>
                    ))}
                  </span>
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </>
        ) : (
          <div>
            <dt>{t("sources.model")}</dt>
            <dd className="web-mono">{s.config.model}</dd>
          </div>
        )}
        <div>
          <dt>{t("sources.availability")}</dt>
          <dd>
            <ul className="web-avail">
              {item.availability.map((a) => (
                <li key={a.environmentId ?? "none"}>
                  <Badge tone={AVAIL_TONE[a.status]} dot>
                    {t(`sources.avail_${a.status}`)}
                  </Badge>
                  <span>{a.environmentId ? names.envName(a.environmentId) : t("sources.noEnvironment")}</span>
                  {a.reason && <span className="web-muted">{reasonLabel(t, a.reason)}</span>}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
    </Card>
  );
}

type TemplateId = (typeof AGENT_SOURCE_TEMPLATES)[number]["registryId"] | "custom";

function AddSourceDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useIsPhone();
  const { team } = useSession();
  const create = useCreateAgentSource(team?.id ?? "");
  const [tpl, setTpl] = useState<TemplateId>("claude-agent-acp");
  const [name, setName] = useState("");
  const [command, setCommand] = useState("");
  const [args, setArgs] = useState("");
  const [env, setEnv] = useState("");
  const [touched, setTouched] = useState(false);

  const pick = (id: TemplateId) => {
    setTpl(id);
    const x = AGENT_SOURCE_TEMPLATES.find((y) => y.registryId === id);
    setName(x ? x.name : "");
    setCommand(x ? x.config.command : "");
    setArgs("");
  };
  useEffect(() => {
    if (!open) return;
    create.reset();
    pick("claude-agent-acp");
    setEnv("");
    setTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !command.trim()) return;
    try {
      await create.mutateAsync({
        kind: "acp",
        name: name.trim(),
        config: { command: command.trim(), args: parseArgs(args), env: parseEnv(env), ...(tpl !== "custom" ? { registryId: tpl } : {}) },
      });
      toast.show({ title: t("sources.created", { name: name.trim() }), tone: "ok" });
      onOpenChange(false);
    } catch {
      /* shown inline */
    }
  };

  const options: { id: TemplateId; label: string; hint: string }[] = [
    ...AGENT_SOURCE_TEMPLATES.map((x) => ({ id: x.registryId, label: x.name, hint: x.config.command })),
    { id: "custom", label: t("sources.custom"), hint: t("sources.customHint") },
  ];

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("sources.addTitle")}
      description={t("sources.addLead")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="add-source" loading={create.isPending}>
            {t("sources.addSubmit")}
          </Button>
        </>
      }
    >
      <form id="add-source" className="web-form" onSubmit={submit} noValidate>
        <fieldset className="web-fieldset">
          <legend>{t("sources.template")}</legend>
          <div className="web-choice-grid" role="radiogroup">
            {options.map((o) => (
              <label key={o.id} className="web-choice" data-current={tpl === o.id ? "" : undefined}>
                <input type="radio" name="tpl" value={o.id} checked={tpl === o.id} onChange={() => pick(o.id)} className="web-theme-option__radio" />
                <span className="web-choice__text">
                  <b>{o.label}</b>
                  <span className="web-muted web-mono">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <TextField label={t("sources.name")} value={name} onChange={(e) => setName(e.target.value)} error={touched && !name.trim() ? t("auth.required") : undefined} required maxLength={80} />
        <TextField label={t("sources.command")} value={command} onChange={(e) => setCommand(e.target.value)} error={touched && !command.trim() ? t("auth.required") : undefined} hint={t("sources.commandHint")} required />
        <TextField label={t("sources.args")} value={args} onChange={(e) => setArgs(e.target.value)} hint={t("sources.argsHint")} placeholder="--acp" />
        <TextField multiline rows={4} label={t("sources.env")} value={env} onChange={(e) => setEnv(e.target.value)} hint={t("sources.envHint")} placeholder={"ANTHROPIC_API_KEY=secret:anthropic"} />
        {create.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(create.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}

/** Settings → Agent 來源: list with availability per environment, add from templates or custom ACP, check, delete. */
export function AgentSourcesSection() {
  const { t } = useTranslation();
  const link = useLink();
  const { team } = useSession();
  const sources = useAgentSources(team?.id);
  const { health } = useRunnerHealth(team?.id);
  const [addOpen, setAddOpen] = useState(false);

  let body;
  if (sources.isPending)
    body = (
      <div className="web-stack">
        <Skeleton variant="block" height="140px" />
        <Skeleton variant="block" height="140px" />
      </div>
    );
  else if (sources.error) body = <ErrorState title={t("sources.loadError")} description={errorMessage(sources.error, t("errors.network"))} details={errorDetails(sources.error)} onRetry={() => void sources.refetch()} />;
  else if (!sources.data.length)
    body = (
      <EmptyState
        icon={<Bot />}
        title={t("sources.emptyTitle")}
        description={t("sources.emptyBody")}
        action={
          <Button variant="primary" icon={<Plus />} onClick={() => setAddOpen(true)}>
            {t("sources.add")}
          </Button>
        }
      />
    );
  else
    body = (
      <div className="web-source-grid">
        {sources.data.map((s) => (
          <SourceCard key={s.source.id} item={s} />
        ))}
      </div>
    );

  return (
    <>
      <StageHeader
        breadcrumb={t("settings.teamSettings")}
        title={t("settings.agents")}
        inspectorToggle={false}
        actions={
          <Button variant="primary" icon={<Plus />} onClick={() => setAddOpen(true)}>
            {t("sources.add")}
          </Button>
        }
      />
      {health === "none" && (
        <OfflineBanner
          kind="unavailable"
          message={
            <>
              {t("sources.noRunner")}{" "}
              <a className="web-link" {...link("/settings/runners?pair=1")}>
                {t("runners.pair")}
              </a>
            </>
          }
        />
      )}
      {health === "offline" && <OfflineBanner kind="unavailable" message={t("runners.offlineBanner")} />}
      <div className="web-scroll">
        <div className="web-settings">
          <p className="web-muted">{t("sources.lead")}</p>
          {body}
        </div>
      </div>
      <AddSourceDrawer open={addOpen} onOpenChange={setAddOpen} />
    </>
  );
}
