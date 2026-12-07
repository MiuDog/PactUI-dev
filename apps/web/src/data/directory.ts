import type { PactClient } from "@pactui/sdk";

/**
 * Display names for assignees. PactClient (M1) has no users/workers listing, so names come from:
 * the signed-in user (me), plus an optional `directory()` extension the mock client implements.
 * With the real SDK, unknown ids fall back to a short readable label until a directory API exists.
 */
export interface DirectoryEntry {
  id: string;
  name: string;
  kind: "user" | "worker";
}

export interface DirectoryProvider {
  directory(): Promise<DirectoryEntry[]>;
}

export function hasDirectory(c: PactClient): c is PactClient & DirectoryProvider {
  return typeof (c as Partial<DirectoryProvider>).directory === "function";
}

export function shortId(id: string): string {
  const tail = id.split("_")[1] ?? id;
  return tail.slice(-4);
}
