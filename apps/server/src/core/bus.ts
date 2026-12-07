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

function safe(fn: EventListener, e: PactEvent) {
  try {
    fn(e);
  } catch {
    // A failing subscriber must not break the writer or other subscribers.
  }
}
