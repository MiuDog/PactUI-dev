import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PathGuard, hasDotDot, isInside } from "./paths.js";
import { which } from "./spawn.js";

describe("isInside (pure)", () => {
  it("handles Windows paths case-insensitively with either separator", () => {
    expect(isInside("C:\\Users\\Dev\\proj\\a.txt", "C:\\Users\\dev", true)).toBe(true);
    expect(isInside("c:/users/DEV/proj", "C:\\Users\\Dev", true)).toBe(true);
    expect(isInside("C:\\Users\\Dev", "C:\\Users\\Dev\\", true)).toBe(true);
    expect(isInside("C:\\Users\\Developer", "C:\\Users\\Dev", true)).toBe(false);
    expect(isInside("D:\\Users\\Dev\\x", "C:\\Users\\Dev", true)).toBe(false);
    expect(isInside("C:\\Users\\Dev\\..\\Other", "C:\\Users\\Dev", true)).toBe(false);
  });

  it("handles POSIX paths case-sensitively", () => {
    expect(isInside("/home/dev/proj/a", "/home/dev", false)).toBe(true);
    expect(isInside("/home/Dev/proj", "/home/dev", false)).toBe(false);
    expect(isInside("/home/devil", "/home/dev", false)).toBe(false);
    expect(isInside("/", "/home/dev", false)).toBe(false);
  });

  it("detects .. segments with either separator", () => {
    expect(hasDotDot("C:\\a\\..\\b")).toBe(true);
    expect(hasDotDot("/a/../b")).toBe(true);
    expect(hasDotDot("/a/..b/c")).toBe(false);
  });
});

describe("PathGuard (real file system, F-22 AC-4)", () => {
  let base: string;
  let root: string;
  let outside: string;
  beforeEach(() => {
    base = mkdtempSync(path.join(os.tmpdir(), "pactui-guard-"));
    root = path.join(base, "root");
    outside = path.join(base, "outside");
    mkdirSync(path.join(root, "sub"), { recursive: true });
    mkdirSync(outside);
    writeFileSync(path.join(outside, "secret.txt"), "s");
    writeFileSync(path.join(root, "sub", "ok.txt"), "ok");
  });
  afterEach(() => rmSync(base, { recursive: true, force: true }));

  it("allows paths inside the root, including files that do not exist yet", () => {
    const g = new PathGuard([root]);
    expect(g.resolve(path.join(root, "sub", "ok.txt"), { mustExist: true })).toMatch(/ok\.txt$/);
    expect(g.resolve(path.join(root, "new", "file.txt"))).toMatch(/file\.txt$/);
  });

  it("refuses relative paths, .. segments and paths outside the roots", () => {
    const g = new PathGuard([root]);
    expect(() => g.resolve("sub/ok.txt")).toThrow(/absolute/);
    expect(() => g.resolve(path.join(root, "..", "outside", "secret.txt"))).toThrowError(expect.objectContaining({ code: "path_outside_roots" }));
    expect(() => g.resolve(path.join(outside, "secret.txt"))).toThrowError(expect.objectContaining({ code: "path_outside_roots" }));
    expect(() => g.resolve(`${root}-sibling`)).toThrowError(expect.objectContaining({ code: "path_outside_roots" }));
  });

  it("refuses symlink / junction escapes", () => {
    const link = path.join(root, "escape");
    // Junctions need no privileges on Windows; elsewhere this is a plain directory symlink.
    symlinkSync(outside, link, process.platform === "win32" ? "junction" : "dir");
    const g = new PathGuard([root]);
    expect(() => g.resolve(path.join(link, "secret.txt"))).toThrowError(expect.objectContaining({ code: "path_outside_roots" }));
    expect(() => g.resolve(path.join(link, "new.txt"))).toThrowError(expect.objectContaining({ code: "path_outside_roots" }));
  });

  it.runIf(process.platform === "win32")("compares case-insensitively on Windows", () => {
    const g = new PathGuard([root.toUpperCase()]);
    expect(g.resolve(path.join(root.toLowerCase(), "sub"), { dir: true })).toBeTruthy();
  });
});

describe("which (PATH + PATHEXT)", () => {
  it("finds .cmd shims on Windows via PATHEXT", () => {
    const files = new Set(["C:\\tools\\claude-agent-acp.CMD"]);
    const found = which("claude-agent-acp", { Path: "C:\\nope;C:\\tools", PATHEXT: ".COM;.EXE;.CMD" }, "win32", (c) => files.has(c));
    expect(found).toBe("C:\\tools\\claude-agent-acp.CMD");
  });

  it("ignores relative PATH entries and extensionless shims on Windows", () => {
    const files = new Set(["node_modules\\.bin\\x.CMD", "C:\\bin\\x", "C:\\bin2\\x.EXE"]);
    const found = which("x", { PATH: "node_modules\\.bin;C:\\bin;C:\\bin2", PATHEXT: ".EXE;.CMD" }, "win32", (c) => files.has(c));
    expect(found).toBe("C:\\bin2\\x.EXE");
  });

  it("uses PATH on POSIX without extensions", () => {
    const found = which("codex-acp", { PATH: "/usr/bin:/opt/bin" }, "linux", (c) => c === "/opt/bin/codex-acp");
    expect(found).toBe("/opt/bin/codex-acp");
    expect(which("missing", { PATH: "/usr/bin" }, "linux", () => false)).toBeNull();
  });
});
