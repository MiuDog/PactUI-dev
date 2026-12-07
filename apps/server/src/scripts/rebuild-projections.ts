/**
 * Drops every projection table and replays the event log (F-01 AC-4, F-24).
 * Usage: pnpm --filter @pactui/server rebuild-projections   (honours PACTUI_DATA_DIR)
 * Stop the server first: the rebuild runs in one write transaction.
 */
import { createHash } from "node:crypto";
import { loadConfig } from "../config.js";
import { Core } from "../core/core.js";
import { SqliteStorage } from "../storage/sqlite.js";

const config = loadConfig();
const storage = new SqliteStorage(config.dataDir);
const core = new Core(storage);
const hash = async () => createHash("sha256").update(JSON.stringify(await storage.projections.dump())).digest("hex");

const before = await hash();
const started = Date.now();
const count = await core.rebuildProjections();
const after = await hash();
await storage.close();

console.log(
  JSON.stringify({ file: storage.file, events: count, ms: Date.now() - started, before, after, identical: before === after }),
);
if (before !== after) {
  console.error("projections differ from the previous state (expected after a reducer change, otherwise a bug)");
}
