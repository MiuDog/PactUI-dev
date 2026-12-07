import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Toast.css";

export type ToastTone = "neutral" | "ok" | "warn" | "danger" | "info";

export interface ToastProps {
  title: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** One inline action, e.g. "復原". */
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
  className?: string;
}

const ICONS: Record<ToastTone, ReactNode> = {
  neutral: null,
  ok: <CheckCircle2 />,
  warn: <AlertTriangle />,
  danger: <XCircle />,
  info: <Info />,
};

/** The visual toast. Usually shown through `useToast().show()`; exported for previews and custom stacks. */
export function Toast({ title, description, tone = "neutral", action, onDismiss, className }: ToastProps) {
  const s = useUiStrings();
  return (
    <div className={cx("pui-toast", className)} data-tone={tone}>
      {ICONS[tone] && (
        <span className="pui-toast__icon" aria-hidden="true">
          {ICONS[tone]}
        </span>
      )}
      <div className="pui-toast__body">
        <div className="pui-toast__title">{title}</div>
        {description && <div className="pui-toast__desc">{description}</div>}
      </div>
      {action && (
        <button type="button" className="pui-toast__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button type="button" className="pui-toast__close" aria-label={s.dismiss} onClick={onDismiss}>
          <X aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export interface ToastOptions extends Omit<ToastProps, "onDismiss" | "className"> {
  /** ms before auto-dismiss; 0 keeps it until dismissed. Default 5000 (danger: 8000). */
  duration?: number;
}

interface ToastApi {
  show: (opts: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastCtx = createContext<ToastApi | null>(null);

/** Hosts the toast stack (aria-live region). Mount once near the app root. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<(ToastOptions & { id: number })[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (opts: ToastOptions) => {
      const id = ++seq.current;
      setItems((xs) => [...xs.slice(-3), { ...opts, id }]);
      const ms = opts.duration ?? (opts.tone === "danger" ? 8000 : 5000);
      if (ms > 0) setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss],
  );
  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="pui-toast-stack" role="status" aria-live="polite">
        {items.map(({ id, duration: _d, ...t }) => (
          <Toast key={id} {...t} onDismiss={() => dismiss(id)} />
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** One-shot feedback for an operation (saved, failed, undo). Requires <ToastProvider>. */
export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
