import { Badge, Card, Checkbox, Select, StageHeader, TextField } from "@pactui/ui";
import { useTranslation } from "react-i18next";
import { AGENT_SOURCES, LLM_PROVIDERS, RUNTIMES, type AgentSource, type LlmProvider, type Runtime } from "./workspaceModel";
import { useWorkspace } from "./workspaceStore";

/** Workspace settings → core capabilities: the LLM API, agent sources and runtime every work interface reads. */
export function CoreCapabilitiesSection() {
  const { t } = useTranslation();
  const { workspace, updateCore } = useWorkspace();
  const core = workspace.core;
  const llm = (patch: Partial<typeof core.llm>) => updateCore({ ...core, llm: { ...core.llm, ...patch } });
  const toggleAgent = (a: AgentSource, on: boolean) => updateCore({ ...core, agents: on ? [...core.agents, a] : core.agents.filter((x) => x !== a) });

  return (
    <>
      <StageHeader breadcrumb={workspace.name} title={t("ws.core")} meta={<Badge tone="dim">{t("ws.demo")}</Badge>} inspectorToggle={false} />
      <div className="web-scroll">
        <div className="web-reading web-reading--pad web-stack">
          <p className="web-p web-muted">{t("ws.coreLead")}</p>
          <Card title={t("ws.llm")} subtitle={t("ws.llmLead")}>
            <div className="web-stack web-settings__narrow">
              <Select label={t("ws.provider")} value={core.llm.provider} onValueChange={(v) => llm({ provider: v as LlmProvider })} options={LLM_PROVIDERS.map((p) => ({ value: p, label: t(`ws.provider_${p}`) }))} />
              <TextField label={t("ws.model")} value={core.llm.model} onChange={(e) => llm({ model: e.currentTarget.value })} disabled={core.llm.provider === "none"} />
              <TextField label={t("ws.baseUrl")} value={core.llm.baseUrl} onChange={(e) => llm({ baseUrl: e.currentTarget.value })} hint={t("ws.baseUrlHint")} disabled={core.llm.provider === "none"} />
              <TextField label={t("ws.keyRef")} value={core.llm.keyRef} onChange={(e) => llm({ keyRef: e.currentTarget.value })} hint={t("ws.keyRefHint")} disabled={core.llm.provider === "none"} autoComplete="off" spellCheck={false} />
            </div>
          </Card>
          <Card title={t("ws.agents")} subtitle={t("ws.agentsLead")}>
            <ul className="web-sop-substeps">
              {AGENT_SOURCES.map((a) => (
                <li key={a}>
                  <Checkbox label={t(`ws.agent_${a}`)} checked={core.agents.includes(a)} onCheckedChange={(on) => toggleAgent(a, on)} />
                </li>
              ))}
            </ul>
          </Card>
          <Card title={t("ws.runtime")} subtitle={t("ws.runtimeLead")}>
            <div className="web-settings__narrow">
              <Select label={t("ws.runtime")} hideLabel value={core.runtime} onValueChange={(v) => updateCore({ ...core, runtime: v as Runtime })} options={RUNTIMES.map((r) => ({ value: r, label: t(`ws.runtime_${r}`) }))} />
            </div>
          </Card>
          <Card title={t("ws.whoReads")}>
            <p className="web-p">{t("ws.whoReadsBody")}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
