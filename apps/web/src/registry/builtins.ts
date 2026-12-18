/* First-party packages, registered through the same contribution shape third-party packages use. */
import { Bot, Brain, FolderKanban, Home, Inbox, LayoutGrid, ListChecks, MessageSquare, Play, Settings } from "lucide-react";
import { lazy } from "react";
import { makePlaceholder } from "../features/placeholder/PlaceholderPage";
import { getBuiltin, registerBuiltin } from "./registry";

// Each first-party stage is its own chunk, loaded when its route is first visited.
const HomePage = lazy(() => import("../features/home/HomePage").then((m) => ({ default: m.HomePage })));
const OverviewPage = lazy(() => import("../features/overview/OverviewPage").then((m) => ({ default: m.OverviewPage })));
const BoardPage = lazy(() => import("../features/board/BoardPage").then((m) => ({ default: m.BoardPage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const RunsPage = lazy(() => import("../features/runs/RunsPage").then((m) => ({ default: m.RunsPage })));
const DecisionsPage = lazy(() => import("../features/decisions/DecisionsPage").then((m) => ({ default: m.DecisionsPage })));
const SopPage = lazy(() => import("../features/sop/SopPage").then((m) => ({ default: m.SopPage })));

let done = false;

export function registerBuiltins() {
  if (done || getBuiltin("pactui.home")) return;
  done = true;

  // Home: the first screen of every workspace (agent conversation, then the inbox). Owned by the shell.
  registerBuiltin(
    {
      id: "pactui.home",
      kind: "ui",
      name: "nav.homeTab",
      path: "/",
      contributes: { rail: { icon: Home, label: "nav.homeTab", badge: "count", order: 1 } },
      mobile: { priority: "high" },
      scope: "shell",
    },
    HomePage,
  );

  registerBuiltin(
    {
      id: "pactui.overview",
      kind: "ui",
      name: "nav.overview",
      path: "/overview",
      contributes: { rail: { icon: FolderKanban, label: "nav.overview", badge: "none", order: 10 } },
      mobile: { priority: "normal" },
    },
    OverviewPage,
  );

  // Prototype of the unified SOP (docs/sop/), demo data only.
  registerBuiltin(
    {
      id: "pactui.sop",
      kind: "ui",
      name: "nav.sop",
      path: "/sop",
      contributes: { rail: { icon: ListChecks, label: "nav.sop", badge: "none", order: 15 } },
      mobile: { priority: "low" },
    },
    SopPage,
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
    { id: "pactui.workers", key: "workers", icon: Bot, order: 60, priority: "low" as const },
    { id: "pactui.memory", key: "memory", icon: Brain, order: 70, priority: "low" as const },
  ];
  registerBuiltin(
    {
      id: "pactui.runs",
      kind: "ui",
      name: "nav.runs",
      path: "/projects/:projectId/runs/:runId?",
      contributes: { rail: { icon: Play, label: "nav.runs", badge: "none", order: 40 } },
      mobile: { priority: "normal" },
      href: ({ lastProjectId }) => (lastProjectId ? `/projects/${lastProjectId}/runs` : "/"),
      activeFor: (p) => /^\/projects\/[^/]+\/runs/.test(p),
    },
    RunsPage,
  );

  registerBuiltin(
    {
      id: "pactui.decisions",
      kind: "ui",
      name: "nav.decisions",
      path: "/decisions",
      contributes: { rail: { icon: Inbox, label: "nav.decisions", badge: "count", order: 50 } },
      mobile: { priority: "high" },
    },
    DecisionsPage,
  );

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
      scope: "system",
      href: () => "/settings/appearance",
      activeFor: (p) => p.startsWith("/settings"),
    },
    SettingsPage,
  );
}
