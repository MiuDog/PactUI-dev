import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { ShellContext, layoutForWidth, type ShellApi, type ShellLayout } from "./context";
import "./Shell.css";

export const SIDEBAR_WIDTH = { min: 232, max: 280, default: 248 } as const;
export const INSPECTOR_WIDTH = { min: 280, max: 360, default: 300 } as const;

export interface ShellProps {
  /** <Rail> — owned by the shell; hidden on mobile (≤ 640px). */
  rail: ReactNode;
  /** <Sidebar> — object list of the current package. Omit to let the stage extend. */
  sidebar?: ReactNode;
  /** The stage (required): <StageHeader> + content. */
  stage: ReactNode;
  /** <Inspector> — details of the selected object. Omit to hide. */
  inspector?: ReactNode;
  /** Bottom tab bar on mobile: <Rail orientation="horizontal"> with ≤ 5 items. */
  mobileTabs?: ReactNode;
  /** Optional banner above the whole layout (e.g. <OfflineBanner>). */
  banner?: ReactNode;
  /** Docked inspector initially open on wide layouts. */
  defaultInspectorOpen?: boolean;
  /** Persist sidebar/inspector widths and docked state in localStorage under this key. */
  persistKey?: string;
  /** Accessible name for the application region. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function readNum(key: string | undefined, fallback: number): number {
  if (!key || typeof localStorage === "undefined") return fallback;
  const v = Number(localStorage.getItem(key));
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

/**
 * Four-zone shell: rail | sidebar | stage | inspector (docs/ui/design-guidelines.md §1–2).
 * Responsive by container query on its own width, so it also works inside preview frames.
 */
export function Shell({
  rail,
  sidebar,
  stage,
  inspector,
  mobileTabs,
  banner,
  defaultInspectorOpen = true,
  persistKey,
  label,
  className,
  style,
}: ShellProps) {
  const s = useUiStrings();
  const rootRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const [layout, setLayout] = useState<ShellLayout>("wide");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overlayInspector, setOverlayInspector] = useState(false);
  const [docked, setDocked] = useState(() => {
    if (!persistKey || typeof localStorage === "undefined") return defaultInspectorOpen;
    const v = localStorage.getItem(`${persistKey}:insp-open`);
    return v === null ? defaultInspectorOpen : v === "1";
  });
  const [sbW, setSbW] = useState(() => clamp(readNum(persistKey && `${persistKey}:sb-w`, SIDEBAR_WIDTH.default), SIDEBAR_WIDTH.min, SIDEBAR_WIDTH.max));
  const [inW, setInW] = useState(() => clamp(readNum(persistKey && `${persistKey}:insp-w`, INSPECTOR_WIDTH.default), INSPECTOR_WIDTH.min, INSPECTOR_WIDTH.max));

  const hasSidebar = sidebar !== undefined && sidebar !== null && sidebar !== false;
  const hasInspector = inspector !== undefined && inspector !== null && inspector !== false;

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => setLayout(layoutForWidth(el.getBoundingClientRect().width));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Leaving an overlay layout closes its overlays.
  useEffect(() => {
    if (layout === "wide") setOverlayInspector(false);
    if (layout === "wide" || layout === "laptop") setSidebarOpen(false);
  }, [layout]);

  useEffect(() => {
    if (!persistKey || typeof localStorage === "undefined") return;
    localStorage.setItem(`${persistKey}:sb-w`, String(sbW));
    localStorage.setItem(`${persistKey}:insp-w`, String(inW));
    localStorage.setItem(`${persistKey}:insp-open`, docked ? "1" : "0");
  }, [persistKey, sbW, inW, docked]);

  const inspectorIsOverlay = layout !== "wide";
  const sidebarIsOverlay = layout === "tablet" || layout === "mobile";
  const inspectorVisible = hasInspector && (inspectorIsOverlay ? overlayInspector : docked);
  const anyOverlay = (sidebarIsOverlay && sidebarOpen) || (inspectorIsOverlay && overlayInspector);

  const rememberFocus = () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) lastFocus.current = document.activeElement;
  };

  const api = useMemo<ShellApi>(
    () => ({
      layout,
      hasSidebar,
      hasInspector,
      sidebarOpen: sidebarIsOverlay && sidebarOpen,
      inspectorVisible,
      openSidebar: () => {
        rememberFocus();
        setOverlayInspector(false);
        setSidebarOpen(true);
      },
      closeSidebar: () => setSidebarOpen(false),
      toggleSidebar: () => {
        rememberFocus();
        setOverlayInspector(false);
        setSidebarOpen((v) => !v);
      },
      showInspector: () => {
        if (layout === "wide") setDocked(true);
        else {
          rememberFocus();
          setSidebarOpen(false);
          setOverlayInspector(true);
        }
      },
      hideInspector: () => (layout === "wide" ? setDocked(false) : setOverlayInspector(false)),
      toggleInspector: () => {
        if (layout === "wide") setDocked((v) => !v);
        else {
          rememberFocus();
          setSidebarOpen(false);
          setOverlayInspector((v) => !v);
        }
      },
    }),
    [layout, hasSidebar, hasInspector, sidebarIsOverlay, sidebarOpen, inspectorVisible],
  );

  const closeOverlays = useCallback(() => {
    setSidebarOpen(false);
    setOverlayInspector(false);
    requestAnimationFrame(() => lastFocus.current?.focus?.());
  }, []);

  // Esc closes drawers and overlays (shell-owned behaviour).
  useEffect(() => {
    if (!anyOverlay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeOverlays();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [anyOverlay, closeOverlays]);

  // Move focus into an overlay when it opens.
  useEffect(() => {
    const target = sidebarIsOverlay && sidebarOpen ? sidebarRef.current : inspectorIsOverlay && overlayInspector ? inspectorRef.current : null;
    if (!target) return;
    const id = requestAnimationFrame(() => {
      const f = target.querySelector<HTMLElement>("[data-autofocus], button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
      (f ?? target).focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [sidebarIsOverlay, sidebarOpen, inspectorIsOverlay, overlayInspector]);

  const startResize = (which: "sb" | "insp") => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const start = which === "sb" ? sbW : inW;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (which === "sb") setSbW(clamp(start + dx, SIDEBAR_WIDTH.min, SIDEBAR_WIDTH.max));
      else setInW(clamp(start - dx, INSPECTOR_WIDTH.min, INSPECTOR_WIDTH.max));
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const keyResize = (which: "sb" | "insp") => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 24 : 8;
    let d = 0;
    if (e.key === "ArrowLeft") d = -step;
    else if (e.key === "ArrowRight") d = step;
    else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const lim = which === "sb" ? SIDEBAR_WIDTH : INSPECTOR_WIDTH;
      const v = e.key === "Home" ? lim.min : lim.max;
      if (which === "sb") setSbW(v);
      else setInW(v);
      return;
    } else return;
    e.preventDefault();
    if (which === "sb") setSbW((w) => clamp(w + d, SIDEBAR_WIDTH.min, SIDEBAR_WIDTH.max));
    else setInW((w) => clamp(w - d, INSPECTOR_WIDTH.min, INSPECTOR_WIDTH.max));
  };

  const sidebarModal = sidebarIsOverlay && sidebarOpen;
  const inspectorModal = inspectorIsOverlay && overlayInspector;

  return (
    <ShellContext.Provider value={api}>
      <div
        ref={rootRef}
        className={cx("pui-shell", className)}
        style={{ ...style, "--pui-sb-w": `${sbW}px`, "--pui-insp-w": `${inW}px` } as CSSProperties}
        data-layout={layout}
        data-has-sidebar={hasSidebar ? "" : undefined}
        data-has-inspector={hasInspector ? "" : undefined}
        data-inspector-docked={docked ? "open" : "closed"}
        data-sidebar-open={sidebarOpen ? "" : undefined}
        data-inspector-open={overlayInspector ? "" : undefined}
        data-has-tabs={mobileTabs ? "" : undefined}
        aria-label={label}
      >
        {banner && <div className="pui-shell__banner">{banner}</div>}
        <div className="pui-shell__frame">
          <div className="pui-shell__rail">{rail}</div>
          {hasSidebar && (
            <>
              <aside
                ref={sidebarRef}
                className="pui-shell__sidebar"
                tabIndex={-1}
                role={sidebarModal ? "dialog" : undefined}
                aria-modal={sidebarModal || undefined}
                aria-label={sidebarModal ? s.sidebar : undefined}
                inert={(sidebarIsOverlay && !sidebarOpen) || undefined}
              >
                {sidebar}
              </aside>
              <div
                className="pui-shell__resizer"
                data-edge="sidebar"
                role="separator"
                aria-orientation="vertical"
                aria-label={s.resizeSidebar}
                aria-valuemin={SIDEBAR_WIDTH.min}
                aria-valuemax={SIDEBAR_WIDTH.max}
                aria-valuenow={sbW}
                tabIndex={0}
                onPointerDown={startResize("sb")}
                onKeyDown={keyResize("sb")}
                onDoubleClick={() => setSbW(SIDEBAR_WIDTH.default)}
              />
            </>
          )}
          <main className="pui-shell__stage">{stage}</main>
          {hasInspector && (
            <>
              <div
                className="pui-shell__resizer"
                data-edge="inspector"
                role="separator"
                aria-orientation="vertical"
                aria-label={s.resizeInspector}
                aria-valuemin={INSPECTOR_WIDTH.min}
                aria-valuemax={INSPECTOR_WIDTH.max}
                aria-valuenow={inW}
                tabIndex={0}
                onPointerDown={startResize("insp")}
                onKeyDown={keyResize("insp")}
                onDoubleClick={() => setInW(INSPECTOR_WIDTH.default)}
              />
              <aside
                ref={inspectorRef}
                className="pui-shell__inspector"
                tabIndex={-1}
                role={inspectorModal ? "dialog" : "complementary"}
                aria-modal={inspectorModal || undefined}
                aria-label={s.details}
                aria-hidden={!inspectorVisible || undefined}
                inert={!inspectorVisible || undefined}
              >
                {inspector}
              </aside>
            </>
          )}
          <div className="pui-shell__scrim" aria-hidden="true" onClick={closeOverlays} />
        </div>
        {mobileTabs && <div className="pui-shell__tabs">{mobileTabs}</div>}
      </div>
    </ShellContext.Provider>
  );
}
