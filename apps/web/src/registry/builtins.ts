/* First-party packages, registered through the same contribution shape third-party packages use. */
import { Bot, Brain, Home, Inbox, LayoutGrid, MessageSquare, Play, Settings } from "lucide-react";
import { lazy } from "react";
import { makePlaceholder } from "../features/placeholder/PlaceholderPage";
import { getBuiltin, registerBuiltin } from "./registry";

// Each first-party stage is its own chunk, loaded when its route is first visited.
const OverviewPage = lazy(() => import("../features/overview/OverviewPage").then((m) => ({ default: m.OverviewPage })));
const BoardPage = lazy(() => import("../features/board/BoardPage").then((m) => ({ default: m.BoardPage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })));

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
