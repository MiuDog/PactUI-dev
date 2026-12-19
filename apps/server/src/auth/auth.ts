import { createHash, randomBytes } from "node:crypto";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { newId, type User } from "@pactui/protocol";
import type { AccessTokenRecord, Storage, StorageTx } from "../storage/types.js";

/** Session tokens live 7 days, sliding (spec/07 §3). */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Only rewrite expiry when at least this much time has passed, to avoid a write per request. */
const SLIDE_GRANULARITY_MS = 60 * 60 * 1000;

// Argon2id with OWASP-recommended parameters (m=19 MiB, t=2, p=1). Algorithm 2 = Argon2id.
const ARGON_OPTS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return argonHash(password, ARGON_OPTS);
}

let dummyHash: Promise<string> | null = null;

/** Verifies a password; with `hash === null` burns equivalent time to avoid user enumeration. */
export async function verifyPassword(hash: string | null, password: string): Promise<boolean> {
  if (hash === null) {
    dummyHash ??= hashPassword("pactui-dummy-password");
    await argonVerify(await dummyHash, password).catch(() => false);
    return false;
  }
  return argonVerify(hash, password).catch(() => false);
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a session token; only its SHA-256 hash is stored. Returns the plaintext once. */
export async function issueSessionToken(tx: StorageTx, userId: string, now = new Date()): Promise<string> {
  const token = `pact_s_${randomBytes(32).toString("base64url")}`;
  await tx.auth.insertToken({
    id: newId("token"),
    tokenHash: hashToken(token),
    userId,
    kind: "session",
    name: null,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
    lastUsedAt: now.toISOString(),
    revokedAt: null,
  });
  return token;
}

/** Personal access token (F-03 AC-6): fixed expiry (or none), revocable. Returns the plaintext once. */
export async function issuePersonalToken(tx: StorageTx, userId: string, name: string, expiresAt: string | null, now = new Date()): Promise<{ token: string; record: AccessTokenRecord }> {
  const token = `pact_p_${randomBytes(32).toString("base64url")}`;
  const record: AccessTokenRecord = {
    id: newId("token"),
    userId,
    kind: "personal",
    name,
    createdAt: now.toISOString(),
    expiresAt,
    lastUsedAt: null,
    revokedAt: null,
  };
  await tx.auth.insertToken({ ...record, tokenHash: hashToken(token) });
  return { token, record };
}

export interface Principal {
  user: User;
  token: AccessTokenRecord;
}

/** Resolves a bearer token to its user; null if unknown, revoked, or expired. Slides session expiry. */
export async function authenticate(storage: Storage, token: string, now = new Date()): Promise<Principal | null> {
  const rec = await storage.auth.findTokenByHash(hashToken(token));
  if (!rec || rec.revokedAt) return null;
  if (rec.expiresAt && Date.parse(rec.expiresAt) <= now.getTime()) return null;
  const user = await storage.projections.getUser(rec.userId);
  if (!user || user.status === "disabled") return null;
  const last = rec.lastUsedAt ? Date.parse(rec.lastUsedAt) : 0;
  if (now.getTime() - last > SLIDE_GRANULARITY_MS) {
    const expiresAt = rec.kind === "session" ? new Date(now.getTime() + SESSION_TTL_MS).toISOString() : rec.expiresAt;
    await storage.transaction((tx) => tx.auth.touchToken(rec.id, now.toISOString(), expiresAt));
    rec.lastUsedAt = now.toISOString();
    rec.expiresAt = expiresAt;
  }
  return { user, token: rec };
}
