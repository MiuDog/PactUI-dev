/**
 * Theme runtime: follows the system (light/dark) by default; a user choice is persisted.
 * Applied with applyTheme on <html>; re-applied when the system scheme or reduced-motion changes.
 * Selection order per docs/sdk/ui.md: personal > Team > Org > built-in (personal only until M2 theme APIs).
 */
import { applyTheme, BUILTIN_THEMES, getBuiltinTheme, resolveTheme } from "@pactui/tokens";
import { useSyncExternalStore } from "react";

export type ThemePreference = "system" | (typeof BUILTIN_THEMES)[number]["id"];

const KEY = "pactui.theme";
const listeners = new Set<() => void>();

function readPref(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "system" || (v && getBuiltinTheme(v))) return v as ThemePreference;
  } catch {
    /* ignore */
  }
  return "system";
}

let pref: ThemePreference = typeof window === "undefined" ? "system" : readPref();

const mq = (q: string) => (typeof matchMedia === "function" ? matchMedia(q) : null);

export function effectiveThemeId(p: ThemePreference = pref): string {
  if (p !== "system") return p;
  if (mq("(prefers-contrast: more)")?.matches) return "high-contrast";
  return mq("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
}

function apply() {
  const manifest = getBuiltinTheme(effectiveThemeId()) ?? BUILTIN_THEMES[0]!;
  applyTheme(document.documentElement, resolveTheme(manifest));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--pactui-color-bg").trim() || "#ffffff");
}

export function initTheme() {
  // ?theme=<id> overrides once (shareable links, screenshots); not persisted.
  const q = new URLSearchParams(window.location.search).get("theme");
  if (q && getBuiltinTheme(q)) pref = q as ThemePreference;
  apply();
  for (const query of ["(prefers-color-scheme: dark)", "(prefers-contrast: more)", "(prefers-reduced-motion: reduce)"]) {
    mq(query)?.addEventListener("change", () => {
      apply();
      listeners.forEach((l) => l());
    });
  }
}

export function setThemePreference(p: ThemePreference) {
  pref = p;
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* ignore */
  }
  apply();
  listeners.forEach((l) => l());
}

export function useThemePreference(): { preference: ThemePreference; effective: string } {
  const p = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pref,
    () => "system" as ThemePreference,
  );
  return { preference: p, effective: effectiveThemeId(p) };
}
