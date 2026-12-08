// Bundles the mock agent into one self-contained ESM file: dist/pactui-mock-agent.mjs.
// Run it with `node <abs path>/dist/pactui-mock-agent.mjs` (e.g. as an agent source command).
import { rmSync } from "node:fs";
import { build } from "esbuild";

rmSync(new URL("./dist", import.meta.url), { recursive: true, force: true });

await build({
  entryPoints: { "pactui-mock-agent": "src/main.ts" },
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
