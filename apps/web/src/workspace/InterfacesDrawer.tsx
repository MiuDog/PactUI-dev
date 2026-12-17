import { Drawer } from "@pactui/ui";
import { useTranslation } from "react-i18next";
import { InterfacesEditor } from "./InterfacesEditor";
import { useWorkspace } from "./workspaceStore";

export function InterfacesDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const { workspace } = useWorkspace();
  return (
    <Drawer open={open} onOpenChange={onOpenChange} title={t("ws.interfacesTitle")} description={t("ws.interfacesLead", { name: workspace.name })}>
      <InterfacesEditor />
    </Drawer>
  );
}
