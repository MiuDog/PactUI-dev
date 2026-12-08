import { Avatar, CommandPalette, Drawer, ListItem, Menu, OfflineBanner, Rail, RailItem, Shell, type CommandItem } from "@pactui/ui";
import { FolderKanban, LogOut, MoreHorizontal, Palette, Plus } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router";
import { useProjects, useSignOut } from "../data/queries";
import { useDecisionsOf } from "../data/agentQueries";
import { useBackgroundRealtime, useConnectivity } from "../data/realtime";
import { getBuiltins, hrefFor, isActive, mobileTabs } from "../registry/registry";
import { getLastProjectId, useLink } from "./links";
import { useSession } from "./session";

interface AppFrameProps {
  sidebar?: ReactNode;
  stage: ReactNode;
  inspector?: ReactNode;
  /** Wide inspector open by default (overview/board: yes). */
  defaultInspectorOpen?: boolean;
}

/**
 * The host shell every built-in renders into: rail (from the registry), mobile tabs, offline banner,
 * command palette. Packages supply only sidebar / stage / inspector.
 */
export function AppFrame({ sidebar, stage, inspector, defaultInspectorOpen = true }: AppFrameProps) {
  const { t } = useTranslation();
  const { me, team } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const link = useLink();
  const signOut = useSignOut();
  const connectivity = useConnectivity();
  const projects = useProjects(team?.id);
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const activeIds = useMemo(() => (projects.data ?? []).filter((p) => p.status === "active").map((p) => p.id), [projects.data]);
  useBackgroundRealtime(team?.id, activeIds);
  const decisions = useDecisionsOf(activeIds);
  const badges: Record<string, number> = { "pactui.decisions": decisions.open.length };

  const builtins = getBuiltins();
  const last = getLastProjectId();
  const ctx = { lastProjectId: last && (projects.data ?? []).some((p) => p.id === last) ? last : (activeIds[0] ?? last) };
  const main = builtins.filter((b) => b.contribution.contributes.rail && b.contribution.contributes.rail.placement !== "footer");
  const footer = builtins.filter((b) => b.contribution.contributes.rail?.placement === "footer");
  const { tabs, more } = mobileTabs(builtins);

  const item = (b: (typeof builtins)[number], after?: () => void) => {
    const rail = b.contribution.contributes.rail!;
    const Icon = rail.icon;
    const n = badges[b.contribution.id];
    return (
      <RailItem
        key={b.contribution.id}
        icon={<Icon />}
        label={t(rail.label)}
        badge={rail.badge === "count" && n ? n : rail.badge === "dot" && n ? "dot" : undefined}
        active={isActive(b.contribution, location.pathname)}
        {...link(hrefFor(b.contribution, ctx), after)}
      />
    );
  };

  const commands = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];
    for (const p of projects.data ?? [])
      list.push({ id: `p:${p.id}`, group: "Project", label: p.name, icon: <FolderKanban />, keywords: [p.goal], onSelect: () => navigate(`/projects/${p.id}/board`) });
    for (const b of builtins) {
      const rail = b.contribution.contributes.rail;
      if (!rail) continue;
      const Icon = rail.icon;
      list.push({ id: `n:${b.contribution.id}`, group: t("nav.label"), label: t(rail.label), icon: <Icon />, onSelect: () => navigate(hrefFor(b.contribution, ctx)) });
    }
    list.push({ id: "c:new-project", group: t("nav.more"), label: t("overview.newProject"), icon: <Plus />, onSelect: () => navigate("/?new=project") });
    list.push({ id: "c:appearance", group: t("nav.more"), label: t("settings.appearance"), icon: <Palette />, onSelect: () => navigate("/settings/appearance") });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects.data, t, navigate]);

  const account = (
    <Menu
      side="right"
      align="end"
      label={t("nav.account")}
      trigger={<RailItem icon={<Avatar name={me.user.displayName} size="xs" decorative />} label={t("nav.account")} />}
      items={[
        { id: "who", type: "label", label: t("nav.signedInAs", { name: me.user.displayName }) },
        { id: "sep", type: "separator" },
        { id: "appearance", label: t("settings.appearance"), icon: <Palette />, onSelect: () => navigate("/settings/appearance") },
        { id: "signout", label: t("nav.signOut"), icon: <LogOut />, onSelect: () => void signOut().then(() => navigate("/login")) },
      ]}
    />
  );

  const banner =
    connectivity === "online" ? undefined : (
      <OfflineBanner kind={connectivity} message={t(`offline.${connectivity}`)} onRetry={() => window.location.reload()} retryLabel={t("offline.retry")} />
    );

  return (
    <>
      <Shell
        label={t("app.name")}
        persistKey="pactui.web.layout"
        defaultInspectorOpen={defaultInspectorOpen}
        banner={banner}
        rail={
          <Rail
            label={t("nav.label")}
            brand={
              <>
                <a className="web-logo" aria-label={t("nav.home")} {...link("/")}>
                  P
                </a>
                {team && (
                  <span className="web-team" title={team.name} aria-label={team.name}>
                    <Avatar name={team.name} size="sm" decorative />
                  </span>
                )}
              </>
            }
            footer={
              <>
                {footer.map((b) => item(b))}
                {account}
              </>
            }
          >
            {main.map((b) => item(b))}
          </Rail>
        }
        mobileTabs={
          <Rail label={t("nav.label")} orientation="horizontal">
            {tabs.map((b) => item(b))}
            <RailItem icon={<MoreHorizontal />} label={t("nav.more")} active={more.some((b) => isActive(b.contribution, location.pathname))} onClick={() => setMoreOpen(true)} aria-haspopup="dialog" />
          </Rail>
        }
        sidebar={sidebar}
        stage={<div id="main" className="web-stage">{stage}</div>}
        inspector={inspector}
      />
      <Drawer side="bottom" open={moreOpen} onOpenChange={setMoreOpen} title={t("nav.more")}>
        <div className="web-more">
          {more.map((b) => {
            const rail = b.contribution.contributes.rail!;
            const Icon = rail.icon;
            return <ListItem key={b.contribution.id} icon={<Icon />} label={t(rail.label)} active={isActive(b.contribution, location.pathname)} {...link(hrefFor(b.contribution, ctx), () => setMoreOpen(false))} />;
          })}
          <ListItem icon={<LogOut />} label={t("nav.signOut")} description={t("nav.signedInAs", { name: me.user.displayName })} onClick={() => void signOut().then(() => navigate("/login"))} />
        </div>
      </Drawer>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
    </>
  );
}
