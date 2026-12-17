import { Button, Checkbox, Drawer, SectionHeader, useToast } from "@pactui/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../app/FullPageError";
import { useSession } from "../app/session";
import { client } from "../data/client";
import { useInstalledModules } from "../data/workspaceQueries";
import { markLegacyDone, readLegacy, runImport, type LegacyWorkspace } from "./legacyMigration";

/**
 * Asks once, on the first sign-in after the prototype: move the browser's workspaces to the server
 * (spec/09 §9.3, V-04). Either answer renames the key, so it is never asked again.
 */
export function LegacyImport() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { workspace } = useSession();
  const [legacy, setLegacy] = useState<LegacyWorkspace[] | null>(() => readLegacy());
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const installed = useInstalledModules(workspace?.id);
  if (!legacy || !workspace) return null;

  const bound = legacy.find((w) => w.boundToServer);
  const others = legacy.filter((w) => w !== bound);
  const close = () => {
    markLegacyDone();
    setLegacy(null);
  };
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const ids = new Set((installed.data ?? []).map((i) => i.moduleId));
      const reports = await runImport(client, workspace.id, legacy, ticked, ids);
      const unmatched = [...new Set(reports.flatMap((r) => r.unmatchedAgents))];
      markLegacyDone();
      setLegacy(null);
      void qc.invalidateQueries({ queryKey: ["me"] });
      void qc.invalidateQueries({ queryKey: ["ws"] });
      toast.show({
        title: t("ws.importDone", { count: reports.length }),
        description: unmatched.length ? t("ws.importUnmatched", { agents: unmatched.map((a) => t(`ws.agent_${a}`, { defaultValue: a })).join("、") }) : undefined,
        tone: "ok",
      });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open
      onOpenChange={(o) => !o && !busy && close()}
      title={t("ws.importTitle")}
      description={t("ws.importLead")}
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={close}>
            {t("ws.importSkip")}
          </Button>
          <Button variant="primary" loading={busy} disabled={installed.isPending} onClick={() => void run()}>
            {t("ws.importRun")}
          </Button>
        </>
      }
    >
      <div className="web-stack">
        {bound && <p className="web-p">{t("ws.importBound", { from: bound.name, to: workspace.name })}</p>}
        {others.length > 0 && (
          <>
            <SectionHeader label={t("ws.importOthers")} count={others.length} />
            <ul className="web-sop-substeps">
              {others.map((w) => (
                <li key={w.id}>
                  <Checkbox
                    label={w.name}
                    description={w.description || undefined}
                    checked={ticked.has(w.id)}
                    onCheckedChange={(on) =>
                      setTicked((prev) => {
                        const n = new Set(prev);
                        if (on) n.add(w.id);
                        else n.delete(w.id);
                        return n;
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="web-p web-muted">{t("ws.importNoTasks")}</p>
        {error != null && (
          <p className="web-form__error" role="alert">
            {errorMessage(error, t("errors.network"))}
          </p>
        )}
      </div>
    </Drawer>
  );
}
