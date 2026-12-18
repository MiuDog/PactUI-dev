import type { Workspace, WorkspaceInterface } from "@pactui/protocol";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useSession } from "../app/session";
import { sortRail, useCreateWorkspace, useInterfaces, useModuleCatalogue, useRailMutations } from "../data/workspaceQueries";

/**
 * The current workspace (spec/09 §9.4): everything comes from the server; the browser keeps only which
 * workspace is open, under `pactui.workspace.current`.
 */
const KEY = "pactui.workspace.current";
const listeners = new Set<() => void>();
let currentId: string | null = read();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setCurrentWorkspaceId(id: string | null) {
  if (id === currentId) return;
  currentId = id;
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCurrentWorkspaceId(): string | null {
  return useSyncExternalStore(subscribe, () => currentId, () => currentId);
}

/** Picks the open workspace: the remembered one if it is still listed, else the first. */
export function pickWorkspace(list: Workspace[], remembered: string | null): Workspace | undefined {
  return list.find((w) => w.id === remembered) ?? list[0];
}

export interface WorkspaceView {
  id: string;
  name: string;
  description: string;
  /** Module ids on the rail, in rail order. */
  interfaces: string[];
  items: WorkspaceInterface[];
  /** false until the rail has loaded from the server. */
  loaded: boolean;
}

export interface WorkspaceApi {
  workspace: WorkspaceView;
  workspaces: Workspace[];
  switchTo(id: string): void;
  create(name: string): Promise<Workspace>;
  addInterface(moduleId: string): void;
  removeInterface(moduleId: string): void;
  moveInterface(moduleId: string, delta: -1 | 1): void;
}

export function useWorkspace(): WorkspaceApi {
  const { me, workspace: ws } = useSession();
  const rail = useInterfaces(ws?.id);
  const catalogue = useModuleCatalogue();
  const { add, remove, move } = useRailMutations(ws?.id);
  const createWs = useCreateWorkspace();
  const items = useMemo(() => sortRail(rail.data ?? []), [rail.data]);

  const workspace: WorkspaceView = {
    id: ws?.id ?? "",
    name: ws?.name ?? "",
    description: ws?.description ?? "",
    interfaces: items.map((i) => i.moduleId),
    items,
    loaded: rail.isSuccess,
  };

  const addInterface = useCallback(
    (moduleId: string) => {
      const m = catalogue.data?.find((x) => x.id === moduleId);
      const interfaceId = m?.manifest.interfaces[0]?.id ?? "main";
      add.mutate({ moduleId, interfaceId });
    },
    [add, catalogue.data],
  );
  const removeInterface = useCallback(
    (moduleId: string) => {
      const item = items.find((i) => i.moduleId === moduleId);
      if (item) remove.mutate(item.id);
    },
    [items, remove],
  );
  const moveInterface = useCallback(
    (moduleId: string, delta: -1 | 1) => {
      const i = items.findIndex((x) => x.moduleId === moduleId);
      const other = items[i + delta];
      if (i < 0 || !other) return;
      move.mutate(delta < 0 ? { itemId: items[i]!.id, before: other.id } : { itemId: items[i]!.id, after: other.id });
    },
    [items, move],
  );

  return {
    workspace,
    workspaces: me.workspaces,
    switchTo: useCallback((id: string) => setCurrentWorkspaceId(id), []),
    create: useCallback(async (name: string) => {
      const w = await createWs.mutateAsync({ name: name.trim() });
      setCurrentWorkspaceId(w.id);
      return w;
    }, [createWs]),
    addInterface,
    removeInterface,
    moveInterface,
  };
}
