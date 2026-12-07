#!/usr/bin/env node
// Launcher for the bundled CLI. Build first: pnpm --filter @pactui/runner build
import { existsSync } from "node:fs";

const entry = new URL("../dist/pactui.mjs", import.meta.url);
if (!existsSync(entry)) {
  console.error("pactui is not built yet: run `pnpm --filter @pactui/runner build` (or `pnpm --filter @pactui/runner dev -- --help`)");
  process.exit(1);
}
await import(entry.href);
