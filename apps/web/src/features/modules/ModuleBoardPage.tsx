import type { CollectionDecl, Module, PactRecord, Project, TaskStatus } from "@pactui/protocol";
import { PactApiError } from "@pactui/sdk";
import { Badge, Button, EmptyState, KanbanColumn, ListItem, Menu, Modal, SectionHeader, Select, Sidebar, Skeleton, StageHeader, TaskCard, TextField, useToast } from "@pactui/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Blocks, FolderKanban, MoreHorizontal, Plus } from "lucide-react";
import { useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "react-router";
import { AppFrame } from "../../app/AppFrame";
import { getLastProjectId, setLastProjectId } from "../../app/links";
import { useSession } from "../../app/session";
import { client } from "../../data/client";
import { useProjects } from "../../data/queries";
import { useInvokeAction, useModuleCatalogue, useRecords, useWorkers } from "../../data/workspaceQueries";
import { useWorkspace } from "../../workspace/workspaceStore";
import { isView, isApp } from "./views/bindings";
import { ModuleUiProvider, ViewBody } from "./views/ModuleViews";

/**
 * The stage of an uploaded module's interface (spec/09 §6.8, D-0031). When the interface declares a
 * view (`list`, `board`, `form`) or an app (`kind: "app"`), PactUI draws that (views/ModuleViews.tsx).
 * The older `stage: { view: "board" }` keeps the default board drawn from the manifest:
 * - columns are the `states` of the module's first collection that has states;
 * - a new card calls `create_<collection>` with the action's required string fields;
 * - dropping a card on a column (or "移到…") calls `move` with `{ recordId, to }`;
 * - when the module has `assign`, each card gets a worker picker.
 */
export function boardShape(m: Module | undefined): { collection: CollectionDecl; states: string[]; create: string | null; move: string | null; assign: string | null } | null {
  const c = m?.manifest.collections.find((x) => x.states?.length);
  if (!m || !c) return null;
  const has = (n: string) => (m.manifest.actions.some((a) => a.name === n) ? `${m.id}.${n}` : null);
  return { collection: c, states: c.states!, create: has(`create_${c.name}`), move: has("move"), assign: has("assign") };
}

/** Column colour: first state reads as to-do, last as done, the rest as in progress. */
const tone = (i: number, n: number): TaskStatus => (i === 0 ? "todo" : i === n - 1 ? "done" : "in_progress");

const errorText = (err: unknown) => (err instanceof PactApiError ? err.message : String(err));

function CreateDrawer({ module, actionId, open, onOpenChange, onCreate, busy }: { module: Module; actionId: string; open: boolean; onOpenChange: (o: boolean) => void; onCreate: (input: Record<string, string>) => void; busy: boolean }) {
  const { t } = useTranslation();
  const action = module.manifest.actions.find((a) => `${module.id}.${a.name}` === actionId)!;
  const schema = action.inputSchema as { required?: string[]; properties?: Record<string, { type?: unknown; maxLength?: number }> };
  const fields = (schema.required ?? []).filter((f) => schema.properties?.[f]?.type === "string");
  const [values, setValues] = useState<Record<string, string>>({});
  const ready = fields.every((f) => values[f]?.trim());
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("modboard.newCard")}
      footer={
        <Button disabled={!ready} loading={busy} onClick={() => onCreate(values)}>
          {t("modboard.create")}
        </Button>
      }
    >
      <div className="web-stack">
        {fields.map((f) => (
          <TextField
            key={f}
            label={t(`modboard.field_${f}`, { defaultValue: f })}
            multiline={(schema.properties?.[f]?.maxLength ?? 0) > 200}
            value={values[f] ?? ""}
            onChange={(e: { currentTarget: { value: string } }) => {
              const value = e.currentTarget.value;
              setValues((v) => ({ ...v, [f]: value }));
            }}
            required
          />
        ))}
      </div>
    </Modal>
  );
}

export function ModuleBoardPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const qc = useQueryClient();
  const { moduleId = "" } = useParams();
  const { workspace } = useSession();
  const ws = useWorkspace();
  const W = workspace?.id;
  const catalogue = useModuleCatalogue();
  const module = catalogue.data?.find((m) => m.id === moduleId);
  const shape = boardShape(module);
  const [params, setParams] = useSearchParams();
  const projects = useProjects(W);
  const active = (projects.data ?? []).filter((p) => p.status === "active");
  const wanted = params.get("project") ?? getLastProjectId();
  const project: Project | undefined = active.find((p) => p.id === wanted) ?? active.find((p) => p.modules.some((m) => m.id === moduleId)) ?? active[0];
  const attached = !!project?.modules.some((m) => m.id === moduleId);
  const collectionId = shape ? `${moduleId}:${shape.collection.name}` : undefined;
  const records = useRecords(W, attached ? collectionId : undefined, project?.id);
  const workers = useWorkers(shape?.assign ? W : undefined);
  const invoke = useInvokeAction(project?.id);
  const [creating, setCreating] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const iface = module?.manifest.interfaces[0];
  const label = iface?.label ?? module?.manifest.name ?? moduleId;
  const declared = iface && (isView(iface.stage) || isApp(iface.stage)) ? iface.stage : null;
  const needsProject = iface?.needsProject ?? true;
  const run = (actionId: string | null, input: Record<string, unknown>, after?: () => void) => {
    if (!actionId) return;
    invoke.mutate({ actionId, input }, { onSuccess: after, onError: (e) => toast.show({ tone: "danger", title: t("modboard.failed"), description: errorText(e) }) });
  };

  const attach = async () => {
    if (!project) return;
    setAttaching(true);
    try {
      await client.modules.attach(project.id, { moduleId });
      await qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      toast.show({ tone: "danger", title: t("modboard.failed"), description: errorText(e) });
    } finally {
      setAttaching(false);
    }
  };

  const sidebar = (
    <Sidebar title={label}>
      <SectionHeader label={t("sop.projects")} count={active.length} />
      {active.map((p) => (
        <ListItem
          key={p.id}
          icon={<FolderKanban />}
          label={p.name}
          meta={p.modules.some((m) => m.id === moduleId) ? undefined : t("sop.notAttachedShort")}
          active={project?.id === p.id}
          onClick={() => {
            setLastProjectId(p.id);
            setParams({ project: p.id });
          }}
        />
      ))}
      {iface?.sidebar && isView(iface.sidebar) && module && (!needsProject || attached) && (
        <div className="web-modview__sidebar">
          <ViewBody body={iface.sidebar} />
        </div>
      )}
    </Sidebar>
  );

  let body;
  if (catalogue.isPending || projects.isPending || (!declared && attached && records.isPending)) body = <Skeleton lines={6} label={t("app.loading")} />;
  else if (declared && module && (!needsProject || (project && attached))) body = <ViewBody body={declared} />;
  else if (!module || (!shape && !declared)) body = <EmptyState icon={<Blocks />} title={t("modboard.noBoard", { name: label })} description={t("modboard.noBoardBody")} />;
  else if (!project) body = <EmptyState icon={<FolderKanban />} title={t("sop.noProject")} />;
  else if (!attached)
    body = (
      <EmptyState
        icon={<Blocks />}
        title={t("modboard.notAttached", { name: label, project: project.name })}
        description={t("modboard.notAttachedBody", { name: label })}
        action={
          <Button loading={attaching} onClick={() => void attach()}>
            {t("modboard.attach", { name: label })}
          </Button>
        }
      />
    );
  else if (shape) {
    const all = (records.data ?? []).filter((r) => !r.archived);
    const byRank = (a: PactRecord, b: PactRecord) => String(a.data.rank ?? "").localeCompare(String(b.data.rank ?? "")) || a.createdAt.localeCompare(b.createdAt);
    const workerName = (id: unknown) => workers.data?.find((w) => w.id === id)?.name;
    const drop = (state: string) => (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain") || dragging;
      setOver(null);
      setDragging(null);
      const rec = all.find((r) => r.id === id);
      if (rec && rec.state !== state) run(shape.move, { recordId: rec.id, to: state });
    };
    body = (
      <div className="web-board" role="list" aria-label={label}>
        {shape.states.map((state, i) => {
          const cards = all.filter((r) => r.state === state).sort(byRank);
          return (
            <div
              key={state}
              role="listitem"
              className="web-board__col"
              onDragOver={(e) => {
                e.preventDefault();
                setOver(state);
              }}
              onDragLeave={() => setOver((o) => (o === state ? null : o))}
              onDrop={drop(state)}
            >
              <KanbanColumn title={state} status={tone(i, shape.states.length)} count={cards.length} dropActive={!!dragging && over === state} emptyLabel={t("modboard.empty")}>
                {cards.map((r, n) => (
                  <div
                    key={r.id}
                    draggable={!!shape.move}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", r.id);
                      setDragging(r.id);
                    }}
                    onDragEnd={() => setDragging(null)}
                  >
                    <TaskCard
                      number={n + 1}
                      title={String(r.data.title ?? r.id)}
                      dragging={dragging === r.id}
                      assignee={r.data.workerId ? { kind: "worker", name: workerName(r.data.workerId) ?? String(r.data.workerId) } : null}
                      error={typeof r.data.error === "string" && r.data.error ? r.data.error : undefined}
                      badges={
                        <span className="web-row">
                          {typeof r.data.dispatchId === "string" && state !== shape.states[0] && <Badge tone="info">{t("modboard.dispatched")}</Badge>}
                          <Menu
                            label={t("modboard.cardMenu")}
                            trigger={<Button size="sm" variant="ghost" icon={<MoreHorizontal />} aria-label={t("modboard.cardMenu")} />}
                            items={[
                              ...shape.states
                                .filter((s) => s !== state)
                                .map((s) => ({ id: `to:${s}`, label: t("modboard.moveTo", { state: s }), onSelect: () => run(shape.move, { recordId: r.id, to: s }) })),
                            ]}
                          />
                        </span>
                      }
                    />
                    {shape.assign && (
                      <Select
                        label={t("modboard.assignee")}
                        hideLabel
                        size="sm"
                        value={typeof r.data.workerId === "string" ? r.data.workerId : ""}
                        onValueChange={(v) => run(shape.assign, { recordId: r.id, workerId: v || null })}
                        options={[{ value: "", label: t("modboard.defaultExecutor") }, ...(workers.data ?? []).filter((w) => w.status !== "retired").map((w) => ({ value: w.id, label: w.name }))]}
                      />
                    )}
                  </div>
                ))}
              </KanbanColumn>
            </div>
          );
        })}
      </div>
    );
  }

  const stage = (
    <>
      <StageHeader
        breadcrumb={project ? `${ws.workspace.name} · ${project.name}` : ws.workspace.name}
        title={label}
        inspectorToggle={false}
        actions={
          !declared && shape?.create && attached ? (
            <Button size="sm" variant="primary" icon={<Plus />} onClick={() => setCreating(true)}>
              {t("modboard.newCard")}
            </Button>
          ) : undefined
        }
      />
      <div className="web-board-body">{body}</div>
      {module && shape?.create && creating && (
        <CreateDrawer
          module={module}
          actionId={shape.create}
          open={creating}
          onOpenChange={setCreating}
          busy={invoke.isPending}
          onCreate={(input) => run(shape.create, input, () => setCreating(false))}
        />
      )}
    </>
  );

  const frame = <AppFrame sidebar={sidebar} stage={stage} defaultInspectorOpen={false} />;
  return module && W ? (
    <ModuleUiProvider module={module} workspaceId={W} project={attached ? project : undefined} interfaceId={iface?.id ?? moduleId}>
      {frame}
    </ModuleUiProvider>
  ) : (
    frame
  );
}
