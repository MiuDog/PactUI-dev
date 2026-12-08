import path from "node:path";

/**
 * Server-side path checks (defence in depth; the Runner enforces allowedRoots with real paths and
 * symlink resolution, F-22 AC-4). Paths come from the Runner host, which may be Windows or POSIX,
 * so the flavour is decided per path, not by the server's own platform.
 */
export function isWindowsPath(p: string): boolean {
  return /^[a-zA-Z]:([\\/]|$)/.test(p) || p.startsWith("\\\\");
}

function flavour(p: string) {
  return isWindowsPath(p) ? path.win32 : path.posix;
}

/** Absolute, normalised form; null for relative paths. */
export function normalizeAbsolute(p: string): string | null {
  const f = flavour(p);
  if (!f.isAbsolute(p)) return null;
  let n = f.normalize(p);
  if (n.length > 1 && (n.endsWith("/") || n.endsWith("\\")) && !/^[a-zA-Z]:[\\/]$/.test(n)) n = n.slice(0, -1);
  return n;
}

/** True when `child` equals `root` or lies below it. Case-insensitive for Windows paths. */
export function isWithin(child: string, root: string): boolean {
  const c = normalizeAbsolute(child);
  const r = normalizeAbsolute(root);
  if (!c || !r) return false;
  if (isWindowsPath(c) !== isWindowsPath(r)) return false;
  const f = flavour(c);
  const rel = f.relative(isWindowsPath(r) ? r.toLowerCase() : r, isWindowsPath(c) ? c.toLowerCase() : c);
  return rel === "" || (!rel.startsWith("..") && !f.isAbsolute(rel));
}

export function isWithinAny(child: string, roots: readonly string[]): boolean {
  return roots.some((r) => isWithin(child, r));
}

/** Resolve `p` against `base` using the flavour of `base` (relative agent paths). */
export function resolveAgainst(base: string, p: string): string {
  const f = flavour(base);
  return f.isAbsolute(p) || isWindowsPath(p) ? f.normalize(p) : f.resolve(base, p);
}
