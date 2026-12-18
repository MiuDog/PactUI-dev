import type { CSSProperties } from "react";
import { BUILTIN_THEMES, getBuiltinTheme, resolveTheme } from "@pactui/tokens";
import { Badge, Button, Card, EmptyState, ListItem, Select, SectionHeader, Sidebar, StageHeader } from "@pactui/ui";
import { Bell, Blocks, Bot, Cpu, ExternalLink, LayoutPanelLeft, Palette, Server, User, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { useLink } from "../../app/links";
import { useMedia } from "../../app/useMedia";
import { LANGUAGES, setLanguage, type Lang } from "../../i18n";
import { setThemePreference, useThemePreference, type ThemePreference } from "../../theme/runtime";
import { AgentSourcesSection } from "./AgentSourcesSection";
import { RunnersSection } from "./RunnersSection";
import { CoreCapabilitiesSection } from "../../workspace/CoreCapabilitiesSection";
import { InterfacesEditor } from "../../workspace/InterfacesEditor";
import { ModulesSection } from "../../workspace/ModulesSection";
import { useWorkspace } from "../../workspace/workspaceStore";

const SECTIONS = [
  { id: "core", group: "workspace", icon: Cpu, key: "ws.core", ready: true },
  { id: "interfaces", group: "workspace", icon: LayoutPanelLeft, key: "ws.interfacesTitle", ready: true },
  { id: "modules", group: "workspace", icon: Blocks, key: "mod.title", ready: true },
  { id: "appearance", group: "account", icon: Palette, key: "settings.appearance", ready: true },
  { id: "profile", group: "account", icon: User, key: "settings.profile", ready: false },
  { id: "notifications", group: "account", icon: Bell, key: "settings.notifications", ready: false },
  { id: "runners", group: "workspace", icon: Server, key: "settings.runners", ready: true },
  { id: "agents", group: "workspace", icon: Bot, key: "settings.agents", ready: true },
  { id: "team", group: "team", icon: Users, key: "settings.team", ready: false },
  { id: "plugins", group: "team", icon: Blocks, key: "settings.plugins", ready: false },
] as const;

const CATALOG_URL = import.meta.env.VITE_PACTUI_CATALOG_URL ?? "http://localhost:5174";

/** Mini preview of a theme: its own resolved colours, painted with inline CSS variables. */
function ThemeSwatch({ id }: { id: string }) {
  const theme = getBuiltinTheme(id);
  if (!theme) return null;
  const c = resolveTheme(theme).tokens.color;
  const vars = { "--sw-bg": c.bg, "--sw-surface": c.surface2, "--sw-ink": c.ink, "--sw-line": c.line, "--sw-accent": c.accent, "--sw-rail": c.rail } as CSSProperties;
  return (
    <span className="web-swatch" style={vars} aria-hidden="true">
      <span className="web-swatch__rail" />
      <span className="web-swatch__side" />
      <span className="web-swatch__stage">
        <span className="web-swatch__line" />
        <span className="web-swatch__line web-swatch__line--short" />
        <span className="web-swatch__btn" />
      </span>
    </span>
  );
}

function ThemeOption({ value, label, description, current }: { value: ThemePreference; label: string; description?: string; current: boolean }) {
  const { t } = useTranslation();
  const { effective } = useThemePreference();
  return (
    <label className="web-theme-option" data-current={current ? "" : undefined}>
      <ThemeSwatch id={value === "system" ? effective : value} />
      <span className="web-theme-option__text">
        <span className="web-theme-option__label">
          <input type="radio" name="theme" value={value} checked={current} onChange={() => setThemePreference(value)} className="web-theme-option__radio" />
          {label}
          {current && <Badge tone="ok">{t("settings.current")}</Badge>}
        </span>
        {description && <span className="web-muted">{description}</span>}
      </span>
    </label>
  );
}

function Appearance() {
  const { t, i18n } = useTranslation();
  const { preference, effective } = useThemePreference();
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const effectiveName = getBuiltinTheme(effective)?.name ?? effective;
  return (
    <div className="web-settings">
      <section className="web-settings__section" aria-labelledby="theme-h">
        <h2 id="theme-h" className="web-h2">{t("settings.themeHeading")}</h2>
        <p className="web-muted">{t("settings.themeLead")}</p>
        <div className="web-theme-grid" role="radiogroup" aria-labelledby="theme-h">
          <ThemeOption value="system" label={t("settings.followSystem")} description={t("settings.followSystemBody", { name: effectiveName })} current={preference === "system"} />
          {BUILTIN_THEMES.map((th) => (
            <ThemeOption key={th.id} value={th.id as ThemePreference} label={th.name} description={th.description} current={preference === th.id} />
          ))}
        </div>
      </section>

      <section className="web-settings__section" aria-labelledby="lang-h">
        <h2 id="lang-h" className="web-h2">{t("settings.language")}</h2>
        <div className="web-settings__narrow">
          <Select label={t("settings.languageHint")} value={i18n.language} onValueChange={(v) => setLanguage(v as Lang)} options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
        </div>
      </section>

      <section className="web-settings__section" aria-labelledby="motion-h">
        <h2 id="motion-h" className="web-h2">{t("settings.motion")}</h2>
        <p className="web-muted">{t("settings.motionBody")}</p>
        <div>
          <Badge tone="dim" dot>{reduced ? t("settings.motionOn") : t("settings.motionOff")}</Badge>
        </div>
      </section>

      <Card title={t("settings.catalogHeading")}>
        <p className="web-p">{t("settings.catalogBody")}</p>
        <div className="web-row">
          <Button iconEnd={<ExternalLink />} onClick={() => window.open(CATALOG_URL, "_blank", "noopener")}>
            {t("settings.openCatalog")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { section = "appearance" } = useParams();
  const link = useLink();
  const { workspace } = useWorkspace();
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS.find((s) => s.id === "appearance")!;
  const groupLabel = (g: "workspace" | "account" | "team") =>
    g === "workspace" ? t("ws.settingsOf", { name: workspace.name }) : g === "account" ? t("nav.account") : t("settings.teamSettings");
  const sidebar = (
    <Sidebar title={t("settings.title")}>
      {(["workspace", "account", "team"] as const).map((g) => (
        <div key={g} className="web-sidebar-group">
          <SectionHeader label={groupLabel(g)} />
          {SECTIONS.filter((s) => s.group === g).map((s) => {
            const Icon = s.icon;
            return <ListItem key={s.id} icon={<Icon />} label={t(s.key)} active={current.id === s.id} meta={s.ready ? undefined : t("settings.later")} {...link(`/settings/${s.id}`)} />;
          })}
        </div>
      ))}
    </Sidebar>
  );
  const stage =
    current.id === "core" ? (
      <CoreCapabilitiesSection />
    ) : current.id === "interfaces" ? (
      <>
        <StageHeader breadcrumb={workspace.name} title={t("ws.interfacesTitle")} inspectorToggle={false} />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad web-stack">
            <p className="web-p web-muted">{t("ws.interfacesLead", { name: workspace.name })}</p>
            <InterfacesEditor />
          </div>
        </div>
      </>
    ) : current.id === "modules" ? (
      <>
        <StageHeader breadcrumb={workspace.name} title={t("mod.title")} inspectorToggle={false} />
        <div className="web-scroll">
          <div className="web-reading web-reading--pad">
            <ModulesSection />
          </div>
        </div>
      </>
    ) : current.id === "runners" ? (
      <RunnersSection />
    ) : current.id === "agents" ? (
      <AgentSourcesSection />
    ) : (
      <>
        <StageHeader title={t(current.key)} inspectorToggle={false} />
        <div className="web-scroll">
          {current.ready ? <Appearance /> : <EmptyState icon={<current.icon />} title={t("m2.title")} description={t("m2.settingsSection")} />}
        </div>
      </>
    );
  return <AppFrame sidebar={sidebar} stage={stage} />;
}
