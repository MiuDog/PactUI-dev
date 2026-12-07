import {
  applyTheme,
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  getBuiltinTheme,
  getTokenValue,
  resolveTheme,
  setTokenValue,
  validateTheme,
  type ResolvedTheme,
  type ThemeManifest,
  type ThemeValidation,
} from "@pactui/tokens";
import { useSyncExternalStore } from "react";

/**
 * Catalog theme state: the theme being edited (a full ThemeManifest), persisted in localStorage
 * and applied to <html> on every change so the whole catalog (it is built with @pactui/ui) re-skins live.
 */
const STORAGE_KEY = "pactui.catalog.theme.v1";

export interface ThemeState {
  /** Built-in the edit started from (reset target). */
  baseId: string;
  manifest: ThemeManifest;
  resolved: ResolvedTheme;
  validation: ThemeValidation;
  /** Token paths that differ from the starting built-in. */
  changed: string[];
}

function builtin(id: string): ThemeManifest {
  return structuredClone(getBuiltinTheme(id) ?? getBuiltinTheme(DEFAULT_THEME_ID)!);
}

function systemThemeId(): string {
  if (typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches) return "dark";
  return DEFAULT_THEME_ID;
}

function diff(a: ThemeManifest, b: ThemeManifest): string[] {
  const out: string[] = [];
  const walk = (x: unknown, y: unknown, path: string) => {
    if (x && typeof x === "object" && !Array.isArray(x)) {
      const keys = new Set([...Object.keys(x as object), ...Object.keys((y as object) ?? {})]);
      for (const k of keys) walk((x as Record<string, unknown>)[k], (y as Record<string, unknown> | undefined)?.[k], path ? `${path}.${k}` : k);
    } else if (y && typeof y === "object" && !Array.isArray(y)) {
      walk(y, x, path);
    } else if (x !== y) out.push(path);
  };
  walk(a.tokens, b.tokens, "");
  return [...new Set(out)];
}

/** Resolve while ignoring token values that fail validation (the editor shows them as errors). */
function compute(baseId: string, manifest: ThemeManifest): ThemeState {
  const validation = validateTheme(manifest);
  let tokens = manifest.tokens;
  for (const e of validation.errors) if (e.path.startsWith("tokens.")) tokens = setTokenValue(tokens, e.path.slice(7), undefined);
  const resolved = resolveTheme({ id: manifest.id || "custom", name: manifest.name, base: manifest.base === "dark" ? "dark" : "light", tokens });
  return { baseId, manifest, resolved, validation, changed: diff(manifest, builtin(baseId)) };
}

function load(): ThemeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { baseId: string; manifest: ThemeManifest };
      if (saved?.manifest?.tokens) return compute(saved.baseId ?? DEFAULT_THEME_ID, saved.manifest);
    }
  } catch {
    /* corrupted storage: fall back */
  }
  const id = systemThemeId();
  return compute(id, builtin(id));
}

let state: ThemeState = typeof window === "undefined" ? compute(DEFAULT_THEME_ID, builtin(DEFAULT_THEME_ID)) : load();
const listeners = new Set<() => void>();

function commit(next: ThemeState, persist = true) {
  state = next;
  if (typeof document !== "undefined") applyTheme(document.documentElement, state.resolved);
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ baseId: state.baseId, manifest: state.manifest }));
    } catch {
      /* private mode */
    }
  }
  for (const l of listeners) l();
}

export const themeStore = {
  get: () => state,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Apply the stored theme on startup. */
  init() {
    commit(state, false);
  },
  selectBuiltin(id: string) {
    commit(compute(id, builtin(id)));
  },
  setToken(path: string, value: unknown) {
    const m = state.manifest;
    const isBuiltinId = BUILTIN_THEMES.some((t) => t.id === m.id);
    const manifest: ThemeManifest = {
      ...m,
      // An edited built-in becomes a custom theme so an export never claims to be the built-in.
      id: isBuiltinId ? `${m.id}-custom` : m.id,
      name: isBuiltinId ? `${m.name}（自訂）` : m.name,
      tokens: setTokenValue(m.tokens, path, value),
    };
    commit(compute(state.baseId, manifest));
  },
  /** Back to the starting built-in's value (or the derived default). */
  resetToken(path: string) {
    const original = getTokenValue(builtin(state.baseId).tokens, path);
    themeStore.setToken(path, original);
  },
  setMeta(patch: Partial<Pick<ThemeManifest, "id" | "name" | "description" | "author" | "base">>) {
    commit(compute(state.baseId, { ...state.manifest, ...patch }));
  },
  reset() {
    commit(compute(state.baseId, builtin(state.baseId)));
  },
  /** Import a manifest; returns its validation (errors keep the current theme). */
  import(json: string): ThemeValidation | { parseError: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (e) {
      return { parseError: (e as Error).message };
    }
    const v = validateTheme(parsed);
    if (!v.valid) return v;
    const m = parsed as ThemeManifest;
    commit(compute(m.base === "dark" ? "dark" : DEFAULT_THEME_ID, m));
    return v;
  },
  exportJson(): string {
    return JSON.stringify(state.manifest, null, 2) + "\n";
  },
};

export function useTheme(): ThemeState {
  return useSyncExternalStore(themeStore.subscribe, themeStore.get, themeStore.get);
}
