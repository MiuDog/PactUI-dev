// Bundles the server (and the workspace packages it imports as TypeScript source) into dist/.
// Runtime dependencies (native modules, fastify, …) stay external and are resolved from node_modules.
import { readFileSync, rmSync } from "node:fs";
import { build } from "esbuild";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const external = Object.keys(pkg.dependencies ?? {});

rmSync(new URL("./dist", import.meta.url), { recursive: true, force: true });

await build({
  entryPoints: {
    main: "src/main.ts",
    "scripts/rebuild-projections": "src/scripts/rebuild-projections.ts",
  },
  outdir: "dist",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: true,
  external,
  // Some CJS deps call require(); give the ESM bundle one.
  banner: { js: "import { createRequire as __pactuiCreateRequire } from 'node:module'; const require = __pactuiCreateRequire(import.meta.url);" },
  logLevel: "info",
});
