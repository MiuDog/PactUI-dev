import type { CoreView, LlmEndpoint, LlmProvider, PutCoreRequest } from "@pactui/protocol";
import { Badge, Button, Card, Checkbox, Drawer, ErrorState, Select, Skeleton, StageHeader, TextField, useToast } from "@pactui/ui";
import { Plus, RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../app/FullPageError";
import { useLink } from "../app/links";
import { useSession } from "../app/session";
import { useIsPhone } from "../app/useMedia";
import { useAgentSources, useEnvironments } from "../data/agentQueries";
import { useCheckLlmEndpoint, useCore, useCreateLlmEndpoint, useLlmEndpoints, usePutCore } from "../data/workspaceQueries";
import { toKeyRef } from "./legacyMigration";

const PROVIDERS: LlmProvider[] = ["anthropic", "openai", "ollama", "openai_compatible"];
const CHECK_TONE = { ok: "ok", error: "danger", unchecked: "dim" } as const;
const NONE = "-";

export const coreRequest = (v: CoreView): PutCoreRequest => ({
  llmEndpointId: v.llm?.endpointId ?? null,
  agentSourceIds: v.agents.map((a) => a.sourceId),
  defaultEnvironmentId: v.runtime?.environmentId ?? null,
});

/**
 * Workspace settings → core capabilities (spec/09 §7.2): the LLM endpoint, agent sources and default
 * environment every work interface reads. Saved on the server with each change.
 */
export function CoreCapabilitiesSection() {
  const { t } = useTranslation();
  const toast = useToast();
  const link = useLink();
  const { workspace } = useSession();
  const W = workspace?.id ?? "";
  const core = useCore(W || undefined);
  const endpoints = useLlmEndpoints(W || undefined);
  const sources = useAgentSources(W || undefined);
  const envs = useEnvironments(W || undefined);
  const put = usePutCore(W);
  const check = useCheckLlmEndpoint(W);
  const [creating, setCreating] = useState(false);

  const header = <StageHeader breadcrumb={workspace?.name} title={t("ws.core")} inspectorToggle={false} />;
  if (core.isPending)
    return (
      <>
        {header}
        <div className="web-scroll web-reading web-reading--pad">
          <Skeleton lines={6} label={t("app.loading")} />
        </div>
      </>
    );
  if (core.error || !core.data)
    return (
      <>
        {header}
        <div className="web-scroll web-center">
          <ErrorState title={t("errors.generic")} description={errorMessage(core.error, t("errors.network"))} onRetry={() => void core.refetch()} retryLabel={t("errors.retry")} />
        </div>
      </>
    );

  const view = core.data;
  const save = (patch: Partial<PutCoreRequest>) =>
    put.mutate({ ...coreRequest(view), ...patch }, { onError: (e) => toast.show({ title: errorMessage(e, t("errors.network")), tone: "danger" }) });
  const current: LlmEndpoint | undefined = endpoints.data?.find((e) => e.id === view.llm?.endpointId);
  const chosenAgents = new Set(view.agents.map((a) => a.sourceId));

  return (
    <>
      {header}
      <div className="web-scroll">
        <div className="web-reading web-reading--pad web-stack">
          <p className="web-p web-muted">{t("ws.coreLead")}</p>
          {view.missing.length > 0 && (
            <p className="web-sop-core">
              <Badge tone="warn">{t("ws.missing")}</Badge>
              <span>{view.missing.map((k) => t(`ws.coreKind_${k}`)).join("、")}</span>
            </p>
          )}

          <Card
            title={t("ws.llm")}
            subtitle={t("ws.llmLead")}
            actions={
              <Button size="sm" variant="ghost" icon={<Plus />} onClick={() => setCreating(true)}>
                {t("ws.llmAdd")}
              </Button>
            }
          >
            <div className="web-stack web-settings__narrow">
              <Select
                label={t("ws.llmEndpoint")}
                value={view.llm?.endpointId ?? NONE}
                onValueChange={(v) => save({ llmEndpointId: v === NONE ? null : (v as PutCoreRequest["llmEndpointId"]) })}
                options={[{ value: NONE, label: t("ws.notSet") }, ...(endpoints.data ?? []).map((e) => ({ value: e.id, label: `${e.name} · ${t(`ws.provider_${e.provider}`)} · ${e.model}` }))]}
              />
              {view.llm && (
                <div className="web-row">
                  <Badge tone={CHECK_TONE[view.llm.status]}>{t(`ws.llmStatus_${view.llm.status}`)}</Badge>
                  {!view.llm.keyPresent && view.llm.keyRef && <Badge tone="warn">{t("ws.keyMissing", { name: view.llm.keyRef.replace(/^secret:/, "") })}</Badge>}
                  <Button size="sm" variant="ghost" icon={<RefreshCw />} loading={check.isPending} onClick={() => check.mutate(view.llm!.endpointId)}>
                    {t("ws.llmCheck")}
                  </Button>
                </div>
              )}
              {current?.check.error && <p className="web-form__error">{current.check.error}</p>}
            </div>
          </Card>

          <Card title={t("ws.agents")} subtitle={t("ws.agentsLead")}>
            {(sources.data ?? []).length ? (
              <ul className="web-sop-substeps">
                {(sources.data ?? []).map(({ source }) => (
                  <li key={source.id}>
                    <Checkbox
                      label={source.name}
                      checked={chosenAgents.has(source.id)}
                      onCheckedChange={(on) =>
                        save({ agentSourceIds: on ? [...chosenAgents, source.id] : [...chosenAgents].filter((x) => x !== source.id) } as Partial<PutCoreRequest>)
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="web-p web-muted">
                {t("ws.noAgentSources")}{" "}
                <a className="web-link" {...link("/settings/agents")}>
                  {t("settings.agents")}
                </a>
              </p>
            )}
          </Card>

          <Card title={t("ws.runtime")} subtitle={t("ws.runtimeLead")}>
            <div className="web-settings__narrow">
              <Select
                label={t("ws.runtime")}
                hideLabel
                value={view.runtime?.environmentId ?? NONE}
                onValueChange={(v) => save({ defaultEnvironmentId: v === NONE ? null : (v as PutCoreRequest["defaultEnvironmentId"]) })}
                options={[{ value: NONE, label: t("ws.notSet") }, ...(envs.data ?? []).map((e) => ({ value: e.id, label: `${e.name} · ${t(`environments.kind_${e.kind}`)}` }))]}
              />
            </div>
          </Card>

          <Card title={t("ws.workersCore")}>
            <ul className="web-sop-substeps">
              {view.workers.items.map((w) => (
                <li key={w.id} className="web-row">
                  <span>{w.name}</span>
                  {w.isDefault && <Badge tone="info">{t("ws.defaultWorker")}</Badge>}
                  <Badge tone="dim">{t("ws.queued", { count: w.queued })}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <LlmEndpointDrawer workspaceId={W} open={creating} onOpenChange={setCreating} onCreated={(id) => save({ llmEndpointId: id as PutCoreRequest["llmEndpointId"] })} />
    </>
  );
}

function LlmEndpointDrawer({ workspaceId, open, onOpenChange, onCreated }: { workspaceId: string; open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const create = useCreateLlmEndpoint(workspaceId);
  const [provider, setProvider] = useState<LlmProvider>("anthropic");
  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [keyName, setKeyName] = useState("");
  const keyRef = keyName.trim() ? toKeyRef(keyName) : null;
  const keyError = keyName.trim() && !keyRef ? t("ws.keyRefInvalid") : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!model.trim() || keyError) return;
    try {
      const ep = await create.mutateAsync({ name: name.trim() || `${t(`ws.provider_${provider}`)} · ${model.trim()}`, provider, model: model.trim(), baseUrl: baseUrl.trim() || null, keyRef });
      onCreated(ep.id);
      onOpenChange(false);
      setName("");
      setModel("");
      setBaseUrl("");
      setKeyName("");
    } catch {
      /* shown inline */
    }
  };

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side={phone ? "bottom" : "right"}
      title={t("ws.llmAdd")}
      description={t("ws.llmAddLead")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("task.cancel")}
          </Button>
          <Button variant="primary" type="submit" form="llm-endpoint" loading={create.isPending} disabled={!model.trim() || !!keyError}>
            {t("task.save")}
          </Button>
        </>
      }
    >
      <form id="llm-endpoint" className="web-form" onSubmit={submit} noValidate>
        <Select label={t("ws.provider")} value={provider} onValueChange={(v) => setProvider(v as LlmProvider)} options={PROVIDERS.map((p) => ({ value: p, label: t(`ws.provider_${p}`) }))} />
        <TextField label={t("ws.model")} value={model} onChange={(e) => setModel(e.currentTarget.value)} required />
        <TextField label={t("ws.endpointName")} value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <TextField label={t("ws.baseUrl")} value={baseUrl} onChange={(e) => setBaseUrl(e.currentTarget.value)} hint={t("ws.baseUrlHint")} />
        <TextField label={t("ws.keyRef")} value={keyName} onChange={(e) => setKeyName(e.currentTarget.value)} hint={t("ws.keyRefHint")} error={keyError} autoComplete="off" spellCheck={false} />
        {create.error && (
          <p className="web-form__error" role="alert">
            {errorMessage(create.error, t("errors.network"))}
          </p>
        )}
      </form>
    </Drawer>
  );
}
