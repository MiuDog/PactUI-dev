import { createContext, useContext } from "react";

export type ShellLayout = "wide" | "laptop" | "tablet" | "mobile";

/** Breakpoints (container width, px): > 1180 wide · 901–1180 laptop · 641–900 tablet · ≤ 640 mobile. */
export const SHELL_BREAKPOINTS = { laptop: 1180, tablet: 900, mobile: 640 } as const;

export function layoutForWidth(w: number): ShellLayout {
  if (w <= SHELL_BREAKPOINTS.mobile) return "mobile";
  if (w <= SHELL_BREAKPOINTS.tablet) return "tablet";
  if (w <= SHELL_BREAKPOINTS.laptop) return "laptop";
  return "wide";
}

export interface ShellApi {
  layout: ShellLayout;
  hasSidebar: boolean;
  hasInspector: boolean;
  /** Sidebar shown as overlay/drawer (tablet & mobile). */
  sidebarOpen: boolean;
  /** Inspector visible: docked on wide, overlay/bottom sheet otherwise. */
  inspectorVisible: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  toggleSidebar: () => void;
  showInspector: () => void;
  hideInspector: () => void;
  toggleInspector: () => void;
}

export const ShellContext = createContext<ShellApi | null>(null);

/** Access the surrounding Shell (open the inspector after selecting something, etc.). */
export function useShell(): ShellApi {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used inside <Shell>");
  return ctx;
}

/** Same as useShell, but returns null outside a Shell (components usable standalone). */
export function useOptionalShell(): ShellApi | null {
  return useContext(ShellContext);
}
