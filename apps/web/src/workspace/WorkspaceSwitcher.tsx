import { Avatar, Button, Drawer, Menu, TextField } from "@pactui/ui";
import { Check, Plus, Settings2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useWorkspace } from "./workspaceStore";

interface Props {
  onSwitch: (id: string) => void;
  onCreated: () => void;
}

/** Top-left of the rail: which workspace you are in, switch to another, create one, open its settings. */
export function WorkspaceSwitcher({ onSwitch, onCreated }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { workspace, workspaces, create } = useWorkspace();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const submit = () => {
    if (!name.trim()) return;
    create(name);
    setName("");
    setCreating(false);
    onCreated();
  };

  return (
    <>
      <Menu
        side="right"
        align="start"
        label={t("ws.switcher")}
        trigger={
          <button type="button" className="web-ws-switch" aria-label={t("ws.current", { name: workspace.name })} title={workspace.name}>
            <Avatar name={workspace.name} size="sm" decorative />
          </button>
        }
        items={[
          { id: "label", type: "label", label: t("ws.label") },
          ...workspaces.map((w) => ({
            id: w.id,
            label: w.boundToServer ? `${w.name}（${t("ws.serverShort")}）` : w.name,
            icon: w.id === workspace.id ? <Check /> : <Avatar name={w.name} size="xs" decorative />,
            onSelect: () => w.id !== workspace.id && onSwitch(w.id),
          })),
          { id: "sep", type: "separator" as const },
          { id: "new", label: t("ws.create"), icon: <Plus />, onSelect: () => setCreating(true) },
          { id: "settings", label: t("ws.settings"), icon: <Settings2 />, onSelect: () => navigate("/settings/core") },
        ]}
      />
      <Drawer
        open={creating}
        onOpenChange={setCreating}
        title={t("ws.create")}
        description={t("ws.createLead")}
        footer={
          <Button variant="primary" disabled={!name.trim()} onClick={submit}>
            {t("ws.createSubmit")}
          </Button>
        }
      >
        <form
          className="web-stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <TextField label={t("ws.name")} value={name} onChange={(e) => setName(e.currentTarget.value)} autoFocus />
        </form>
      </Drawer>
    </>
  );
}
