import { realpathSync, statSync } from "node:fs";
import path from "node:path";

/** Error codes the runner returns (RunnerErrorCode in @pactui/protocol). */
export class RunnerError extends Error {
  constructor(
    readonly code: "path_outside_roots" | "not_found" | "spawn_failed" | "unknown_env" | "unknown_process" | "invalid_request" | "internal",
    message: string,
  ) {
    super(message);
    this.name = "RunnerError";
  }
}

type PathApi = typeof path.win32 | typeof path.posix;

/**
 * Pure containment check. `win` selects Windows semantics (drive letters, `\`, case-insensitive).
 * Both paths must already be absolute and free of symlinks for the result to be meaningful.
 */
export function isInside(child: string, root: string, win = process.platform === "win32"): boolean {
  const p: PathApi = win ? path.win32 : path.posix;
  const norm = (s: string) => {
    const n = p.resolve(s);
    return win ? n.toLowerCase() : n;
  };
  const rel = p.relative(norm(root), norm(child));
  return rel === "" || (!rel.startsWith("..") && !p.isAbsolute(rel));
}

/** True if the raw path contains a `..` segment (always refused, spec/04 §4.5). */
export function hasDotDot(p: string): boolean {
  return p.split(/[\\/]+/).includes("..");
}

/** Real path of `p`, resolving symlinks in the longest existing prefix (the rest does not exist yet). */
export function realPathLenient(p: string, pathApi: PathApi = path): string {
  const abs = pathApi.resolve(p);
  const rest: string[] = [];
  let cur = abs;
  for (;;) {
    try {
      const real = realpathSync.native(cur);
      return rest.length ? pathApi.join(real, ...rest.reverse()) : real;
    } catch {
      const parent = pathApi.dirname(cur);
      if (parent === cur) return abs;
      rest.push(pathApi.basename(cur));
      cur = parent;
    }
  }
}

/**
 * Guards every path a request names against the environment's allowedRoots (F-22 AC-4):
 * absolute only, no `..`, symlinks resolved on both sides, case-insensitive on Windows.
 */
export class PathGuard {
  private readonly roots: string[];

  constructor(roots: readonly string[]) {
    this.roots = roots.map((r) => realPathLenient(r));
  }

  get allowedRoots(): string[] {
    return [...this.roots];
  }

  /** Returns the real, allowed path or throws path_outside_roots / invalid_request. */
  resolve(p: string, opts: { mustExist?: boolean; dir?: boolean } = {}): string {
    if (typeof p !== "string" || p === "") throw new RunnerError("invalid_request", "path is required");
    if (!path.isAbsolute(p)) throw new RunnerError("invalid_request", `path must be absolute: ${p}`);
    if (hasDotDot(p)) throw new RunnerError("path_outside_roots", `path contains "..": ${p}`);
    const real = realPathLenient(p);
    if (!this.roots.some((r) => isInside(real, r))) throw new RunnerError("path_outside_roots", `path is outside the allowed roots: ${p}`);
    if (opts.mustExist || opts.dir) {
      let st;
      try {
        st = statSync(real);
      } catch {
        throw new RunnerError("not_found", `no such ${opts.dir ? "directory" : "file"}: ${p}`);
      }
      if (opts.dir && !st.isDirectory()) throw new RunnerError("invalid_request", `not a directory: ${p}`);
    }
    return real;
  }
}
