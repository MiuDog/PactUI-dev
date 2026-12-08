import { execFileSync, spawn as nodeSpawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import { statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crossSpawn from "cross-spawn";

type FileProbe = (candidate: string) => boolean;

const isFile: FileProbe = (c) => {
  try {
    return statSync(c).isFile();
  } catch {
    return false;
  }
};

function envValue(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const key = Object.keys(env).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? env[key] : undefined;
}

/**
 * PATH lookup that honours PATHEXT on Windows (claude-agent-acp is a .cmd shim there).
 * Returns the absolute executable path or null. Relative PATH entries are ignored (they would resolve against
 * the agent's cwd, i.e. the workspace), and on Windows an extensionless file (a POSIX shell shim) is never picked.
 */
export function which(command: string, env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform, probe: FileProbe = isFile): string | null {
  const win = platform === "win32";
  const p = win ? path.win32 : path.posix;
  const hasDir = /[\\/]/.test(command);
  const dirs = hasDir ? [""] : (envValue(env, "PATH") ?? "").split(win ? ";" : ":").filter(Boolean);
  const exts = win && !p.extname(command) ? (envValue(env, "PATHEXT") ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean) : [""];
  for (const raw of dirs) {
    const dir = raw.replace(/^"|"$/g, "");
    if (!hasDir && !p.isAbsolute(dir)) continue;
    const base = hasDir ? p.resolve(command) : p.join(dir, command);
    for (const ext of exts) {
      const candidate = base + ext;
      if (probe(candidate)) return candidate;
      if (win && ext && probe(base + ext.toLowerCase())) return base + ext.toLowerCase();
    }
  }
  return null;
}

/** Bundled mock agent (workspace dependency), used when `pactui-mock-agent` is not on PATH. */
function bundledMockAgent(): string | null {
  try {
    const req = createRequire(import.meta.url);
    return req.resolve("@pactui/mock-agent/bin");
  } catch {
    try {
      // Bundled CLI (dist/pactui.mjs): resolve from the package root.
      const here = path.dirname(fileURLToPath(import.meta.url));
      return createRequire(path.join(here, "..", "package.json")).resolve("@pactui/mock-agent/bin");
    } catch {
      return null;
    }
  }
}

export interface ResolvedCommand {
  file: string;
  args: string[];
}

/** Resolve an agent command for spawning; null when it cannot be found. */
export function resolveCommand(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): ResolvedCommand | null {
  if (command === "node") return { file: process.execPath, args };
  const found = which(command, env);
  if (found) return { file: found, args };
  if (command === "pactui-mock-agent") {
    const bin = bundledMockAgent();
    if (bin) return { file: process.execPath, args: [bin, ...args] };
  }
  return null;
}

/** Is the command available (for hello / env.check capability reports)? */
export function commandAvailable(command: string): boolean {
  return resolveCommand(command, []) !== null;
}

/** Spawn without a shell; cross-spawn handles .cmd / .bat shims on Windows. */
export function spawnProcess(file: string, args: string[], options: SpawnOptions): ChildProcess {
  const opts: SpawnOptions = { ...options, windowsHide: true, detached: process.platform !== "win32" };
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(file)) return crossSpawn(file, args, opts);
  return process.platform === "win32" ? crossSpawn(file, args, opts) : nodeSpawn(file, args, opts);
}

/** Kill a process and its children (taskkill /T on Windows, process group elsewhere). */
export function killTree(proc: ChildProcess): void {
  const pid = proc.pid;
  if (!pid || proc.exitCode !== null) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    } catch {
      // already gone
    }
  } else {
    try {
      process.kill(-pid, "SIGTERM");
    } catch {
      try {
        proc.kill("SIGTERM");
      } catch {
        // already gone
      }
    }
  }
}
