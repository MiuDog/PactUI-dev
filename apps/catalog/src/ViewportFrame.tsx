import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export const VIEWPORTS = [
  { value: "auto", label: "自動" },
  { value: "1440", label: "1440" },
  { value: "1024", label: "1024" },
  { value: "768", label: "768" },
  { value: "375", label: "375" },
] as const;
export type Viewport = (typeof VIEWPORTS)[number]["value"];

/**
 * A container-query frame of a fixed CSS width. Components inside respond to the frame's width
 * (the Shell and every pui- component use container queries), not the window's. Wider frames
 * are scaled down to fit, so 1440 can be previewed on a laptop.
 */
export function ViewportFrame({ viewport, height, children, label }: { viewport: Viewport; height?: number; children: ReactNode; label: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(0);
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvail(e!.contentRect.width));
    ro.observe(el);
    setAvail(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  const width = viewport === "auto" ? null : Number(viewport);
  const scale = width && avail && width > avail ? avail / width : 1;
  return (
    <div ref={outer} className="cat-frame-outer" style={height ? { height: height * scale } : undefined}>
      <div
        className="cat-frame"
        role="group"
        aria-label={width ? `${label}（${width}px 寬）` : label}
        data-fixed={width ? "" : undefined}
        style={{
          width: width ? `${width}px` : "100%",
          height: height ? `${height}px` : undefined,
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      >
        {children}
      </div>
      {scale < 1 && <div className="cat-frame-scale" aria-hidden="true">{Math.round(scale * 100)}%</div>}
    </div>
  );
}
