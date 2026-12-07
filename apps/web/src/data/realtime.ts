import type { PactEvent, Task } from "@pactui/protocol";
import type { ConnectionState } from "@pactui/sdk";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { client } from "./client";
import { qk } from "./queries";
import { applyTaskEvent } from "./taskCache";

/* ---------- recently changed by someone else (brief highlight) ---------- */

const flashed = new Map<string, number>();
const flashListeners = new Set<() => void>();
let flashVersion = 0;

function flash(id: string) {
  flashed.set(id, Date.now());
  flashVersion++;
  flashListeners.forEach((l) => l());
  setTimeout(() => {
    flashed.delete(id);
    flashVersion++;
    flashListeners.forEach((l) => l());
  }, 1600);
}

export function useFlashed(): (id: string) => boolean {
  useSyncExternalStore(
    (l) => {
      flashListeners.add(l);
      return () => flashListeners.delete(l);
    },
    () => flashVersion,
  );
  return (id) => flashed.has(id);
}

/* ---------- project subscription ---------- */

/**
 * Subscribe to a project's task.* events and apply them to the TanStack Query cache.
 * resync_required → refetch the projection. Events by `meId` are ours (already applied optimistically).
 */
export function useProjectRealtime(projectId: string | undefined, meId: string | null) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!projectId) return;
    const key = qk.tasks(projectId);
    const unsubscribe = client.realtime.subscribe(
      { kind: "project", id: projectId as `prj_${string}` },
      {
        types: ["task.*"],
        onEvent: (e: PactEvent) => {
          const before = qc.getQueryData<Task[]>(key);
          if (!before) return; // not loaded yet; the fetch will include it
          const after = applyTaskEvent(before, e);
          if (after !== before) {
            qc.setQueryData(key, after);
            if (e.actor.id !== meId) flash((e.payload as { taskId: string }).taskId);
          }
        },
        onResync: () => void qc.invalidateQueries({ queryKey: key }),
      },
    );
    return unsubscribe;
  }, [projectId, meId, qc]);
}

/* ---------- connection state (offline banner) ---------- */

export type Connectivity = "online" | "offline" | "reconnecting";

export function useConnectivity(): Connectivity {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [rt, setRt] = useState<ConnectionState>("connecting");
  const [wasOpen, setWasOpen] = useState(false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const unsub = client.realtime.onStateChange((s) => {
      setRt(s);
      if (s === "open") setWasOpen(true);
    });
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      unsub();
    };
  }, []);
  if (!online) return "offline";
  if (wasOpen && rt !== "open") return "reconnecting";
  return "online";
}
