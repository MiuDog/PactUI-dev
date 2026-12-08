#!/usr/bin/env node
// Launcher for the scripted ACP agent. Uses the bundle when built (pnpm --filter @pactui/mock-agent build),
// otherwise runs the TypeScript source through tsx (dev checkout).
import { existsSync } from "node:fs";
import { register } from "node:module";

const bundle = new URL("../dist/pactui-mock-agent.mjs", import.meta.url);
if (existsSync(bundle)) {
  await import(bundle.href);
} else {
  try {
    register("tsx/esm", import.meta.url);
  } catch {
    process.stderr.write("pactui-mock-agent is not built: run `pnpm --filter @pactui/mock-agent build`\n");
    process.exit(1);
  }
  await import(new URL("../src/main.ts", import.meta.url).href);
}
