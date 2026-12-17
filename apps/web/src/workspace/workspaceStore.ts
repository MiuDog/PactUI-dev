import { useCallback, useSyncExternalStore } from "react";
import { current, isValidState, seedWorkspaces, type CoreCapabilities, type Workspace, type WorkspaceState } from "./workspaceModel";
import * as model from "./workspaceModel";

const KEY = "pactui.workspaces.v1";
const listeners = new Set<() => void>();
let state: WorkspaceState = load();

function load(): WorkspaceState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
    }
  } catch {
    /* ignore */
  }
  return seedWorkspaces();
}

function set(next: WorkspaceState) {
  if (next === state) return;
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Test helper: back to the seed (and forget what the browser kept). */
export function resetWorkspaces(next: WorkspaceState = seedWorkspaces()) {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  state = next;
  for (const l of listeners) l();
}

export interface WorkspaceApi {
  workspace: Workspace;
  workspaces: Workspace[];
  switchTo(id: string): void;
  create(name: string): Workspace;
  addInterface(id: string): void;
  removeInterface(id: string): void;
  moveInterface(id: string, delta: -1 | 1): void;
  updateCore(core: CoreCapabilities): void;
}

export function useWorkspace(): WorkspaceApi {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  const ws = current(s);
  const id = ws.id;
  return {
    workspace: ws,
    workspaces: s.workspaces,
    switchTo: useCallback((to: string) => set(model.switchTo(state, to)), []),
    create: useCallback((name: string) => {
      set(model.createWorkspace(state, name));
      return current(state);
    }, []),
    addInterface: useCallback((i: string) => set(model.addInterface(state, id, i)), [id]),
    removeInterface: useCallback((i: string) => set(model.removeInterface(state, id, i)), [id]),
    moveInterface: useCallback((i: string, d: -1 | 1) => set(model.moveInterface(state, id, i, d)), [id]),
    updateCore: useCallback((core: CoreCapabilities) => set(model.updateCore(state, id, core)), [id]),
  };
}

/**
 * The read side every work interface uses: the current workspace's core capabilities
 * (LLM API, agent sources, runtime). Interfaces render from this and never keep their own copy.
 */
export function useCoreCapabilities(): { workspace: Workspace; core: CoreCapabilities } {
  const { workspace } = useWorkspace();
  return { workspace, core: workspace.core };
}
