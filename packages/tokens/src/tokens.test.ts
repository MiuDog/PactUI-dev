import { describe, expect, it } from "vitest";
import {
  BUILTIN_THEMES,
  TOKEN_DEFS,
  TOKEN_SCHEMA,
  applyTheme,
  contrastRatio,
  cssVarName,
  darkTheme,
  getTokenValue,
  lightTheme,
  parseColor,
  resolveTheme,
  themeToCssVars,
  validateTheme,
} from "./index.js";

function leafPaths(obj: unknown, prefix = ""): string[] {
  if (!obj || typeof obj !== "object") return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => leafPaths(v, prefix ? `${prefix}.${k}` : k));
}

describe("colour maths", () => {
  it("parses hex, rgb and hsl", () => {
    expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor("#00000080")?.a).toBeCloseTo(0.5, 2);
    expect(parseColor("rgb(10, 20, 30)")).toEqual({ r: 10, g: 20, b: 30, a: 1 });
    expect(parseColor("rgba(0 0 0 / 50%)")?.a).toBe(0.5);
    const red = parseColor("hsl(0, 100%, 50%)")!;
    expect(Math.round(red.r)).toBe(255);
    expect(parseColor("tomato")).toBeNull();
    expect(parseColor("#12")).toBeNull();
  });

  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBe(1);
  });
});

describe("schema", () => {
  it("names CSS variables --pactui-<group>-<name>", () => {
    expect(cssVarName("color.accentInk")).toBe("--pactui-color-accent-ink");
    expect(cssVarName("color.task.inProgress")).toBe("--pactui-color-task-in-progress");
    expect(cssVarName("density")).toBe("--pactui-density");
  });

  it("TOKEN_SCHEMA covers every token and the resolved type has exactly those leaves", () => {
    const resolved = resolveTheme(lightTheme).tokens;
    expect(leafPaths(resolved).sort()).toEqual(TOKEN_DEFS.map((d) => d.path).sort());
    for (const def of TOKEN_DEFS) {
      const node = def.path.split(".").reduce<Record<string, unknown> | undefined>(
        (n, p) => (n?.properties as Record<string, Record<string, unknown>> | undefined)?.[p],
        TOKEN_SCHEMA,
      );
      expect(node, def.path).toBeDefined();
    }
  });
});

describe("resolveTheme", () => {
  it("fills missing core tokens from the same-base built-in", () => {
    const r = resolveTheme({ id: "x", name: "X", base: "dark", tokens: { color: { accent: "#ff00aa" } } });
    expect(r.tokens.color.accent).toBe("#ff00aa");
    expect(r.tokens.color.bg).toBe(darkTheme.tokens.color!.bg);
    expect(r.tokens.radius.sm).toBe("8px");
  });

  it("derives optional groups from the theme's own tokens", () => {
    const r = resolveTheme({ id: "x", name: "X", base: "light", tokens: { color: { info: "#123456", accent: "#0a0a0a" }, radius: { sm: "4px", md: "6px" } } });
    expect(r.tokens.color.task.inProgress).toBe("#123456");
    expect(r.tokens.color.focus).toBe("#0a0a0a");
    expect(r.tokens.radius.lg).toBe("10px");
    expect(r.tokens.radius.full).toBe("999px");
  });

  it("square themes get square pills", () => {
    const r = resolveTheme({ id: "sq", name: "Sq", base: "light", tokens: { radius: { sm: "0px", md: "0px" } } });
    expect(r.tokens.radius.full).toBe("0px");
    expect(r.tokens.radius.lg).toBe("0px");
  });
});

describe("themeToCssVars / applyTheme", () => {
  it("emits one variable per token plus layout variables", () => {
    const vars = themeToCssVars(resolveTheme(lightTheme));
    for (const def of TOKEN_DEFS) expect(vars[cssVarName(def.path)], def.path).toBeDefined();
    expect(vars["--pactui-color-bg"]).toBe("#ffffff");
    expect(vars["--pactui-text-md"]).toBe("14px");
    expect(vars["--pactui-control-height"]).toBe("32px");
    expect(vars["--pactui-border"]).toBe("1px solid #e5e4e0");
  });

  it("scales layout variables with density", () => {
    const vars = themeToCssVars(resolveTheme({ ...lightTheme, tokens: { ...lightTheme.tokens, density: 1.25 } }));
    expect(vars["--pactui-text-md"]).toBe("17.5px");
  });

  it("writes variables to an element and clears stale ones", () => {
    const style = new Map<string, string>();
    const el = {
      dataset: {} as Record<string, string>,
      style: {
        setProperty: (k: string, v: string) => style.set(k, v),
        removeProperty: (k: string) => style.delete(k),
        [Symbol.iterator]: () => style.keys(),
        colorScheme: "",
      },
    } as unknown as HTMLElement;
    style.set("--pactui-stale", "1");
    applyTheme(el, resolveTheme(darkTheme), { reducedMotion: true });
    expect(style.get("--pactui-color-bg")).toBe("#141414");
    expect(style.get("--pactui-motion-fast")).toBe("0ms");
    expect(style.has("--pactui-stale")).toBe(false);
    expect(el.style.colorScheme).toBe("dark");
    expect(el.dataset.pactuiTheme).toBe("dark");
  });
});

describe("validateTheme", () => {
  it.each(BUILTIN_THEMES.map((t) => [t.id, t] as const))("built-in %s is valid and passes WCAG AA", (_id, theme) => {
    const v = validateTheme(theme);
    expect(v.errors).toEqual([]);
    const failing = v.contrast.filter((c) => !c.pass).map((c) => `${c.id} ${c.ratio} < ${c.min}`);
    expect(failing).toEqual([]);
    expect(v.warnings).toEqual([]);
  });

  it("reports structural errors", () => {
    const v = validateTheme({ id: "Bad Id", name: "", base: "sepia", tokens: { color: { bg: "nope" }, foo: 1 } });
    expect(v.valid).toBe(false);
    const paths = v.errors.map((e) => e.path);
    expect(paths).toEqual(expect.arrayContaining(["id", "name", "version", "specVersion", "base", "tokens.foo", "tokens.color.bg"]));
  });

  it("warns (not errors) on low contrast and missing recommended tokens", () => {
    const v = validateTheme({
      id: "pale",
      name: "Pale",
      version: 1,
      specVersion: 1,
      base: "light",
      tokens: { color: { ink: "#bbbbbb" } },
    });
    expect(v.valid).toBe(true);
    expect(v.warnings.some((w) => w.code === "low_contrast" && w.path === "color.ink/color.bg")).toBe(true);
    expect(v.warnings.some((w) => w.code === "missing_recommended" && w.path === "tokens.color.accent")).toBe(true);
  });

  it("the docs/ui/wireframes.md example theme validates", () => {
    const forest = {
      id: "forest",
      name: "森林",
      version: 1,
      specVersion: 1,
      base: "light",
      tokens: {
        color: {
          bg: "#f3f6f1", surface: "#ffffff", surface2: "#e6ede2", hover: "#dde6d8",
          ink: "#1b2a1e", ink2: "#557060", line: "#c3d3c0",
          accent: "#2f6b3a", accentInk: "#ffffff",
          rail: "#1f3a26", railInk: "#dbe8dc", mention: "#f3e9b5",
          ok: "#2f6b3a", warn: "#9a6a00", danger: "#b23a2e", info: "#2c6a8a",
        },
        radius: { sm: "8px", md: "14px" },
        border: { style: "solid" },
        font: { ui: "system-ui", mono: "ui-monospace", display: "Georgia, serif" },
        density: 1,
      },
    };
    const v = validateTheme(forest);
    expect(v.errors).toEqual([]);
    expect(getTokenValue(resolveTheme(forest as never).tokens, "color.task.done")).toBe("#2f6b3a");
  });
});
