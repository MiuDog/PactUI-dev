// Bundles the CLI into a single self-contained ESM file (no runtime node_modules), which is what
// Node SEA packaging will consume later.
import { rmSync } from "node:fs";
import { build } from "esbuild";

rmSync(new URL("./dist", import.meta.url), { recursive: true, force: true });

await build({
  entryPoints: { pactui: "src/main.ts" },
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: true,
  banner: { js: "import { createRequire as __pactuiCreateRequire } from 'node:module'; const require = __pactuiCreateRequire(import.meta.url);" },
  logLevel: "info",
});
