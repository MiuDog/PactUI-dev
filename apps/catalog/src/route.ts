import { useSyncExternalStore } from "react";

/** Tiny hash router: #/c/<component-id>, #/foundations, #/shell. Deep-linkable, no dependency. */
export type Route = { page: "component"; id: string } | { page: "foundations" } | { page: "shell" };

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#\/?/, "");
  if (h === "foundations") return { page: "foundations" };
  if (h === "shell") return { page: "shell" };
  const m = /^c\/(.+)$/.exec(h);
  if (m) return { page: "component", id: decodeURIComponent(m[1]!) };
  return { page: "foundations" };
}

export function routeHref(r: Route): string {
  return r.page === "component" ? `#/c/${r.id}` : `#/${r.page}`;
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  return parseRoute(hash);
}

export function navigate(r: Route) {
  window.location.hash = routeHref(r);
}
