import type { ActionDecl, Module, PactRecord } from "@pactui/protocol";
import { describe, expect, it } from "vitest";
import { boardColumns, fieldText, formInputs, formValues, ownCollection, recordItem, sourceItem } from "./bindings";
import { APP_CSP, appDocument, parseBridgeMessage } from "./hostBridge";

const mod = {
  id: "acme.notes",
  version: 1,
  manifest: {
    collections: [
      { name: "note", scope: "project", schema: {}, states: ["draft", "review", "done"] },
      { name: "tag", scope: "workspace", schema: {} },
    ],
    actions: [],
    modals: [],
  },
} as unknown as Module;

describe("view bindings", () => {
  it("resolves own collections and leaves the rest to reads", () => {
    expect(ownCollection(mod, "collection:note")?.name).toBe("note");
    expect(ownCollection(mod, "collection:other.mod:note")).toBeNull();
    expect(ownCollection(mod, "task")).toBeNull();
  });

  it("reads fields from records and from reads rows", () => {
    const r = recordItem({ id: "rec_1", state: "draft", data: { title: "A", meta: { n: 2 } }, archived: false } as unknown as PactRecord);
    expect(fieldText(r, "title")).toBe("A");
    expect(fieldText(r, "meta.n")).toBe("2");
    expect(fieldText(r, "state")).toBe("draft");
    const t = sourceItem({ id: "tsk_1", title: "T", status: "todo" }, 0);
    expect([t.id, t.state, fieldText(t, "title")]).toEqual(["tsk_1", "todo", "T"]);
  });

  it("picks board columns from states", () => {
    const c = ownCollection(mod, "collection:note");
    expect(boardColumns(c, undefined)).toEqual(["draft", "review", "done"]);
    expect(boardColumns(c, ["done", "nope", "draft"])).toEqual(["done", "draft"]);
  });

  it("builds form inputs from the action and fills params", () => {
    const a = {
      name: "create",
      inputSchema: { type: "object", properties: { title: { type: "string" }, body: { type: "string", maxLength: 2000 }, n: { type: "integer" }, urgent: { type: "boolean" }, recordId: { type: "string" } }, required: ["title"] },
      exposeTo: ["ui"],
      effect: "write_internal",
    } as unknown as ActionDecl;
    const inputs = formInputs(a, undefined, { recordId: "rec_1" });
    expect(inputs.map((i) => [i.name, i.type, i.required, i.multiline])).toEqual([
      ["title", "string", true, false],
      ["body", "string", false, true],
      ["n", "number", false, false],
      ["urgent", "boolean", false, false],
    ]);
    expect(formValues(inputs, { title: "x", n: "3", urgent: true, body: "" }, { recordId: "rec_1" })).toEqual({ recordId: "rec_1", title: "x", n: 3, urgent: true });
  });
});

describe("host bridge", () => {
  it("accepts only well-formed calls of known methods", () => {
    expect(parseBridgeMessage({ pactui: 1, event: "ready" })).toEqual({ pactui: 1, event: "ready" });
    expect(parseBridgeMessage({ pactui: 1, id: 3, method: "actions.invoke", args: ["move", {}] })).toEqual({ pactui: 1, id: 3, method: "actions.invoke", args: ["move", {}] });
    expect(parseBridgeMessage({ pactui: 1, id: 3, method: "fetch", args: [] })).toBeNull();
    expect(parseBridgeMessage({ pactui: 2, id: 3, method: "ui.close" })).toBeNull();
    expect(parseBridgeMessage("hello")).toBeNull();
  });

  it("puts the CSP and the client before the app's HTML", () => {
    const doc = appDocument("<!doctype html><p>hi</p>");
    expect(doc.indexOf(APP_CSP)).toBeGreaterThan(0);
    expect(doc.indexOf("window.pactui=api")).toBeLessThan(doc.indexOf("<p>hi</p>"));
    expect(APP_CSP).toContain("default-src 'none'");
    expect(APP_CSP).not.toContain("connect-src");
  });
});
