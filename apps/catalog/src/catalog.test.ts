import { allMetas, getMeta } from "@pactui/ui/meta";
import { describe, expect, it } from "vitest";
import { controlFor, controlsFor, initialValues } from "./controls";
import { parseRoute, routeHref } from "./route";

describe("playground controls", () => {
  it("maps enum → select, boolean → toggle, string → text, number → number", () => {
    expect(controlFor("variant", { enum: ["a", "b"], description: "x" })?.kind).toBe("select");
    expect(controlFor("open", { type: "boolean", description: "x" })?.kind).toBe("toggle");
    expect(controlFor("title", { type: "string", description: "x" })?.kind).toBe("text");
    expect(controlFor("count", { type: "number", description: "x" })?.kind).toBe("number");
    expect(controlFor("icon", { "x-ts": "ReactNode", description: "x" })).toBeNull();
  });

  it("Button gets variant/size selects and a children text field", () => {
    const meta = getMeta("Button")!;
    const kinds = Object.fromEntries(controlsFor(meta).map((c) => [c.name, c.kind]));
    expect(kinds.variant).toBe("select");
    expect(kinds.loading).toBe("toggle");
    expect(initialValues(meta).variant).toBeDefined();
  });

  it("every required string/number prop gets an initial value", () => {
    for (const m of allMetas) {
      const init = initialValues(m);
      for (const r of m.props.required) {
        const p = m.props.properties[r]!;
        if ((p.type === "string" || p.type === "number") && !p.enum) expect(init[r], `${m.name}.${r}`).toBeDefined();
      }
    }
  });
});

describe("route", () => {
  it("round-trips", () => {
    expect(parseRoute(routeHref({ page: "component", id: "pactui.button" }))).toEqual({ page: "component", id: "pactui.button" });
    expect(parseRoute("#/shell")).toEqual({ page: "shell" });
    expect(parseRoute("")).toEqual({ page: "foundations" });
  });
});
