import type { Module, Run } from "@pactui/protocol";

export type HomeView = "chat" | "inbox";

const viewKey = (workspaceId: string) => `pactui.home.view.${workspaceId}`;

/** The view the user last picked by hand in this workspace (overrides the default). */
export function getStoredView(workspaceId: string): HomeView | null {
  try {
    const v = localStorage.getItem(viewKey(workspaceId));
    return v === "chat" || v === "inbox" ? v : null;
  } catch {
    return null;
  }
}

export function storeView(workspaceId: string, view: HomeView) {
  try {
    localStorage.setItem(viewKey(workspaceId), view);
  } catch {
    /* ignore */
  }
}

/**
 * Default home view (docs/ui first-screen design): a workspace with nothing in it opens on the agent
 * conversation; once it has a Run or a pending decision, it opens on the inbox.
 */
export function defaultView(input: { runs: number; openDecisions: number }): HomeView {
  return input.runs > 0 || input.openDecisions > 0 ? "inbox" : "chat";
}

export const ACTIVE_RUN: readonly Run["status"][] = ["pending", "running", "waiting_decision"];

/** Plain search of the module catalogue by name, description, id and interface labels. */
export function searchModules(modules: Module[], query: string, limit = 3): Module[] {
  const words = query
    .toLowerCase()
    .split(/[\s,，。、]+/)
    .filter(Boolean);
  const text = (m: Module) => [m.id, m.manifest.name, m.manifest.description ?? "", ...m.manifest.interfaces.map((i) => i.label)].join(" ").toLowerCase();
  if (!words.length) return modules.slice(0, limit);
  const scored = modules
    .map((m) => {
      const t = text(m);
      // CJK queries have no spaces: also count shared two-character runs.
      let score = words.filter((w) => t.includes(w)).length * 3;
      for (const w of words) for (let i = 0; i + 2 <= w.length; i++) if (t.includes(w.slice(i, i + 2))) score++;
      return { m, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.m);
}
