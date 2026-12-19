/**
 * D-0031 module UI layer on the server: manifests with declarative views, modals and an iframe app are
 * checked at upload (bindings and app entry files), and the app's files are served to members.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pack, zip } from "@pactui/runner/module-kit";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { api, setupFixture, startTestServer, type Fixture, type TestServer } from "./helpers.js";

let s: TestServer;
let fx: Fixture;
beforeEach(async () => {
  s = await startTestServer();
  fx = await setupFixture(s);
});
afterEach(async () => s.close());
const owner = () => api(s, fx.owner.token);

const MANIFEST = {
  specVersion: 2,
  id: "test.canvas",
  version: 1,
  name: "畫布",
  author: { kind: "user", name: "dev" },
  collections: [{ name: "shape", scope: "project", schema: { type: "object", properties: { title: { type: "string" } } }, states: ["todo", "done"] }],
  actions: [{ name: "add", inputSchema: { type: "object", properties: { title: { type: "string" } } }, exposeTo: ["ui"], effect: "write_internal" }],
  interfaces: [{ id: "canvas", label: "畫布", needsProject: true, stage: { kind: "app", entry: "ui/index.html" }, sidebar: { kind: "list", source: "collection:shape", title: "title" } }],
  modals: [{ id: "new", title: "新增", body: { kind: "form", action: "add" } }],
};
const HTML = "<!doctype html><title>canvas</title><p>畫布</p>";

describe("module UI layer", () => {
  it("rejects a package whose app entry is missing or whose bindings point nowhere", async () => {
    const bytes = zip({ "pactui.module.json": JSON.stringify(MANIFEST) });
    const r = await owner().post("/modules", { packageBase64: bytes.toString("base64") });
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body)).toContain("app entry ui/index.html is not in the package");

    const bad = { ...MANIFEST, modals: [{ id: "new", title: "x", body: { kind: "form", action: "nope" } }] };
    const r2 = await owner().post("/modules", { packageBase64: zip({ "pactui.module.json": JSON.stringify(bad), "ui/index.html": HTML }).toString("base64") });
    expect(r2.status).toBe(422);
    expect(JSON.stringify(r2.body)).toContain("unknown action nope");
  });

  it("serves the app's files, never the manifest, and keeps the declared views", async () => {
    const packed = pack({ "pactui.module.json": JSON.stringify(MANIFEST), "ui/index.html": HTML, "ui/logo.png": "\u0089PNG" });
    expect(packed.issues).toEqual([]);
    const up = await owner().post("/modules", { packageBase64: packed.bytes!.toString("base64") });
    expect(up.status, JSON.stringify(up.body)).toBe(201);
    expect(up.body.manifest.interfaces[0].stage).toEqual({ kind: "app", entry: "ui/index.html" });
    expect(up.body.manifest.modals[0]).toMatchObject({ id: "new", size: "md" });

    const f = await owner().get("/modules/test.canvas/versions/1/files?path=ui/index.html");
    expect(f.status, JSON.stringify(f.body)).toBe(200);
    expect(f.body).toMatchObject({ moduleId: "test.canvas", version: 1, path: "ui/index.html", contentType: "text/html", encoding: "utf8", content: HTML });
    const png = await owner().get("/modules/test.canvas/versions/1/files?path=ui/logo.png");
    expect(png.body).toMatchObject({ contentType: "image/png", encoding: "base64" });

    expect((await owner().get("/modules/test.canvas/versions/1/files?path=pactui.module.json")).status).toBe(404);
    expect((await owner().get("/modules/test.canvas/versions/1/files?path=ui/none.html")).status).toBe(404);
    expect((await owner().get("/modules/test.canvas/versions/1/files")).status).toBe(400);
    expect((await api(s).get("/modules/test.canvas/versions/1/files?path=ui/index.html")).status).toBe(401);
  });
});

const IDEA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../seed/modules/idea-board");
const ideaFiles = () => Object.fromEntries(["pactui.module.json", "server.js", "ui/sketch.html"].map((f) => [f, readFileSync(path.join(IDEA, f), "utf8")]));

describe("example.idea-board (the UI layer example)", () => {
  it("packs, installs and runs the actions its views call", async () => {
    const packed = pack(ideaFiles());
    expect(packed.issues).toEqual([]);
    expect((await owner().post("/modules", { packageBase64: packed.bytes!.toString("base64") })).status).toBe(201);
    expect((await owner().post(`/workspaces/${fx.team.id}/modules`, { moduleId: "example.idea-board", grantedCapabilities: ["action:invoke"], grantedReads: [{ source: "task", scope: "project", fields: ["id", "title", "status"] }] })).status).toBe(201);
    expect((await owner().post(`/projects/${fx.project.id}/modules`, { moduleId: "example.idea-board" })).status).toBe(201);
    const invoke = (name: string, input: unknown) => owner().post(`/actions/example.idea-board.${name}/invoke`, { scope: { kind: "project", id: fx.project.id }, input });
    const made = await invoke("create_idea", { title: "白板匯出", note: "PNG" });
    expect(made.status, JSON.stringify(made.body)).toBe(200);
    const id = made.body.result.id as string;
    expect(made.body.result).toMatchObject({ state: "新點子", data: { title: "白板匯出", votes: 0 } });
    expect((await invoke("vote", { recordId: id })).body.result.data.votes).toBe(1);
    expect((await invoke("move", { recordId: id, to: "討論中" })).body.result.state).toBe("討論中");
    expect((await invoke("place", { recordId: id, x: 210.4, y: 90 })).body.result.data).toMatchObject({ x: 210, y: 90 });
    const tasks = await owner().get(`/workspaces/${fx.team.id}/modules/example.idea-board/data/task?projectId=${fx.project.id}`);
    expect(tasks.status).toBe(200);
    const app = await owner().get("/modules/example.idea-board/versions/1/files?path=ui/sketch.html");
    expect(app.body.content).toContain("pactui.records.list");
  });
});
