/**
 * Module packages (spec/09 §6.2, §6.3): a zip with `pactui.module.json` at its root. A small zip
 * writer (stored entries) and reader (stored or deflated entries) so packing needs no dependency.
 */
import { createHash } from "node:crypto";
import { crc32, inflateRawSync } from "node:zlib";
import { appEntries, checkManifest, type ManifestIssue, type ModuleManifest } from "@pactui/protocol";

export const MANIFEST_FILE = "pactui.module.json";
export const MAX_PACKAGE_BYTES = 5 * 1024 * 1024;

export function zip(files: Record<string, string | Buffer>): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(0, 10); // fixed time/date: packages are reproducible
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    parts.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(0, 10);
    cen.writeUInt32LE(0, 12);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cenBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  const count = Object.keys(files).length;
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(cenBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cenBuf, end]);
}

export function unzip(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not a zip file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("corrupt zip central directory");
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localAt = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    const lName = buf.readUInt16LE(localAt + 26);
    const lExtra = buf.readUInt16LE(localAt + 28);
    const data = buf.subarray(localAt + 30 + lName + lExtra, localAt + 30 + lName + lExtra + size);
    if (!name.endsWith("/")) {
      if (method === 0) out.set(name, Buffer.from(data));
      else if (method === 8) out.set(name, inflateRawSync(data));
      else throw new Error(`unsupported zip compression ${method} for ${name}`);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

/** Skeleton files for `pactui module init` / `pactui_module_scaffold`. */
export function scaffold(id: string, name: string, author: ModuleManifest["author"]): Record<string, string> {
  const manifest = {
    specVersion: 2,
    id,
    version: 1,
    name,
    description: "",
    author,
    requiresCore: [],
    collections: [
      {
        name: "item",
        scope: "project",
        states: ["todo", "done"],
        schema: { type: "object", required: ["title"], properties: { title: { type: "string", maxLength: 120 } } },
      },
    ],
    actions: [
      {
        name: "create_item",
        description: "Create an item.",
        exposeTo: ["ui", "agent", "api"],
        effect: "write_internal",
        inputSchema: { type: "object", required: ["title"], properties: { title: { type: "string" } } },
      },
    ],
    reads: [{ source: "task", scope: "project", fields: ["id", "title", "status"] }],
    capabilities: ["action:invoke"],
  };
  return {
    [MANIFEST_FILE]: `${JSON.stringify(manifest, null, 2)}\n`,
    "README.md": `# ${name}\n\n${id}\n`,
  };
}

export interface PackResult {
  manifest: ModuleManifest | null;
  issues: ManifestIssue[];
  filename: string | null;
  sha256: string | null;
  size: number;
  bytes: Buffer | null;
}

/** check + zip; refuses to pack when the manifest has issues. */
export function pack(files: Record<string, string>): PackResult {
  const raw = files[MANIFEST_FILE];
  if (raw === undefined) return { manifest: null, issues: [{ code: "validation_failed", path: MANIFEST_FILE, message: "missing" }], filename: null, sha256: null, size: 0, bytes: null };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    return { manifest: null, issues: [{ code: "validation_failed", path: MANIFEST_FILE, message: (err as Error).message }], filename: null, sha256: null, size: 0, bytes: null };
  }
  const { manifest, issues: base } = checkManifest(json);
  const issues = manifest ? [...base, ...entryIssues(manifest, (name) => files[name] !== undefined)] : base;
  if (!manifest || issues.length) return { manifest, issues, filename: null, sha256: null, size: 0, bytes: null };
  const bytes = zip(files);
  return { manifest, issues, filename: `${manifest.id}-${manifest.version}.zip`, sha256: sha256(bytes), size: bytes.length, bytes };
}

/** The server code of a module: its `command` harness entry (spec/05 §2), run in the server's sandbox. */
export const serverEntry = (m: ModuleManifest): string | null => m.harness?.find((h) => h.layer === "command")?.entry ?? null;

/** Every harness entry must be a file in the package. */
function entryIssues(m: ModuleManifest, has: (name: string) => boolean): ManifestIssue[] {
  return [
    ...(m.harness ?? [])
      .filter((h) => !has(h.entry))
      .map((h) => ({ code: "validation_failed" as const, path: "harness", message: `entry file ${h.entry} is not in the package` })),
    ...appEntries(m)
      .filter((e) => !has(e))
      .map((e) => ({ code: "validation_failed" as const, path: "interfaces", message: `app entry ${e} is not in the package` })),
  ];
}

/** Reads and checks the manifest of an uploaded package. */
export function readPackage(bytes: Buffer): { manifest: ModuleManifest | null; issues: ManifestIssue[]; files?: Map<string, Buffer> } {
  if (bytes.length > MAX_PACKAGE_BYTES) return { manifest: null, issues: [{ code: "validation_failed", path: "", message: "package is too large" }] };
  let files: Map<string, Buffer>;
  try {
    files = unzip(bytes);
  } catch (err) {
    return { manifest: null, issues: [{ code: "validation_failed", path: "", message: (err as Error).message }] };
  }
  const raw = files.get(MANIFEST_FILE);
  if (!raw) return { manifest: null, issues: [{ code: "validation_failed", path: MANIFEST_FILE, message: "missing" }] };
  try {
    const r = checkManifest(JSON.parse(raw.toString("utf8")));
    if (r.manifest) r.issues.push(...entryIssues(r.manifest, (name) => files.has(name)));
    return { ...r, files };
  } catch (err) {
    return { manifest: null, issues: [{ code: "validation_failed", path: MANIFEST_FILE, message: (err as Error).message }] };
  }
}
