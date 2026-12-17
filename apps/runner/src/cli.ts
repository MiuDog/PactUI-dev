import os from "node:os";
import path from "node:path";
import { Command } from "commander";
import { API_BASE, API_VERSION } from "@pactui/protocol";
import { configPath, defaultRoots, loadConfig, saveConfig, type RunnerConfig } from "./config.js";
import { startRunner } from "./runner.js";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { MANIFEST_FILE, pack, scaffold } from "./module-kit.js";

/** Text files of a module directory (skips dot folders, node_modules and packed zips). */
export function readModuleDir(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || name === "node_modules" || name.endsWith(".zip")) continue;
      const abs = path.join(dir, name);
      if (statSync(abs).isDirectory()) walk(abs);
      else files[path.relative(root, abs).split(path.sep).join("/")] = readFileSync(abs, "utf8");
    }
  };
  walk(root);
  return files;
}

/** CLI version; the server API major it speaks is API_VERSION from @pactui/protocol. */
export const RUNNER_VERSION = "0.0.0";

export const versionString = () => `pactui ${RUNNER_VERSION} (api v${API_VERSION})`;

/**
 * Compatibility check against GET /api/v1/status (spec/07 §1: refuse and say which side must upgrade).
 * Returns null when compatible, otherwise a human-readable reason.
 */
export function checkServerCompat(status: { apiVersion: string; version?: string }): string | null {
  if (status.apiVersion === API_VERSION) return null;
  const server = Number(status.apiVersion);
  const mine = Number(API_VERSION);
  return server > mine
    ? `server speaks API v${status.apiVersion}; upgrade pactui (this is v${API_VERSION})`
    : `server speaks API v${status.apiVersion}; upgrade the PactUI server (pactui needs v${API_VERSION})`;
}

export interface CliDeps {
  out: (line: string) => void;
  fetch: typeof fetch;
  /** Config file location (tests point it at a temp dir). */
  configFile: () => string;
  /** `runner start` blocks until stopped; tests may override. */
  onStarted?: (handle: ReturnType<typeof startRunner>) => void;
}

async function pair(deps: CliDeps, opts: { url: string; code: string; name?: string }) {
  const base = opts.url.replace(/\/+$/, "");
  const status = (await (await deps.fetch(`${base}${API_BASE}/status`)).json()) as { apiVersion: string };
  const compat = checkServerCompat(status);
  if (compat) throw new Error(compat);
  const res = await deps.fetch(`${base}${API_BASE}/runners/pair`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: opts.code, name: opts.name ?? os.hostname(), kind: "host" }),
  });
  const body = (await res.json()) as { runnerId?: string; workspaceId?: string; teamId?: string; token?: string; error?: { message: string } };
  if (!res.ok || !body.token || !body.runnerId) throw new Error(`pairing failed: ${body.error?.message ?? res.statusText}`);
  const file = deps.configFile();
  const prev = (() => {
    try {
      return loadConfig(file);
    } catch {
      return null;
    }
  })();
  const cfg: RunnerConfig = {
    url: base,
    runnerId: body.runnerId,
    token: body.token,
    name: opts.name ?? os.hostname(),
    environments: { local: { allowedRoots: prev?.environments.local.allowedRoots ?? defaultRoots() } },
  };
  saveConfig(cfg, file);
  deps.out(`paired as ${body.runnerId} (workspace ${body.workspaceId ?? body.teamId}); config saved to ${file}`);
  deps.out(`allowed roots: ${cfg.environments.local.allowedRoots.join(", ")}  (change with \`pactui runner roots add|remove\`)`);
}

function requireConfig(deps: CliDeps): RunnerConfig {
  const cfg = loadConfig(deps.configFile());
  if (!cfg) throw new Error(`not paired yet: run \`pactui runner pair --url <server> --code <code>\` (looked for ${deps.configFile()})`);
  return cfg;
}

export function buildCli(partial: Partial<CliDeps> | ((line: string) => void) = {}): Command {
  const given = typeof partial === "function" ? { out: partial } : partial;
  const deps: CliDeps = {
    out: given.out ?? ((l) => console.log(l)),
    fetch: given.fetch ?? globalThis.fetch.bind(globalThis),
    configFile: given.configFile ?? (() => configPath()),
    ...(given.onStarted ? { onStarted: given.onStarted } : {}),
  };
  const program = new Command("pactui")
    .description("PactUI host program: Host Runner and editor bridge")
    .version(versionString(), "-v, --version", "print version and supported API version");

  const runner = program.command("runner").description("Host Runner (drives the local execution environment)");
  runner
    .command("pair")
    .description("pair this machine with a PactUI server using a one-time code")
    .requiredOption("--url <url>", "PactUI server URL, e.g. http://localhost:7300")
    .requiredOption("--code <code>", "pairing code from the web UI (valid 10 minutes)")
    .option("--name <name>", "display name of this runner", os.hostname())
    .action((o: { url: string; code: string; name?: string }) => pair(deps, o));

  runner
    .command("start")
    .description("connect to the paired server and wait for work")
    .action(async () => {
      const cfg = requireConfig(deps);
      deps.out(`${versionString()} → ${cfg.url} as ${cfg.runnerId}`);
      deps.out(`allowed roots (agents can only touch these): ${cfg.environments.local.allowedRoots.join(", ")}`);
      const handle = startRunner({
        url: cfg.url,
        runnerId: cfg.runnerId,
        token: cfg.token,
        allowedRoots: cfg.environments.local.allowedRoots,
        version: RUNNER_VERSION,
        log: (level, msg) => deps.out(`[${level}] ${msg}`),
      });
      if (deps.onStarted) return deps.onStarted(handle);
      await new Promise<void>((resolve) => {
        const stop = () => void handle.stop().then(resolve);
        process.once("SIGINT", stop);
        process.once("SIGTERM", stop);
        handle.onState((s) => s === "stopped" && resolve());
      });
    });

  const roots = runner.command("roots").description("directories agents may access (allowedRoots of the local environment)");
  roots
    .command("list")
    .description("print the allowed roots")
    .action(() => {
      for (const r of requireConfig(deps).environments.local.allowedRoots) deps.out(r);
    });
  roots
    .command("add <dir>")
    .description("allow a directory (absolute or relative to the current directory)")
    .action((dir: string) => {
      const cfg = requireConfig(deps);
      const abs = path.resolve(dir);
      if (!cfg.environments.local.allowedRoots.includes(abs)) cfg.environments.local.allowedRoots.push(abs);
      saveConfig(cfg, deps.configFile());
      deps.out(`allowed roots: ${cfg.environments.local.allowedRoots.join(", ")} (restart \`pactui runner start\` to apply)`);
    });
  roots
    .command("remove <dir>")
    .description("stop allowing a directory")
    .action((dir: string) => {
      const cfg = requireConfig(deps);
      const abs = path.resolve(dir);
      cfg.environments.local.allowedRoots = cfg.environments.local.allowedRoots.filter((r) => r !== abs && r !== dir);
      saveConfig(cfg, deps.configFile());
      deps.out(`allowed roots: ${cfg.environments.local.allowedRoots.join(", ") || "(none)"}`);
    });

  /* ----- module development (spec/09 §6.3) ----- */
  const mod = program.command("module").description("build PactUI modules: init, check, pack");
  mod
    .command("init <id>")
    .description("create a module skeleton (pactui.module.json with one collection and one action)")
    .option("--name <name>", "display name")
    .option("--dir <dir>", "target directory (default: ./<id>)")
    .action((id: string, opts: { name?: string; dir?: string }) => {
      const dir = path.resolve(opts.dir ?? id);
      if (existsSync(path.join(dir, MANIFEST_FILE))) throw new Error(`${path.join(dir, MANIFEST_FILE)} already exists`);
      mkdirSync(dir, { recursive: true });
      for (const [name, content] of Object.entries(scaffold(id, opts.name ?? id, { kind: "user", name: os.userInfo().username }))) {
        writeFileSync(path.join(dir, name), content);
      }
      deps.out(`created ${dir}`);
    });
  mod
    .command("check [dir]")
    .description("validate the manifest: schema, declared reads (sensitive fields are refused), unique names")
    .action((dir: string | undefined) => {
      const r = pack(readModuleDir(path.resolve(dir ?? ".")));
      for (const i of r.issues) deps.out(`${i.code}  ${i.path}  ${i.message}`);
      if (r.issues.length || !r.manifest) throw new Error(`module check failed (${r.issues.length} issue(s))`);
      deps.out(`ok  ${r.manifest.id} v${r.manifest.version}`);
      deps.out(`capabilities: ${r.manifest.capabilities.join(", ") || "(none)"}`);
      for (const read of r.manifest.reads) deps.out(`reads ${read.source} (${read.scope}): ${read.fields.join(", ")}`);
    });
  mod
    .command("pack [dir]")
    .description("check and pack into <id>-<version>.zip; prints the SHA-256")
    .option("--out <dir>", "output directory (default: the module directory)")
    .action((dir: string | undefined, opts: { out?: string }) => {
      const root = path.resolve(dir ?? ".");
      const r = pack(readModuleDir(root));
      for (const i of r.issues) deps.out(`${i.code}  ${i.path}  ${i.message}`);
      if (!r.bytes || !r.filename) throw new Error("module check failed; nothing packed");
      const file = path.join(path.resolve(opts.out ?? root), r.filename);
      writeFileSync(file, r.bytes);
      deps.out(`${file}`);
      deps.out(`sha256 ${r.sha256}  (${r.size} bytes)`);
    });

  program
    .command("acp")
    .description("speak ACP over stdio to an editor and bridge it to a PactUI project")
    .requiredOption("--project <id>", "project id (prj_…)")
    .option("--server <url>", "PactUI server URL", "http://localhost:7300")
    .action(() => deps.out("pactui acp: not implemented yet (M3)"));

  return program;
}
