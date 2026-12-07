import type {
  Assignee,
  CreateProjectRequest,
  CreateTaskRequest,
  MeResponse,
  Project,
  Task,
  TaskStatus,
  UpdateTaskRequest,
} from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { QueryClient, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { client } from "./client";
import { hasDirectory, shortId, type DirectoryEntry } from "./directory";
import { setToken } from "./session";
import { patchTask, replaceTask } from "./taskCache";

export const qk = {
  status: ["status"] as const,
  me: ["me"] as const,
  directory: ["directory"] as const,
  projects: (teamId: string) => ["projects", teamId] as const,
  project: (id: string) => ["project", id] as const,
  tasks: (projectId: string) => ["tasks", projectId] as const,
};

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // 4xx are answers, not outages: don't retry them.
        retry: (count, error) => !(error instanceof PactApiError && error.status < 500) && count < 2,
      },
      mutations: { retry: false },
    },
  });
}

export function isUnauthenticated(e: unknown): boolean {
  return e instanceof PactApiError && e.status === 401;
}

/* ---------- auth ---------- */

export function useStatus() {
  return useQuery({ queryKey: qk.status, queryFn: () => client.status(), staleTime: 60_000 });
}

export function useMe(enabled = true) {
  return useQuery({ queryKey: qk.me, queryFn: () => client.me(), enabled, staleTime: 5 * 60_000 });
}

export function useSignOut() {
  const qc = useQueryClient();
  return async () => {
    try {
      await client.logout();
    } catch {
      /* token may already be invalid */
    }
    setToken(null);
    qc.clear();
  };
}

/* ---------- directory (assignee names) ---------- */

export function useDirectory() {
  const me = useQuery({ queryKey: qk.me, queryFn: () => client.me(), staleTime: 5 * 60_000 });
  const dir = useQuery({
    queryKey: qk.directory,
    queryFn: async (): Promise<DirectoryEntry[]> => (hasDirectory(client) ? client.directory() : []),
    staleTime: 10 * 60_000,
  });
  return useMemo(() => {
    const entries = new Map<string, DirectoryEntry>();
    for (const e of dir.data ?? []) entries.set(e.id, e);
    if (me.data) entries.set(me.data.user.id, { id: me.data.user.id, name: me.data.user.displayName, kind: "user" });
    const nameOf = (a: Assignee | null | undefined, fallback: { user: string; worker: string }) => {
      if (!a) return null;
      return entries.get(a.id)?.name ?? `${a.kind === "worker" ? fallback.worker : fallback.user} ${shortId(a.id)}`;
    };
    return { entries: [...entries.values()], nameOf, meId: me.data?.user.id ?? null };
  }, [dir.data, me.data]);
}

/* ---------- projects ---------- */

export function useProjects(teamId: string | undefined) {
  return useQuery({
    queryKey: qk.projects(teamId ?? "-"),
    queryFn: async () => (await client.projects.list(teamId!)).items,
    enabled: !!teamId,
  });
}

export function useProject(projectId: string | undefined) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.project(projectId ?? "-"),
    queryFn: () => client.projects.get(projectId!),
    enabled: !!projectId,
    initialData: () => {
      for (const [, list] of qc.getQueriesData<Project[]>({ queryKey: ["projects"] })) {
        const p = list?.find((x) => x.id === projectId);
        if (p) return p;
      }
      return undefined;
    },
  });
}

export function useCreateProject(teamId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateProjectRequest) => client.projects.create(teamId!, req),
    onSuccess: (p) => {
      qc.setQueryData<Project[]>(qk.projects(teamId!), (old) => [p, ...(old ?? []).filter((x) => x.id !== p.id)]);
      qc.setQueryData(qk.project(p.id), p);
      qc.setQueryData<Task[]>(qk.tasks(p.id), []);
    },
  });
}

/* ---------- tasks ---------- */

async function fetchAllTasks(projectId: string): Promise<Task[]> {
  const out: Task[] = [];
  let cursor: string | undefined;
  do {
    const page = await client.tasks.list(projectId, { limit: 200, ...(cursor ? { cursor } : {}) });
    out.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return out;
}

export function useTasks(projectId: string | undefined) {
  return useQuery({ queryKey: qk.tasks(projectId ?? "-"), queryFn: () => fetchAllTasks(projectId!), enabled: !!projectId });
}

/** Tasks of several projects (overview KPIs and cards). */
export function useTasksOf(projectIds: string[]) {
  return useQueries({
    queries: projectIds.map((id) => ({ queryKey: qk.tasks(id), queryFn: () => fetchAllTasks(id) })),
  });
}

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: CreateTaskRequest) => client.tasks.create(projectId, req),
    onSuccess: (t) => qc.setQueryData<Task[]>(qk.tasks(projectId), (old) => replaceTask(old, t)),
  });
}

interface MoveVars {
  task: Task;
  to: TaskStatus;
  rank: string;
}

/** Board drag: optimistic status + rank, server transition, revert on failure (caller shows the reason). */
export function useMoveTask(projectId: string) {
  const qc = useQueryClient();
  const key = qk.tasks(projectId);
  return useMutation({
    mutationFn: ({ task, to, rank }: MoveVars) =>
      task.status === to ? client.tasks.update(task.id, { rank }, { ifMatch: task.version }) : client.tasks.transition(task.id, { to, rank }, { ifMatch: task.version }),
    onMutate: async ({ task, to, rank }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, (old) => patchTask(old, task.id, { status: to, rank }));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSuccess: (t) => qc.setQueryData<Task[]>(key, (old) => replaceTask(old, t)),
  });
}

export function useUpdateTask(projectId: string) {
  const qc = useQueryClient();
  const key = qk.tasks(projectId);
  return useMutation({
    mutationFn: ({ task, patch }: { task: Task; patch: UpdateTaskRequest }) => client.tasks.update(task.id, patch, { ifMatch: task.version }),
    onMutate: async ({ task, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, (old) => patchTask(old, task.id, patch as Partial<Task>));
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
      if (e instanceof PactApiError && e.code === "conflict") void qc.invalidateQueries({ queryKey: key });
    },
    onSuccess: (t) => qc.setQueryData<Task[]>(key, (old) => replaceTask(old, t)),
  });
}

export function useTransitionTask(projectId: string) {
  const qc = useQueryClient();
  const key = qk.tasks(projectId);
  return useMutation({
    mutationFn: ({ task, to }: { task: Task; to: TaskStatus }) => client.tasks.transition(task.id, { to }, { ifMatch: task.version }),
    onMutate: async ({ task, to }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, (old) => patchTask(old, task.id, { status: to }));
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSuccess: (t) => qc.setQueryData<Task[]>(key, (old) => replaceTask(old, t)),
  });
}

export function useAssignTask(projectId: string) {
  const qc = useQueryClient();
  const key = qk.tasks(projectId);
  return useMutation({
    mutationFn: ({ task, assignee }: { task: Task; assignee: Assignee | null }) =>
      assignee ? client.tasks.assign(task.id, assignee) : client.tasks.unassign(task.id),
    onMutate: async ({ task, assignee }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Task[]>(key);
      qc.setQueryData<Task[]>(key, (old) => patchTask(old, task.id, { assignee }));
      return { previous };
    },
    onError: (_e, _v, ctx) => ctx?.previous && qc.setQueryData(key, ctx.previous),
    onSuccess: (t) => qc.setQueryData<Task[]>(key, (old) => replaceTask(old, t)),
  });
}

export type { MeResponse };
