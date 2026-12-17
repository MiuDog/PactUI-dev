import { Badge, Button, IconButton, SectionHeader } from "@pactui/ui";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getBuiltins, interfaceCatalog } from "../registry/registry";
import { canAdd, SERVER_INTERFACES } from "./workspaceModel";
import { useWorkspace } from "./workspaceStore";

const PLACEHOLDERS = new Set(["pactui.chat", "pactui.workers", "pactui.memory"]);

export function dataKind(id: string): "server" | "placeholder" | "local" {
  return SERVER_INTERFACES.has(id) ? "server" : PLACEHOLDERS.has(id) ? "placeholder" : "local";
}

/** Which work interfaces sit on this workspace's rail: add, remove, reorder. */
export function InterfacesEditor() {
  const { t } = useTranslation();
  const { workspace, addInterface, removeInterface, moveInterface } = useWorkspace();
  const catalog = interfaceCatalog(getBuiltins());
  const byId = new Map(catalog.map((b) => [b.contribution.id, b]));
  const installed = workspace.interfaces.map((id) => byId.get(id)).filter((b) => !!b);
  const available = catalog.filter((b) => !workspace.interfaces.includes(b.contribution.id));

  const row = (b: (typeof catalog)[number], on: boolean, i = 0) => {
    const c = b.contribution;
    const Icon = c.contributes.rail!.icon;
    const kind = dataKind(c.id);
    const addable = canAdd(workspace, c.id);
    return (
      <li key={c.id} className="web-ws-row">
        <span className="web-ws-row__icon" aria-hidden="true">
          <Icon />
        </span>
        <span className="web-ws-row__text">
          <span className="web-ws-row__label">{t(c.contributes.rail!.label)}</span>
          <span className="web-muted">{!on && !addable ? t("ws.needsServer") : t(`ws.data_${kind}`)}</span>
        </span>
        <Badge tone={kind === "server" ? "info" : "dim"}>{t(`ws.dataShort_${kind}`)}</Badge>
        {on ? (
          <span className="web-ws-row__actions">
            <IconButton size="sm" variant="ghost" icon={<ArrowUp />} label={t("ws.moveUp", { name: t(c.contributes.rail!.label) })} disabled={i === 0} onClick={() => moveInterface(c.id, -1)} />
            <IconButton size="sm" variant="ghost" icon={<ArrowDown />} label={t("ws.moveDown", { name: t(c.contributes.rail!.label) })} disabled={i === installed.length - 1} onClick={() => moveInterface(c.id, 1)} />
            <Button size="sm" variant="ghost" onClick={() => removeInterface(c.id)}>
              {t("ws.remove")}
            </Button>
          </span>
        ) : (
          <Button size="sm" disabled={!addable} onClick={() => addInterface(c.id)}>
            {t("ws.add")}
          </Button>
        )}
      </li>
    );
  };

  return (
    <div className="web-stack">
      <SectionHeader label={t("ws.onRail", { name: workspace.name })} count={installed.length} />
      {installed.length ? <ul className="web-ws-list">{installed.map((b, i) => row(b, true, i))}</ul> : <p className="web-p web-muted">{t("ws.railEmpty")}</p>}
      <SectionHeader label={t("ws.available")} count={available.length} />
      {available.length ? <ul className="web-ws-list">{available.map((b) => row(b, false))}</ul> : <p className="web-p web-muted">{t("ws.allAdded")}</p>}
    </div>
  );
}
