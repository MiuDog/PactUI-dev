/**
 * Reading the repository: file text, line lookups and source links. Every fact the site shows that
 * does not come from an imported value is located here, and a lookup that finds nothing fails the
 * build, so a renamed symbol cannot leave a stale page behind.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

const cache = new Map<string, string>();
export function read(rel: string): string {
  let text = cache.get(rel);
  if (text === undefined) {
    text = readFileSync(path.join(ROOT, rel), "utf8");
    cache.set(rel, text);
  }
  return text;
}

export class DocsError extends Error {}

/** 1-based line of the first line containing `needle` (after `after`, when given). */
export function lineOf(rel: string, needle: string | RegExp, after?: string): number {
  const lines = read(rel).split(/\r?\n/);
  let start = 0;
  if (after !== undefined) {
    start = lines.findIndex((l) => l.includes(after));
    if (start < 0) throw new DocsError(`${rel}: anchor not found: ${after}`);
  }
  for (let i = start; i < lines.length; i++) {
    const l = lines[i]!;
    if (typeof needle === "string" ? l.includes(needle) : needle.test(l)) return i + 1;
  }
  throw new DocsError(`${rel}: not found: ${String(needle)}`);
}

export interface Loc {
  file: string;
  line: number;
}
export const loc = (file: string, needle: string | RegExp, after?: string): Loc => ({ file, line: lineOf(file, needle, after) });

/** All files under a directory (relative to ROOT) with one of the extensions. */
export function walk(rel: string, exts: string[]): string[] {
  const out: string[] = [];
  const go = (dir: string) => {
    for (const name of readdirSync(path.join(ROOT, dir))) {
      const p = `${dir}/${name}`;
      if (statSync(path.join(ROOT, p)).isDirectory()) go(p);
      else if (exts.some((e) => name.endsWith(e))) out.push(p);
    }
  };
  go(rel);
  return out.sort();
}

function git(args: string[]): string {
  try {
    return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

export interface Revision {
  sha: string;
  short: string;
  date: string;
  subject: string;
  /** https://github.com/<owner>/<repo>, or null when no GitHub remote is known. */
  repoUrl: string | null;
}

export function revision(): Revision {
  const sha = process.env.GITHUB_SHA || git(["rev-parse", "HEAD"]) || "unknown";
  const date = git(["log", "-1", "--format=%cI", sha]) || new Date().toISOString();
  const subject = git(["log", "-1", "--format=%s", sha]);
  let repoUrl: string | null = process.env.DOCS_REPO_URL || null;
  if (!repoUrl && process.env.GITHUB_REPOSITORY) repoUrl = `https://github.com/${process.env.GITHUB_REPOSITORY}`;
  if (!repoUrl) {
    const m = /github\.com[:/](.+?)(\.git)?$/.exec(git(["remote", "get-url", "origin"]));
    if (m) repoUrl = `https://github.com/${m[1]}`;
  }
  return { sha, short: sha.slice(0, 7), date: date.slice(0, 10), subject, repoUrl };
}
