import { Badge, Button, IconButton, SectionHeader, Skeleton } from "@pactui/ui";
import { ArrowDown, ArrowUp, Blocks } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useInstalledModules, useModuleCatalogue } from "../data/workspaceQueries";
import { getBuiltin } from "../registry/registry";
import { useWorkspace } from "./workspaceStore";

const PLACEHOLDERS = new Set(["pactui.chat", "pactui.workers", "pactui.memory"]);

export function dataKind(id: string): "server" | "placeholder" {
  return PLACEHOLDERS.has(id) ? "placeholder" : "server";
}

interface Entry {
  moduleId: string;
  label: string;
  Icon: typeof Blocks;
  disabled: boolean;
}

/**
 * Which work interfaces sit on this workspace's rail: add, remove, reorder (saved on the server).
 * The list comes from the workspace's installed modules (GET /workspaces/{W}/modules) and their
 * manifests in the org catalogue; built-in components are matched by module id.
 */
export function InterfacesEditor() {
  const { t } = useTranslation();
  const { workspace, addInterface, removeInterface, moveInterface } = useWorkspace();
  const installed = useInstalledModules(workspace.id);
  const catalogue = useModuleCatalogue();
  if (!workspace.loaded || installed.isPending || catalogue.isPending) return <Skeleton lines={4} label={t("app.loading")} />;

  const entries: Entry[] = [];
  for (const inst of installed.data ?? []) {
    const m = catalogue.data?.find((x) => x.id === inst.moduleId);
    if (!m || !m.manifest.interfaces.length) continue;
    const builtin = getBuiltin(inst.moduleId);
    const rail = builtin?.contribution.contributes.rail;
    entries.push({
      moduleId: inst.moduleId,
      label: rail ? t(rail.label) : m.manifest.interfaces[0]!.label || m.manifest.name,
      Icon: rail?.icon ?? Blocks,
      disabled: inst.status === "disabled",
    });
  }
  const byId = new Map(entries.map((e) => [e.moduleId, e]));
  const onRail = workspace.interfaces.map((id) => byId.get(id)).filter((e): e is Entry => !!e);
  const available = entries.filter((e) => !workspace.interfaces.includes(e.moduleId));

  const row = (e: Entry, on: boolean, i = 0) => {
    const kind = dataKind(e.moduleId);
    return (
      <li key={e.moduleId} className="web-ws-row">
        <span className="web-ws-row__icon" aria-hidden="true">
          <e.Icon />
        </span>
        <span className="web-ws-row__text">
          <span className="web-ws-row__label">{e.label}</span>
          <span className="web-muted">{e.disabled ? t("ws.moduleDisabled") : t(`ws.data_${kind}`)}</span>
        </span>
        <Badge tone={kind === "server" ? "info" : "dim"}>{t(`ws.dataShort_${kind}`)}</Badge>
        {on ? (
          <span className="web-ws-row__actions">
            <IconButton size="sm" variant="ghost" icon={<ArrowUp />} label={t("ws.moveUp", { name: e.label })} disabled={i === 0} onClick={() => moveInterface(e.moduleId, -1)} />
            <IconButton size="sm" variant="ghost" icon={<ArrowDown />} label={t("ws.moveDown", { name: e.label })} disabled={i === onRail.length - 1} onClick={() => moveInterface(e.moduleId, 1)} />
            <Button size="sm" variant="ghost" onClick={() => removeInterface(e.moduleId)}>
              {t("ws.remove")}
            </Button>
          </span>
        ) : (
          <Button size="sm" disabled={e.disabled} onClick={() => addInterface(e.moduleId)}>
            {t("ws.add")}
          </Button>
        )}
      </li>
    );
  };

  return (
    <div className="web-stack">
      <SectionHeader label={t("ws.onRail", { name: workspace.name })} count={onRail.length} />
      {onRail.length ? <ul className="web-ws-list">{onRail.map((e, i) => row(e, true, i))}</ul> : <p className="web-p web-muted">{t("ws.railEmpty")}</p>}
      <SectionHeader label={t("ws.available")} count={available.length} />
      {available.length ? <ul className="web-ws-list">{available.map((e) => row(e, false))}</ul> : <p className="web-p web-muted">{t("ws.allAdded")}</p>}
    </div>
  );
}
