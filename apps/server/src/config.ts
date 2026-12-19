import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { DeploymentProfile } from "@pactui/protocol";

export interface ServerConfig {
  profile: DeploymentProfile;
  host: string;
  port: number;
  /** Directory holding pactui.sqlite. `":memory:"` keeps everything in memory (tests). */
  dataDir: string;
  /** Built web app to serve; null = do not serve static files. */
  webDir: string | null;
  /** Origins allowed by CORS and the WebSocket Origin check (in addition to same-origin). */
  corsOrigins: string[];
  logLevel: string;
  version: string;
  /** Server URL as reachable from runner hosts (agents call `<publicUrl>/mcp`). null = http://localhost:<listening port>. */
  publicUrl: string | null;
  /** Concurrent runs per project (F-11 AC-6). */
  runConcurrency: number;
  /** session/cancel → agent.kill grace period (F-11 AC-3). */
  cancelGraceMs: number;
  /** Runner liveness (spec/04 §4.2); overridable for tests. */
  runnerHeartbeatMs?: number;
  runnerOfflineAfterMs?: number;
  /**
   * Root (system administrator) account from PACTUI_ROOT_EMAIL / PACTUI_ROOT_PASSWORD. Created at start
   * (or right after first-launch setup) when missing; its password follows the env. null = no root from config.
   */
  root: { email: string; password: string; displayName: string } | null;
}

/** Package root (apps/server), both from src/*.ts (tsx) and dist/main.js (bundled). */
const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SERVER_VERSION = "0.0.0";

/** Vite dev server origins (ports 5173–5179) on localhost and 127.0.0.1. */
export function viteDevOrigins(): string[] {
  const out: string[] = [];
  for (let port = 5173; port <= 5179; port++) {
    out.push(`http://localhost:${port}`, `http://127.0.0.1:${port}`);
  }
  return out;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const profile = DeploymentProfile.parse(env.PACTUI_PROFILE ?? "solo");
  // solo binds loopback only (spec/07 §5, F-30 AC-1). In Docker the image sets PACTUI_HOST=0.0.0.0
  // and compose publishes the port on 127.0.0.1 instead.
  const host = env.PACTUI_HOST ?? (profile === "solo" ? "127.0.0.1" : "0.0.0.0");
  const port = Number(env.PACTUI_PORT ?? 7300);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`invalid PACTUI_PORT: ${env.PACTUI_PORT}`);

  const dataDir = env.PACTUI_DATA_DIR ?? "./data";
  const webDirEnv = env.PACTUI_WEB_DIR;
  const defaultWeb = path.resolve(PACKAGE_ROOT, "../web/dist");
  const webDir = webDirEnv ? path.resolve(webDirEnv) : existsSync(defaultWeb) ? defaultWeb : null;

  const isProd = env.NODE_ENV === "production";
  const extra = (env.PACTUI_CORS_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const corsOrigins = [...(isProd ? [] : viteDevOrigins()), ...extra];

  return {
    profile,
    host,
    port,
    dataDir,
    webDir,
    corsOrigins,
    logLevel: env.PACTUI_LOG_LEVEL ?? (env.NODE_ENV === "test" ? "silent" : "info"),
    version: SERVER_VERSION,
    publicUrl: env.PACTUI_PUBLIC_URL?.trim() || null,
    runConcurrency: positiveInt(env.PACTUI_RUN_CONCURRENCY, 4, "PACTUI_RUN_CONCURRENCY"),
    cancelGraceMs: positiveInt(env.PACTUI_CANCEL_GRACE_MS, 5000, "PACTUI_CANCEL_GRACE_MS"),
    root: rootFromEnv(env),
  };
}

function rootFromEnv(env: NodeJS.ProcessEnv): ServerConfig["root"] {
  const email = env.PACTUI_ROOT_EMAIL?.trim();
  const password = env.PACTUI_ROOT_PASSWORD;
  if (!email && !password) return null;
  if (!email || !password) throw new Error("PACTUI_ROOT_EMAIL and PACTUI_ROOT_PASSWORD must be set together");
  if (password.length < 8) throw new Error("PACTUI_ROOT_PASSWORD must be at least 8 characters");
  return { email, password, displayName: env.PACTUI_ROOT_NAME?.trim() || "root" };
}

function positiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`invalid ${name}: ${raw}`);
  return n;
}
