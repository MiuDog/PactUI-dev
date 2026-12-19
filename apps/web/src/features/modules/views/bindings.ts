import type { ActionDecl, AppSpec, CollectionDecl, Module, ModalDecl, PactRecord, StageSpec, ViewSpec } from "@pactui/protocol";

/**
 * Pure helpers of the module UI layer (D-0031, spec/11): how a declarative view's bindings resolve
 * against a module and its records. Rendering lives in ModuleViews.tsx; the iframe bridge in hostBridge.ts.
 */

/** Item shown by a view: a record of a collection, or a row a `reads` source returned. */
export type ViewItem = { id: string; state: string | null; data: Record<string, unknown>; raw: unknown };

export const isView = (s: StageSpec | undefined | null): s is ViewSpec => !!s && "kind" in s && s.kind !== "app";
export const isApp = (s: StageSpec | ModalDecl["body"] | undefined | null): s is AppSpec => !!s && "kind" in s && s.kind === "app";

/** `collection:<name>` of the module itself → its declaration; anything else is a `reads` source. */
export function ownCollection(m: Module, source: string): CollectionDecl | null {
  if (!source.startsWith("collection:")) return null;
  const rest = source.slice("collection:".length);
  if (rest.includes(":")) return null;
  return m.manifest.collections.find((c) => c.name === rest) ?? null;
}

export const collectionId = (m: Module, c: CollectionDecl) => `${m.id}:${c.name}`;

export function recordItem(r: PactRecord): ViewItem {
  return { id: r.id, state: r.state, data: r.data, raw: r };
}

/** A row from `GET …/modules/{M}/data/{source}`: entities have `id`, records carry `data`. */
export function sourceItem(row: Record<string, unknown>, i: number): ViewItem {
  const data = row.data && typeof row.data === "object" && !Array.isArray(row.data) ? (row.data as Record<string, unknown>) : row;
  const id = typeof row.id === "string" ? row.id : typeof row.userId === "string" ? row.userId : String(i);
  const state = typeof row.state === "string" ? row.state : typeof row.status === "string" ? row.status : null;
  return { id, state, data, raw: row };
}

/** Reads `title`, `assignee.kind`, `state`, `id`… from an item. */
export function fieldValue(item: ViewItem, path: string | undefined): unknown {
  if (!path) return undefined;
  if (path === "id") return item.id;
  if (path === "state") return item.state;
  const raw = item.raw as Record<string, unknown> | null;
  if ((path === "createdAt" || path === "updatedAt") && raw && path in raw) return raw[path];
  let cur: unknown = item.data;
  for (const part of path.split(".")) {
    if (!cur || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function fieldText(item: ViewItem, path: string | undefined): string {
  const v = fieldValue(item, path);
  if (v === undefined || v === null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

export function action(m: Module, name: string): ActionDecl | null {
  return m.manifest.actions.find((a) => a.name === name && a.exposeTo.includes("ui")) ?? null;
}

export const actionId = (m: Module, name: string) => `${m.id}.${name}`;

export type FormInput = { name: string; label: string; multiline: boolean; required: boolean; type: "string" | "number" | "boolean" };

/**
 * Inputs of a form: `fields` when given, else the action's string, number and boolean properties.
 * Properties filled by the modal's params (for example `recordId`) are not shown.
 */
export function formInputs(a: ActionDecl, fields: { name: string; label?: string | undefined; multiline?: boolean | undefined }[] | undefined, params: Record<string, unknown>): FormInput[] {
  const schema = a.inputSchema as { required?: string[]; properties?: Record<string, { type?: unknown; maxLength?: number; title?: string }> };
  const props = schema.properties ?? {};
  const required = new Set(schema.required ?? []);
  const typeOf = (n: string): FormInput["type"] => (props[n]?.type === "number" || props[n]?.type === "integer" ? "number" : props[n]?.type === "boolean" ? "boolean" : "string");
  const names = fields ? fields.map((f) => f.name) : Object.keys(props).filter((n) => ["string", "number", "integer", "boolean"].includes(String(props[n]?.type)));
  return names
    .filter((n) => !(n in params))
    .map((n) => {
      const f = fields?.find((x) => x.name === n);
      return {
        name: n,
        label: f?.label ?? props[n]?.title ?? n,
        multiline: f?.multiline ?? (props[n]?.maxLength ?? 0) > 200,
        required: required.has(n),
        type: typeOf(n),
      };
    });
}

/** Turns form strings into the action's input; the modal's params fill the rest. */
export function formValues(inputs: FormInput[], values: Record<string, string | boolean>, params: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const i of inputs) {
    const v = values[i.name];
    if (i.type === "boolean") out[i.name] = v === true;
    else if (v === undefined || v === "") continue;
    else if (i.type === "number") out[i.name] = Number(v);
    else out[i.name] = v;
  }
  return { ...params, ...out };
}

/** Board columns: `columns` when given (in that order), else the collection's states. */
export function boardColumns(c: CollectionDecl | null, columns: string[] | undefined): string[] {
  const states = c?.states ?? [];
  return columns?.length ? columns.filter((s) => states.includes(s)) : states;
}

export function modal(m: Module, id: string | undefined): ModalDecl | null {
  return id ? (m.manifest.modals.find((x) => x.id === id) ?? null) : null;
}
