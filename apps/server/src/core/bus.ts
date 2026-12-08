import type { PactEvent } from "@pactui/protocol";

export type EventListener = (event: PactEvent) => void;

/** In-process pub/sub of committed events, keyed by scope id. */
export class EventBus {
  private readonly byScope = new Map<string, Set<EventListener>>();
  private readonly global = new Set<EventListener>();

  subscribe(scopeId: string, fn: EventListener): () => void {
    let set = this.byScope.get(scopeId);
    if (!set) this.byScope.set(scopeId, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (set.size === 0) this.byScope.delete(scopeId);
    };
  }

  /** Listener for every event in every scope (permission revocation, metrics). */
  subscribeAll(fn: EventListener): () => void {
    this.global.add(fn);
    return () => this.global.delete(fn);
  }

  publish(event: PactEvent): void {
    for (const fn of [...(this.byScope.get(event.scope.id) ?? [])]) safe(fn, event);
    for (const fn of [...this.global]) safe(fn, event);
  }
}

/** Streaming agent output (WS `chunk` op). Never stored; the merged text arrives later as message.posted. */
export interface RunChunk {
  projectId: string;
  runId: string;
  sessionId: string;
  kind: "message" | "thought";
  text: string;
}

export class ChunkBus {
  private readonly byProject = new Map<string, Set<(c: RunChunk) => void>>();

  subscribe(projectId: string, fn: (c: RunChunk) => void): () => void {
    let set = this.byProject.get(projectId);
    if (!set) this.byProject.set(projectId, (set = new Set()));
    set.add(fn);
    return () => {
      set.delete(fn);
      if (set.size === 0) this.byProject.delete(projectId);
    };
  }

  publish(chunk: RunChunk): void {
    for (const fn of [...(this.byProject.get(chunk.projectId) ?? [])]) {
      try {
        fn(chunk);
      } catch {
        // ignore subscriber failures
      }
    }
  }
}

function safe(fn: EventListener, e: PactEvent) {
  try {
    fn(e);
  } catch {
    // A failing subscriber must not break the writer or other subscribers.
  }
}
