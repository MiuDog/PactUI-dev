/**
 * Minimal JSON Schema check for module collections and action inputs (spec/09 §7.8). Covers the
 * keywords module manifests use in this version: type (incl. unions), enum, const, required,
 * properties, additionalProperties: false, items, minimum, maximum, minLength, maxLength, pattern.
 */
export interface SchemaIssue {
  path: string;
  message: string;
}

type Schema = Record<string, unknown>;

function typeOf(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

function typeMatches(want: string, v: unknown): boolean {
  const t = typeOf(v);
  return want === t || (want === "number" && t === "integer");
}

export function validateJson(schema: Schema, value: unknown, path = ""): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const at = path || "(root)";
  const type = schema.type as string | string[] | undefined;
  if (type !== undefined) {
    const types = Array.isArray(type) ? type : [type];
    if (!types.some((t) => typeMatches(t, value))) {
      issues.push({ path: at, message: `must be ${types.join(" or ")}` });
      return issues;
    }
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(value))) {
    issues.push({ path: at, message: `must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(", ")}` });
  }
  if ("const" in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) issues.push({ path: at, message: "must equal the constant" });
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) issues.push({ path: at, message: `must be >= ${schema.minimum}` });
    if (typeof schema.maximum === "number" && value > schema.maximum) issues.push({ path: at, message: `must be <= ${schema.maximum}` });
  }
  if (typeof value === "string") {
    if (typeof schema.minLength === "number" && value.length < schema.minLength) issues.push({ path: at, message: `must have at least ${schema.minLength} characters` });
    if (typeof schema.maxLength === "number" && value.length > schema.maxLength) issues.push({ path: at, message: `must have at most ${schema.maxLength} characters` });
    if (typeof schema.pattern === "string" && !new RegExp(schema.pattern, "u").test(value)) issues.push({ path: at, message: `must match ${schema.pattern}` });
  }
  if (typeOf(value) === "object") {
    const obj = value as Record<string, unknown>;
    for (const k of (schema.required as string[] | undefined) ?? []) {
      if (!(k in obj) || obj[k] === undefined) issues.push({ path: path ? `${path}.${k}` : k, message: "is required" });
    }
    const props = (schema.properties as Record<string, Schema> | undefined) ?? {};
    for (const [k, v] of Object.entries(obj)) {
      const sub = props[k];
      if (sub) issues.push(...validateJson(sub, v, path ? `${path}.${k}` : k));
      else if (schema.additionalProperties === false) issues.push({ path: path ? `${path}.${k}` : k, message: "is not allowed" });
    }
  }
  if (Array.isArray(value) && schema.items && typeof schema.items === "object") {
    value.forEach((v, i) => issues.push(...validateJson(schema.items as Schema, v, `${path}[${i}]`)));
  }
  return issues;
}
