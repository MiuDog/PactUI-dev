import type { Module, ModuleInstallation } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { Badge, Button, Card, Drawer, Skeleton, useToast } from "@pactui/ui";
import { Blocks, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useInstalledModules, useModuleAdmin, useModuleCatalogue } from "../data/workspaceQueries";
import { useWorkspace } from "./workspaceStore";

const toBase64 = async (file: File) => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

const errorText = (err: unknown) => (err instanceof PactApiError ? err.message : String(err));

/**
 * Settings → 模組: the org's module catalogue as this workspace sees it. Upload a package, approve the
 * permissions it asks for and enable it; it then goes on the rail and can be used. Built-in modules
 * are always installed; they can be disabled but not removed.
 */
export function ModulesSection() {
  const { t } = useTranslation();
  const toast = useToast();
  const { workspace, addInterface } = useWorkspace();
  const catalogue = useModuleCatalogue();
  const installed = useInstalledModules(workspace.id);
  const admin = useModuleAdmin(workspace.id);
  const [review, setReview] = useState<Module | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!workspace.loaded || catalogue.isPending || installed.isPending) return <Skeleton lines={4} label={t("app.loading")} />;

  const byId = new Map<string, ModuleInstallation>((installed.data ?? []).map((i) => [i.moduleId, i]));
  const modules = [...(catalogue.data ?? [])].sort((a, b) => Number(a.origin === "builtin") - Number(b.origin === "builtin") || a.manifest.name.localeCompare(b.manifest.name));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    try {
      const mod = await admin.publish.mutateAsync(await toBase64(file));
      setReview(mod);
    } catch (err) {
      setUploadError(errorText(err));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const enable = async (m: Module) => {
    try {
      await admin.install.mutateAsync({ moduleId: m.id, version: m.version, capabilities: m.manifest.capabilities, reads: m.manifest.reads });
      const iface = m.manifest.interfaces[0];
      if (iface && !workspace.interfaces.includes(m.id)) addInterface(m.id);
      toast.show({ tone: "ok", title: t("mod.enabled", { name: m.manifest.name }) });
      setReview(null);
    } catch (err) {
      toast.show({ tone: "danger", title: t("mod.failed"), description: errorText(err) });
    }
  };

  const row = (m: Module) => {
    const inst = byId.get(m.id);
    const builtin = m.origin === "builtin";
    return (
      <li key={m.id} className="web-ws-row">
        <span className="web-ws-row__icon" aria-hidden="true">
          <Blocks />
        </span>
        <span className="web-ws-row__text">
          <span className="web-ws-row__label">
            {m.manifest.name} <span className="web-muted">v{m.version}</span>
          </span>
          <span className="web-muted">{m.manifest.description || m.id}</span>
        </span>
        <span className="web-row">
          {builtin && <Badge>{t("mod.builtin")}</Badge>}
          {m.manifest.author.kind === "agent" && <Badge tone="info">{t("mod.byAgent")}</Badge>}
          {inst ? (
            <>
              <Badge tone={inst.status === "enabled" ? "ok" : "warn"}>{t(`mod.status_${inst.status}`)}</Badge>
              <Button
                size="sm"
                variant="ghost"
                loading={admin.setStatus.isPending && admin.setStatus.variables?.moduleId === m.id}
                onClick={() => admin.setStatus.mutate({ moduleId: m.id, status: inst.status === "enabled" ? "disabled" : "enabled" })}
              >
                {inst.status === "enabled" ? t("mod.disable") : t("mod.enable")}
              </Button>
              {!builtin && (
                <Button size="sm" variant="ghost" onClick={() => admin.uninstall.mutate(m.id)}>
                  {t("mod.remove")}
                </Button>
              )}
            </>
          ) : (
            <Button size="sm" onClick={() => setReview(m)}>
              {t("mod.install")}
            </Button>
          )}
        </span>
      </li>
    );
  };

  return (
    <div className="web-stack">
      <p className="web-p web-muted">{t("mod.lead", { name: workspace.name })}</p>
      <Card
        title={t("mod.catalogue")}
        actions={
          <Button size="sm" icon={<Upload />} loading={admin.publish.isPending} onClick={() => fileRef.current?.click()}>
            {t("mod.upload")}
          </Button>
        }
      >
        <input ref={fileRef} type="file" accept=".zip,application/zip" hidden aria-label={t("mod.upload")} onChange={(e) => void onFile(e.currentTarget.files?.[0])} />
        {uploadError && <p className="web-form__error">{uploadError}</p>}
        <ul className="web-ws-list">{modules.map(row)}</ul>
      </Card>

      <Drawer
        open={!!review}
        onOpenChange={(o) => !o && setReview(null)}
        title={review ? t("mod.reviewTitle", { name: review.manifest.name }) : ""}
        description={t("mod.reviewLead")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setReview(null)}>
              {t("mod.later")}
            </Button>
            <Button loading={admin.install.isPending} onClick={() => review && void enable(review)}>
              {t("mod.approveEnable")}
            </Button>
          </>
        }
      >
        {review && (
          <div className="web-stack">
            <section>
              <h3 className="web-h3">{t("mod.capabilities")}</h3>
              {review.manifest.capabilities.length ? (
                <ul className="web-sop-substeps">
                  {review.manifest.capabilities.map((c) => (
                    <li key={c}>
                      <code>{c}</code>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="web-muted">{t("mod.none")}</p>
              )}
            </section>
            <section>
              <h3 className="web-h3">{t("mod.reads")}</h3>
              {review.manifest.reads.length ? (
                <ul className="web-sop-substeps">
                  {review.manifest.reads.map((r) => (
                    <li key={`${r.source}:${r.scope}`}>
                      <code>{r.source}</code> <span className="web-muted">({t(`mod.scope_${r.scope}`)})</span>：{r.fields.join("、")}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="web-muted">{t("mod.none")}</p>
              )}
            </section>
            {review.manifest.harness?.some((h) => h.layer === "command") && <p className="web-muted">{t("mod.runsCode")}</p>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
