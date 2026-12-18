/**
 * Workspace-level server data (spec/09 WP6): rail items, core capabilities, LLM endpoints, installed
 * modules, SOP records and module actions. Realtime invalidates these keys (data/realtime.ts), so a
 * change made in another browser shows up without a reload (V-05).
 */
import type {
  Capability,
  CoreView,
  FieldRead,
  CreateLlmEndpointRequest,
  CreateWorkspaceRequest,
  LlmEndpoint,
  ModuleInstallation,
  PactRecord,
  PutCoreRequest,
  Workspace,
  WorkspaceInterface,
} from "@pactui/protocol";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "./client";

export const wk = {
  interfaces: (w: string) => ["ws", "interfaces", w] as const,
  core: (w: string) => ["ws", "core", w] as const,
  llm: (w: string) => ["ws", "llm", w] as const,
  modules: (w: string) => ["ws", "modules", w] as const,
  sop: (projectId: string) => ["sop", projectId] as const,
  records: (projectId: string, collectionId: string) => ["records", projectId, collectionId] as const,
  workers: (workspaceId: string) => ["ws", "workers", workspaceId] as const,
};

export function useInterfaces(workspaceId: string | undefined) {
  return useQuery({
    queryKey: wk.interfaces(workspaceId ?? "-"),
    queryFn: async () => (await client.interfaces.list(workspaceId!)).items,
    enabled: !!workspaceId,
  });
}

export function useInstalledModules(workspaceId: string | undefined) {
  return useQuery({
    queryKey: wk.modules(workspaceId ?? "-"),
    queryFn: async () => (await client.modules.installed(workspaceId!)).items,
    enabled: !!workspaceId,
  });
}

/** Add, remove and move rail items; every change is written to the server first. */
export function useRailMutations(workspaceId: string | undefined) {
  const qc = useQueryClient();
  const key = wk.interfaces(workspaceId ?? "-");
  const refresh = () => void qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: (req: { moduleId: string; interfaceId: string }) => client.interfaces.add(workspaceId!, req),
    onSuccess: (item) => qc.setQueryData<WorkspaceInterface[]>(key, (old) => (old ? sortRail([...old.filter((x) => x.id !== item.id), item]) : old)),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (itemId: string) => client.interfaces.remove(itemId),
    onMutate: (itemId) => qc.setQueryData<WorkspaceInterface[]>(key, (old) => old?.filter((x) => x.id !== itemId)),
    onSettled: refresh,
  });
  const move = useMutation({
    mutationFn: (req: { itemId: string; before?: string; after?: string }) =>
      client.interfaces.update(req.itemId, { ...(req.before ? { before: req.before } : {}), ...(req.after ? { after: req.after } : {}) }),
    onSuccess: (item) => qc.setQueryData<WorkspaceInterface[]>(key, (old) => (old ? sortRail(old.map((x) => (x.id === item.id ? item : x))) : old)),
    onSettled: refresh,
  });
  return { add, remove, move };
}

export const sortRail = (items: WorkspaceInterface[]) => [...items].sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0));

export function useCore(workspaceId: string | undefined) {
  return useQuery<CoreView>({
    queryKey: wk.core(workspaceId ?? "-"),
    queryFn: () => client.core.get(workspaceId!),
    enabled: !!workspaceId,
  });
}

export function usePutCore(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: PutCoreRequest) => client.core.put(workspaceId, req),
    onSuccess: (view) => qc.setQueryData(wk.core(workspaceId), view),
  });
}

export function useLlmEndpoints(workspaceId: string | undefined) {
  return useQuery<LlmEndpoint[]>({
    queryKey: wk.llm(workspaceId ?? "-"),
    queryFn: async () => (await client.llmEndpoints.list(workspaceId!)).items,
    enabled: !!workspaceId,
  });
}

export function useCreateLlmEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateLlmEndpointRequest) => client.llmEndpoints.create(workspaceId, req),
    onSuccess: () => void qc.invalidateQueries({ queryKey: wk.llm(workspaceId) }),
  });
}

export function useCheckLlmEndpoint(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (endpointId: string) => client.llmEndpoints.check(endpointId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: wk.llm(workspaceId) });
      void qc.invalidateQueries({ queryKey: wk.core(workspaceId) });
    },
  });
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateWorkspaceRequest) => client.workspaces.create(req),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["me"] }),
  });
}

export const SOP_COLLECTION = "pactui.sop:task_state";

export interface SopState {
  recordId: string;
  taskId: string;
  type: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  step: number;
  exampleRef: number | null;
}

/** The SOP module's per-task state (type and step) of one project. */
export function useSopStates(workspaceId: string | undefined, projectId: string | undefined) {
  return useQuery({
    queryKey: wk.sop(projectId ?? "-"),
    queryFn: async () => {
      const page = await client.records.list(SOP_COLLECTION, { workspaceId: workspaceId!, scopeId: projectId!, limit: 200 });
      return page.items.map((r: PactRecord) => ({ recordId: r.id, ...(r.data as Omit<SopState, "recordId">) }));
    },
    enabled: !!workspaceId && !!projectId,
  });
}

/** Runs one module action from the UI and refreshes what it may have changed. */
export function useInvokeAction(projectId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: { actionId: string; input: Record<string, unknown> }) =>
      client.actions.invoke(req.actionId, { scope: { kind: "project", id: projectId! }, input: req.input }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: wk.sop(projectId ?? "-") });
      void qc.invalidateQueries({ queryKey: ["records", projectId] });
      void qc.invalidateQueries({ queryKey: ["tasks", projectId] });
    },
  });
}

export type { ModuleInstallation, Workspace };

/** Records of one collection in a project (generic module views). */
export function useRecords(workspaceId: string | undefined, collectionId: string | undefined, projectId: string | undefined) {
  return useQuery({
    queryKey: wk.records(projectId ?? "-", collectionId ?? "-"),
    queryFn: async () => (await client.records.list(collectionId!, { workspaceId: workspaceId!, scopeId: projectId!, limit: 500 })).items,
    enabled: !!workspaceId && !!collectionId && !!projectId,
  });
}

export function useWorkers(workspaceId: string | undefined) {
  return useQuery({
    queryKey: wk.workers(workspaceId ?? "-"),
    queryFn: async () => (await client.workers.list(workspaceId!)).items,
    enabled: !!workspaceId,
  });
}

/** Module management (settings → 模組): upload, install with grants, enable/disable, uninstall. */
export function useModuleAdmin(workspaceId: string | undefined) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["modules", "catalogue"] });
    void qc.invalidateQueries({ queryKey: wk.modules(workspaceId ?? "-") });
    void qc.invalidateQueries({ queryKey: wk.interfaces(workspaceId ?? "-") });
  };
  const publish = useMutation({ mutationFn: (packageBase64: string) => client.modules.publish(packageBase64), onSettled: refresh });
  const install = useMutation({
    mutationFn: (m: { moduleId: string; version: number; capabilities: Capability[]; reads: FieldRead[] }) =>
      client.modules.install(workspaceId!, { moduleId: m.moduleId, version: m.version, grantedCapabilities: m.capabilities, grantedReads: m.reads }),
    onSettled: refresh,
  });
  const setStatus = useMutation({
    mutationFn: (m: { moduleId: string; status: "enabled" | "disabled" }) => client.modules.updateInstallation(workspaceId!, m.moduleId, { status: m.status }),
    onSettled: refresh,
  });
  const uninstall = useMutation({ mutationFn: (moduleId: string) => client.modules.uninstall(workspaceId!, moduleId), onSettled: refresh });
  return { publish, install, setStatus, uninstall };
}

/** Org module catalogue (manifests: names, interfaces, reads) for the "add interface" list. */
export function useModuleCatalogue() {
  return useQuery({
    queryKey: ["modules", "catalogue"] as const,
    queryFn: async () => (await client.modules.catalogue()).items,
    staleTime: 5 * 60_000,
  });
}
