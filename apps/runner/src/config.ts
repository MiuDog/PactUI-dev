import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** ~/.config/pactui/runner.json (or %APPDATA%\pactui\runner.json on Windows). */
export interface RunnerConfig {
  url: string;
  runnerId: string;
  token: string;
  name?: string;
  environments: {
    local: { allowedRoots: string[] };
  };
}

export function configDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.PACTUI_CONFIG_DIR) return env.PACTUI_CONFIG_DIR;
  if (process.platform === "win32") return path.join(env.APPDATA ?? path.join(os.homedir(), "AppData", "Roaming"), "pactui");
  return path.join(env.XDG_CONFIG_HOME ?? path.join(os.homedir(), ".config"), "pactui");
}

export const configPath = (env: NodeJS.ProcessEnv = process.env) => path.join(configDir(env), "runner.json");

export function defaultRoots(): string[] {
  return [os.homedir()];
}

export function loadConfig(file = configPath()): RunnerConfig | null {
  if (!existsSync(file)) return null;
  const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<RunnerConfig>;
  if (!raw.url || !raw.runnerId || !raw.token) throw new Error(`${file} is incomplete; run \`pactui runner pair\` again`);
  return {
    url: raw.url,
    runnerId: raw.runnerId,
    token: raw.token,
    ...(raw.name ? { name: raw.name } : {}),
    environments: { local: { allowedRoots: raw.environments?.local?.allowedRoots ?? defaultRoots() } },
  };
}

/** Writes the config with owner-only permissions (0600) on POSIX; the token is a long-lived secret. */
export function saveConfig(cfg: RunnerConfig, file = configPath()): void {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, `${JSON.stringify(cfg, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  if (process.platform !== "win32") chmodSync(file, 0o600);
}
