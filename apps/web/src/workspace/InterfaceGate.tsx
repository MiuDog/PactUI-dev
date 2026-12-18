import { Button, EmptyState, StageHeader } from "@pactui/ui";
import { Blocks } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useParams } from "react-router";
import { AppFrame } from "../app/AppFrame";
import { getLastProjectId } from "../app/links";
import { getBuiltins, hrefFor, isShell, isSystem, railFor, type BuiltinContribution } from "../registry/registry";
import { useWorkspace } from "./workspaceStore";

/**
 * Every work interface's route goes through here: it only opens inside a workspace that has it on its rail.
 * System entries (settings) always open.
 */
export function InterfaceGate({ contribution, children }: { contribution: BuiltinContribution; children: ReactNode }) {
  const { t } = useTranslation();
  const { workspace, addInterface } = useWorkspace();
  if (isSystem(contribution) || isShell(contribution) || workspace.interfaces.includes(contribution.id)) return <>{children}</>;
  if (!workspace.loaded) return null;

  // Home ("/") of a workspace without the overview: go to its first interface that has a page of its own.
  if (contribution.path === "/") {
    const ctx = { lastProjectId: getLastProjectId() };
    const target = railFor(getBuiltins(), workspace.interfaces)
      .filter((b) => !isSystem(b.contribution) && !isShell(b.contribution))
      .map((b) => hrefFor(b.contribution, ctx))
      .find((h) => h !== "/");
    return <Navigate to={target ?? "/settings/interfaces"} replace />;
  }

  const name = t(contribution.contributes.rail?.label ?? contribution.name);
  return (
    <AppFrame
      defaultInspectorOpen={false}
      stage={
        <>
          <StageHeader breadcrumb={workspace.name} title={name} inspectorToggle={false} />
          <div className="web-scroll web-center">
            <EmptyState
              icon={<Blocks />}
              title={t("ws.notAdded", { name, workspace: workspace.name })}
              description={t("ws.notAddedBody")}
              action={<Button onClick={() => addInterface(contribution.id)}>{t("ws.addNamed", { name })}</Button>}
            />
          </div>
        </>
      }
    />
  );
}

/** An uploaded module's interface opens only while it is on this workspace's rail. */
export function ModuleGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { moduleId = "" } = useParams();
  const { workspace, addInterface } = useWorkspace();
  if (workspace.interfaces.includes(moduleId)) return <>{children}</>;
  if (!workspace.loaded) return null;
  return (
    <AppFrame
      defaultInspectorOpen={false}
      stage={
        <>
          <StageHeader breadcrumb={workspace.name} title={moduleId} inspectorToggle={false} />
          <div className="web-scroll web-center">
            <EmptyState
              icon={<Blocks />}
              title={t("ws.notAdded", { name: moduleId, workspace: workspace.name })}
              description={t("ws.notAddedBody")}
              action={<Button onClick={() => addInterface(moduleId)}>{t("ws.addNamed", { name: moduleId })}</Button>}
            />
          </div>
        </>
      }
    />
  );
}
