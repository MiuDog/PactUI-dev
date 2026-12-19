import type { AppSpec, Module, ModalDecl, Project, ViewButton, ViewSpec } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { Badge, Button, Checkbox, EmptyState, ErrorState, KanbanColumn, ListItem, Menu, Modal, Skeleton, TaskCard, TextField, useToast } from "@pactui/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Blocks, MoreHorizontal } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../data/client";
import { action, actionId, boardColumns, collectionId, fieldText, formInputs, formValues, isApp, modal as findModal, ownCollection, recordItem, sourceItem, type ViewItem } from "./bindings";
import { READY_TIMEOUT_MS, appDocument, parseBridgeMessage, readTheme, toBridgeError, type BridgeMethod } from "./hostBridge";

/**
 * The module UI layer (D-0031, spec/11): PactUI draws a module's declarative views (list, board, form,
 * detail), its modals, and hosts its iframe apps. Views only read what the module may read and only call
 * the module's own actions (`exposeTo` contains `ui`); modals only open the module's own (U5).
 */

type Params = Record<string, unknown>;

interface ModuleUi {
  module: Module;
  workspaceId: string;
  project: Project | undefined;
  interfaceId: string;
  openModal: (id: string, params?: Params) => void;
  closeModal: () => void;
  run: (name: string, input: Params) => Promise<unknown>;
  setBadge: (n: number | null) => void;
}

const Ctx = createContext<ModuleUi | null>(null);
const useUi = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("module views need <ModuleUiProvider>");
  return c;
};

/** What a view or app is showing: the stage, or a modal with its params. */
interface Where {
  modalId?: string;
  params: Params;
}

const errorText = (err: unknown) => (err instanceof PactApiError ? err.message : err instanceof Error ? err.message : String(err));

export function ModuleUiProvider({
  module,
  workspaceId,
  project,
  interfaceId,
  onBadge,
  children,
}: {
  module: Module;
  workspaceId: string;
  project: Project | undefined;
  interfaceId: string;
  onBadge?: (n: number | null) => void;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState<{ modal: ModalDecl; params: Params } | null>(null);
  const run = useCallback(
    async (name: string, input: Params) => {
      if (!action(module, name)) throw Object.assign(new Error(`${name} is not an action of ${module.id} available to the interface`), { code: "forbidden" });
      const scope = project ? { kind: "project" as const, id: project.id } : { kind: "workspace" as const, id: workspaceId };
      try {
        return (await client.actions.invoke(actionId(module, name), { scope: scope as never, input })).result;
      } finally {
        void qc.invalidateQueries({ queryKey: ["records"] });
      }
    },
    [module, project, workspaceId, qc],
  );
  const ui = useMemo<ModuleUi>(
    () => ({
      module,
      workspaceId,
      project,
      interfaceId,
      run,
      openModal: (id, params = {}) => {
        const m = findModal(module, id);
        if (m) setOpen({ modal: m, params });
      },
      closeModal: () => setOpen(null),
      setBadge: (n) => onBadge?.(n),
    }),
    [module, workspaceId, project, interfaceId, run, onBadge],
  );
  return (
    <Ctx.Provider value={ui}>
      {children}
      {open && (
        <Modal open onOpenChange={(o) => !o && setOpen(null)} title={open.modal.title} size={open.modal.size}>
          <div className="web-modview web-modview--modal" data-size={open.modal.size}>
            <ViewBody body={open.modal.body} where={{ modalId: open.modal.id, params: open.params }} />
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

/** Stage, sidebar or modal body. */
export function ViewBody({ body, where = { params: {} } }: { body: ViewSpec | AppSpec; where?: Where }) {
  if (isApp(body)) return <AppView spec={body} where={where} />;
  switch (body.kind) {
    case "list":
      return <ListView view={body} where={where} />;
    case "board":
      return <BoardView view={body} where={where} />;
    case "form":
      return <FormView view={body} where={where} />;
    case "detail":
      return <DetailView view={body} where={where} />;
  }
}

/* ---------- data ---------- */

function useItems(source: string) {
  const ui = useUi();
  const c = ownCollection(ui.module, source);
  const scopeId = c ? (c.scope === "workspace" ? ui.workspaceId : ui.project?.id) : undefined;
  const pid = ui.project?.id ?? "-";
  return useQuery({
    queryKey: c ? ["records", pid, collectionId(ui.module, c), scopeId ?? "-"] : ["records", pid, "data", ui.module.id, source],
    queryFn: async (): Promise<ViewItem[]> => {
      if (c) return (await client.records.list(collectionId(ui.module, c), { workspaceId: ui.workspaceId, scopeId: scopeId!, limit: 500 })).items.filter((r) => !r.archived).map(recordItem);
      const res = await client.modules.data(ui.workspaceId, ui.module.id, source, ui.project ? { projectId: ui.project.id } : {});
      return res.items.map((row, i) => sourceItem(row, i));
    },
    enabled: c ? !!scopeId : true,
  });
}

function Loading({ children, q }: { children: (items: ViewItem[]) => ReactNode; q: ReturnType<typeof useItems> }) {
  const { t } = useTranslation();
  if (q.isPending) return <Skeleton lines={5} label={t("app.loading")} />;
  if (q.isError) return <ErrorState title={t("modview.loadFailed")} description={errorText(q.error)} onRetry={() => void q.refetch()} retryLabel={t("modview.retry")} />;
  return <>{children(q.data)}</>;
}

/* ---------- buttons ---------- */

function useButton() {
  const ui = useUi();
  const toast = useToast();
  const { t } = useTranslation();
  const [busy, setBusy] = useState<string | null>(null);
  const press = (b: ViewButton, extra: Params, key: string) => {
    if (b.openModal) return ui.openModal(b.openModal, extra);
    if (!b.action) return;
    setBusy(key);
    ui.run(b.action, extra)
      .then(() => toast.show({ tone: "ok", title: t("modview.done", { label: b.label }) }))
      .catch((e) => toast.show({ tone: "danger", title: t("modboard.failed"), description: errorText(e) }))
      .finally(() => setBusy(null));
  };
  return { press, busy };
}

function Toolbar({ buttons, params }: { buttons: ViewButton[] | undefined; params: Params }) {
  const { press, busy } = useButton();
  if (!buttons?.length) return null;
  return (
    <div className="web-modview__toolbar">
      {buttons.map((b, i) => (
        <Button key={i} size="sm" variant={i === 0 ? "primary" : "secondary"} loading={busy === `t${i}`} onClick={() => press(b, params, `t${i}`)}>
          {b.label}
        </Button>
      ))}
    </div>
  );
}

/* ---------- list ---------- */

function ListView({ view, where }: { view: Extract<ViewSpec, { kind: "list" }>; where: Where }) {
  const ui = useUi();
  const { t } = useTranslation();
  const q = useItems(view.source);
  return (
    <div className="web-modview web-modview--list">
      <Toolbar buttons={view.toolbar} params={where.params} />
      <Loading q={q}>
        {(items) => {
          const shown = view.states?.length ? items.filter((i) => i.state && view.states!.includes(i.state)) : items;
          if (!shown.length) return <EmptyState size="sm" icon={<Blocks />} title={view.empty ?? t("modview.empty")} />;
          return (
            <div role="list" className="web-modview__items">
              {shown.map((item) => (
                <div role="listitem" key={item.id}>
                  <ListItem
                    label={fieldText(item, view.title) || item.id}
                    description={view.subtitle ? fieldText(item, view.subtitle) : undefined}
                    meta={view.meta ? fieldText(item, view.meta) : undefined}
                    onClick={view.onSelect ? () => ui.openModal(view.onSelect!.openModal, { ...where.params, recordId: item.id }) : undefined}
                  />
                </div>
              ))}
            </div>
          );
        }}
      </Loading>
    </div>
  );
}

/* ---------- board ---------- */

const tone = (i: number, n: number) => (i === 0 ? "todo" : i === n - 1 ? "done" : "in_progress") as "todo" | "done" | "in_progress";

function BoardView({ view, where }: { view: Extract<ViewSpec, { kind: "board" }>; where: Where }) {
  const ui = useUi();
  const { t } = useTranslation();
  const toast = useToast();
  const q = useItems(view.source);
  const c = ownCollection(ui.module, view.source);
  const columns = boardColumns(c, view.columns);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const move = (id: string, to: string) => {
    if (!view.onMove) return;
    ui.run(view.onMove.action, { recordId: id, to }).catch((e) => toast.show({ tone: "danger", title: t("modboard.failed"), description: errorText(e) }));
  };
  return (
    <div className="web-modview web-modview--board">
      <Toolbar buttons={view.toolbar} params={where.params} />
      <Loading q={q}>
        {(items) => (
          <div className="web-board" role="list">
            {columns.map((state, i) => {
              const cards = items.filter((r) => r.state === state).sort((a, b) => fieldText(a, "rank").localeCompare(fieldText(b, "rank")));
              return (
                <div
                  key={state}
                  role="listitem"
                  className="web-board__col"
                  onDragOver={(e) => {
                    if (!view.onMove) return;
                    e.preventDefault();
                    setOver(state);
                  }}
                  onDragLeave={() => setOver((o) => (o === state ? null : o))}
                  onDrop={(e: DragEvent) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain") || dragging;
                    setOver(null);
                    setDragging(null);
                    const rec = items.find((r) => r.id === id);
                    if (rec && rec.state !== state) move(rec.id, state);
                  }}
                >
                  <KanbanColumn title={state} status={tone(i, columns.length)} count={cards.length} dropActive={!!dragging && over === state} emptyLabel={t("modboard.empty")}>
                    {cards.map((r, n) => (
                      <div
                        key={r.id}
                        draggable={!!view.onMove}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", r.id);
                          setDragging(r.id);
                        }}
                        onDragEnd={() => setDragging(null)}
                        onClick={view.onSelect ? () => ui.openModal(view.onSelect!.openModal, { ...where.params, recordId: r.id }) : undefined}
                        className={view.onSelect ? "web-modview__card--open" : undefined}
                      >
                        <TaskCard
                          number={n + 1}
                          title={fieldText(r, view.title) || r.id}
                          dragging={dragging === r.id}
                          badges={
                            <span className="web-row" onClick={(e) => e.stopPropagation()}>
                              {view.subtitle && fieldText(r, view.subtitle) && <Badge tone="dim">{fieldText(r, view.subtitle)}</Badge>}
                              {view.onMove && (
                                <Menu
                                  label={t("modboard.cardMenu")}
                                  trigger={<Button size="sm" variant="ghost" icon={<MoreHorizontal />} aria-label={t("modboard.cardMenu")} />}
                                  items={columns.filter((s) => s !== state).map((s) => ({ id: `to:${s}`, label: t("modboard.moveTo", { state: s }), onSelect: () => move(r.id, s) }))}
                                />
                              )}
                            </span>
                          }
                        />
                      </div>
                    ))}
                  </KanbanColumn>
                </div>
              );
            })}
          </div>
        )}
      </Loading>
    </div>
  );
}

/* ---------- form ---------- */

function FormView({ view, where }: { view: Extract<ViewSpec, { kind: "form" }>; where: Where }) {
  const ui = useUi();
  const { t } = useTranslation();
  const toast = useToast();
  const a = action(ui.module, view.action);
  const inputs = useMemo(() => (a ? formInputs(a, view.fields, where.params) : []), [a, view.fields, where.params]);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  if (!a) return <ErrorState title={t("modview.noAction", { name: view.action })} />;
  const ready = inputs.every((i) => !i.required || i.type === "boolean" || String(values[i.name] ?? "").trim());
  const submit = () => {
    setBusy(true);
    ui.run(view.action, formValues(inputs, values, where.params))
      .then(() => {
        toast.show({ tone: "ok", title: t("modview.done", { label: view.submitLabel ?? t("modview.submit") }) });
        setValues({});
        if (where.modalId) ui.closeModal();
      })
      .catch((e) => toast.show({ tone: "danger", title: t("modboard.failed"), description: errorText(e) }))
      .finally(() => setBusy(false));
  };
  return (
    <form
      className="web-modview web-modview--form web-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) submit();
      }}
    >
      {inputs.map((i) =>
        i.type === "boolean" ? (
          <Checkbox key={i.name} label={i.label} checked={values[i.name] === true} onCheckedChange={(v) => setValues((s) => ({ ...s, [i.name]: v }))} />
        ) : (
          <TextField
            key={i.name}
            label={i.label}
            multiline={i.multiline}
            inputMode={i.type === "number" ? "decimal" : undefined}
            value={String(values[i.name] ?? "")}
            required={i.required}
            onChange={(e: { currentTarget: { value: string } }) => {
              const v = e.currentTarget.value;
              setValues((s) => ({ ...s, [i.name]: v }));
            }}
          />
        ),
      )}
      <div className="web-modview__submit">
        <Button type="submit" variant="primary" disabled={!ready} loading={busy}>
          {view.submitLabel ?? t("modview.submit")}
        </Button>
      </div>
    </form>
  );
}

/* ---------- detail ---------- */

function DetailView({ view, where }: { view: Extract<ViewSpec, { kind: "detail" }>; where: Where }) {
  const { t } = useTranslation();
  const q = useItems(view.source);
  const { press, busy } = useButton();
  const recordId = typeof where.params.recordId === "string" ? where.params.recordId : null;
  return (
    <div className="web-modview web-modview--detail">
      <Loading q={q}>
        {(items) => {
          const item = items.find((i) => i.id === recordId);
          if (!item) return <EmptyState size="sm" icon={<Blocks />} title={t("modview.noRecord")} />;
          return (
            <>
              <dl className="web-modview__fields">
                {view.fields.map((f) => (
                  <div key={f.field} className="web-modview__field">
                    <dt>{f.label ?? f.field}</dt>
                    <dd>{fieldText(item, f.field) || "—"}</dd>
                  </div>
                ))}
              </dl>
              {!!view.actions?.length && (
                <div className="web-modview__toolbar">
                  {view.actions.map((b, i) => (
                    <Button key={i} size="sm" variant={i === 0 ? "primary" : "secondary"} loading={busy === `d${i}`} onClick={() => press(b, { ...where.params, recordId: item.id }, `d${i}`)}>
                      {b.label}
                    </Button>
                  ))}
                </div>
              )}
            </>
          );
        }}
      </Loading>
    </div>
  );
}

/* ---------- iframe app + Host Bridge ---------- */

function AppView({ spec, where }: { spec: AppSpec; where: Where }) {
  const ui = useUi();
  const { t } = useTranslation();
  const toast = useToast();
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "timeout">("loading");
  const html = useQuery({
    queryKey: ["module-file", ui.module.id, ui.module.version, spec.entry],
    queryFn: async () => {
      const f = await client.modules.file(ui.module.id, ui.module.version, spec.entry);
      return f.encoding === "utf8" ? f.content : atob(f.content);
    },
    staleTime: Infinity,
  });
  const latest = useRef({ ui, where });
  latest.current = { ui, where };

  useEffect(() => {
    if (!html.data) return;
    setState("loading");
    const timer = window.setTimeout(() => setState((s) => (s === "loading" ? "timeout" : s)), READY_TIMEOUT_MS);
    const post = (msg: unknown) => frame.current?.contentWindow?.postMessage(msg, "*");
    const context = () => {
      const { ui: u, where: w } = latest.current;
      return { workspaceId: u.workspaceId, projectId: u.project?.id ?? null, moduleId: u.module.id, moduleVersion: u.module.version, interfaceId: u.interfaceId, modalId: w.modalId ?? null, params: w.params };
    };
    const handle = async (method: BridgeMethod, args: unknown[]): Promise<unknown> => {
      const { ui: u } = latest.current;
      const [a, b] = args as [unknown, unknown];
      switch (method) {
        case "data.read": {
          if (typeof a !== "string") throw Object.assign(new Error("source must be a string"), { code: "validation_failed" });
          const q = (b ?? {}) as { limit?: number; cursor?: string; sinceSeq?: number };
          return client.modules.data(u.workspaceId, u.module.id, a, { ...(u.project ? { projectId: u.project.id } : {}), ...q });
        }
        case "records.list": {
          if (typeof a !== "string") throw Object.assign(new Error("collection must be a string"), { code: "validation_failed" });
          const c = ownCollection(u.module, a.startsWith("collection:") ? a : `collection:${a}`);
          const q = (b ?? {}) as { state?: string; includeArchived?: boolean; limit?: number; cursor?: string };
          if (!c) return client.modules.data(u.workspaceId, u.module.id, a.startsWith("collection:") ? a : `collection:${a}`, { ...(u.project ? { projectId: u.project.id } : {}) });
          const scopeId = c.scope === "workspace" ? u.workspaceId : u.project?.id;
          if (!scopeId) throw Object.assign(new Error("this collection lives in projects; open the interface in a project"), { code: "validation_failed" });
          return client.records.list(collectionId(u.module, c), { workspaceId: u.workspaceId, scopeId, ...q });
        }
        case "actions.invoke":
          if (typeof a !== "string") throw Object.assign(new Error("action name must be a string"), { code: "validation_failed" });
          return u.run(a, (b ?? {}) as Params);
        case "ui.openModal":
          if (typeof a !== "string" || !findModal(u.module, a)) throw Object.assign(new Error(`unknown modal ${String(a)}`), { code: "not_found" });
          u.openModal(a, (b ?? {}) as Params);
          return null;
        case "ui.close":
          u.closeModal();
          return null;
        case "ui.toast": {
          const o = (a ?? {}) as { title?: unknown; description?: unknown; tone?: unknown };
          const tone = o.tone === "danger" || o.tone === "ok" || o.tone === "warn" ? o.tone : "info";
          toast.show({ tone: tone as never, title: String(o.title ?? "").slice(0, 120), ...(o.description ? { description: String(o.description).slice(0, 300) } : {}) });
          return null;
        }
        case "ui.setBadge":
          u.setBadge(typeof a === "number" && Number.isFinite(a) ? Math.max(0, Math.floor(a)) : null);
          return null;
        case "theme.get":
          return readTheme();
        case "context.get":
          return context();
      }
    };
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const msg = parseBridgeMessage(e.data);
      if (!msg) return;
      if ("event" in msg) {
        window.clearTimeout(timer);
        setState("ready");
        post({ pactui: 1, event: "init", data: { context: context(), theme: readTheme() } });
        return;
      }
      handle(msg.method, msg.args).then(
        (result) => post({ pactui: 1, id: msg.id, result: result ?? null }),
        (err) => post({ pactui: 1, id: msg.id, error: toBridgeError(err) }),
      );
    };
    window.addEventListener("message", onMessage);
    const obs = new MutationObserver(() => post({ pactui: 1, event: "theme", data: readTheme() }));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-pactui-theme"] });
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      obs.disconnect();
    };
  }, [html.data, toast]);

  if (html.isPending) return <Skeleton lines={6} label={t("app.loading")} />;
  if (html.isError) return <ErrorState title={t("modview.appMissing", { entry: spec.entry })} description={errorText(html.error)} onRetry={() => void html.refetch()} retryLabel={t("modview.retry")} />;
  return (
    <div className="web-modview web-modview--app">
      {state === "timeout" && (
        <ErrorState
          title={t("modview.appTimeout", { name: ui.module.manifest.name })}
          description={t("modview.appTimeoutBody", { seconds: READY_TIMEOUT_MS / 1000 })}
          onRetry={() => {
            setState("loading");
            void html.refetch();
            if (frame.current) frame.current.srcdoc = appDocument(html.data);
          }}
          retryLabel={t("modview.retry")}
        />
      )}
      <iframe
        ref={frame}
        className="web-modview__frame"
        title={ui.module.manifest.name}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={appDocument(html.data)}
        hidden={state === "timeout"}
      />
    </div>
  );
}
