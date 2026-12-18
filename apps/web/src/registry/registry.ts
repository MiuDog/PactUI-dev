import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";

/**
 * First-party contribution registry (docs/sdk/ui.md §3.1–3.2). Built-in features register with the
 * same manifest shape third-party UI packages will use; the shell builds the rail, the mobile tabs
 * and the routes from it. Icons are lucide components here (manifests carry an SVG string).
 */
export interface BuiltinContribution {
  /** PluginId, e.g. "pactui.board". */
  id: string;
  kind: "ui" | "panel";
  /** i18n key of the package name. */
  name: string;
  /** Route pattern the stage owns. */
  path: string;
  contributes: {
    rail?: {
      icon: LucideIcon;
      /** i18n key */
      label: string;
      badge: "none" | "count" | "dot";
      order: number;
      /** footer = bottom of the rail (settings). */
      placement?: "main" | "footer";
    };
  };
  mobile?: { priority: "high" | "normal" | "low" };
  /**
   * workspace (default): a work interface the user adds to a workspace's rail.
   * system: always present, outside any workspace (settings).
   * shell: always present at the top of every workspace's rail (home); not a module the user adds.
   */
  scope?: "workspace" | "system" | "shell";
  /** Where the rail item points; may depend on context (the board needs a project). */
  href?: (ctx: { lastProjectId: string | null }) => string;
  /** Paths (prefix match) for which this package is the active rail item. */
  activeFor?: (pathname: string) => boolean;
}

export interface RegisteredBuiltin {
  contribution: BuiltinContribution;
  Component: ComponentType;
}

const registry = new Map<string, RegisteredBuiltin>();

export function registerBuiltin(contribution: BuiltinContribution, Component: ComponentType): void {
  if (registry.has(contribution.id)) throw new Error(`builtin ${contribution.id} is already registered`);
  registry.set(contribution.id, { contribution, Component });
}

export function getBuiltins(): RegisteredBuiltin[] {
  return [...registry.values()].sort((a, b) => (a.contribution.contributes.rail?.order ?? 999) - (b.contribution.contributes.rail?.order ?? 999));
}

export function getBuiltin(id: string): RegisteredBuiltin | undefined {
  return registry.get(id);
}

export function hrefFor(c: BuiltinContribution, ctx: { lastProjectId: string | null }): string {
  return c.href ? c.href(ctx) : c.path;
}

export function isActive(c: BuiltinContribution, pathname: string): boolean {
  if (c.activeFor) return c.activeFor(pathname);
  return c.path === "/" ? pathname === "/" : pathname.startsWith(c.path);
}

/** Mobile bottom tabs: up to 4 by priority (then rail order), the rest go under "more". */
export function mobileTabs(list: RegisteredBuiltin[]): { tabs: RegisteredBuiltin[]; more: RegisteredBuiltin[] } {
  const withRail = list.filter((b) => b.contribution.contributes.rail);
  const rank = { high: 0, normal: 1, low: 2 } as const;
  const sorted = [...withRail].sort(
    (a, b) =>
      rank[a.contribution.mobile?.priority ?? "normal"] - rank[b.contribution.mobile?.priority ?? "normal"] ||
      a.contribution.contributes.rail!.order - b.contribution.contributes.rail!.order,
  );
  // Keep the order the caller gave (registry order, or a workspace's own rail order).
  const tabs = sorted.slice(0, 4).sort((a, b) => withRail.indexOf(a) - withRail.indexOf(b));
  return { tabs, more: sorted.slice(4) };
}

export function isSystem(c: BuiltinContribution): boolean {
  return c.scope === "system";
}

export function isShell(c: BuiltinContribution): boolean {
  return c.scope === "shell";
}

/** The rail of one workspace: shell entries (home), its work interfaces in the workspace's order, then system entries. */
export function railFor(list: RegisteredBuiltin[], interfaces: string[]): RegisteredBuiltin[] {
  const byId = new Map(list.map((b) => [b.contribution.id, b]));
  const picked = interfaces
    .map((id) => byId.get(id))
    .filter((b): b is RegisteredBuiltin => !!b && !!b.contribution.contributes.rail && !isSystem(b.contribution) && !isShell(b.contribution));
  return [...list.filter((b) => isShell(b.contribution)), ...picked, ...list.filter((b) => isSystem(b.contribution))];
}

/** Everything a workspace could add to its rail. */
export function interfaceCatalog(list: RegisteredBuiltin[]): RegisteredBuiltin[] {
  return list.filter((b) => b.contribution.contributes.rail && !isSystem(b.contribution) && !isShell(b.contribution));
}
