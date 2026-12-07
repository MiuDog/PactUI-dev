/* First-party packages, registered through the same contribution shape third-party packages use. */
import { Bot, Brain, Home, Inbox, LayoutGrid, MessageSquare, Play, Settings } from "lucide-react";
import { BoardPage } from "../features/board/BoardPage";
import { OverviewPage } from "../features/overview/OverviewPage";
import { makePlaceholder } from "../features/placeholder/PlaceholderPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { getBuiltin, registerBuiltin } from "./registry";

let done = false;

export function registerBuiltins() {
  if (done || getBuiltin("pactui.overview")) return;
  done = true;

  registerBuiltin(
    {
      id: "pactui.overview",
      kind: "ui",
      name: "nav.overview",
      path: "/",
      contributes: { rail: { icon: Home, label: "nav.overview", badge: "none", order: 10 } },
      mobile: { priority: "high" },
    },
    OverviewPage,
  );

  registerBuiltin(
    {
      id: "pactui.board",
      kind: "ui",
      name: "nav.board",
      path: "/projects/:projectId/board",
      contributes: { rail: { icon: LayoutGrid, label: "nav.board", badge: "none", order: 20 } },
      mobile: { priority: "high" },
      href: ({ lastProjectId }) => (lastProjectId ? `/projects/${lastProjectId}/board` : "/"),
      activeFor: (p) => /^\/projects\/[^/]+\/board/.test(p),
    },
    BoardPage,
  );

  const placeholders = [
    { id: "pactui.chat", key: "chat", icon: MessageSquare, order: 30, priority: "high" as const },
    { id: "pactui.runs", key: "runs", icon: Play, order: 40, priority: "normal" as const },
    { id: "pactui.decisions", key: "decisions", icon: Inbox, order: 50, priority: "high" as const },
    { id: "pactui.workers", key: "workers", icon: Bot, order: 60, priority: "low" as const },
    { id: "pactui.memory", key: "memory", icon: Brain, order: 70, priority: "low" as const },
  ];
  for (const p of placeholders)
    registerBuiltin(
      {
        id: p.id,
        kind: "ui",
        name: `nav.${p.key}`,
        path: `/${p.key}`,
        contributes: { rail: { icon: p.icon, label: `nav.${p.key}`, badge: "none", order: p.order } },
        mobile: { priority: p.priority },
      },
      makePlaceholder(`nav.${p.key}`, `m2.${p.key}`, p.icon),
    );

  registerBuiltin(
    {
      id: "pactui.settings",
      kind: "ui",
      name: "nav.settings",
      path: "/settings/:section?",
      contributes: { rail: { icon: Settings, label: "nav.settings", badge: "none", order: 100, placement: "footer" } },
      mobile: { priority: "low" },
      href: () => "/settings/appearance",
      activeFor: (p) => p.startsWith("/settings"),
    },
    SettingsPage,
  );
}
