import { ulid } from "ulid";
import { z } from "zod";

/** ID 前綴（spec/02 §2）。 */
export const ID_PREFIX = {
  org: "org",
  user: "usr",
  /** Legacy prefix of workspaces created before M2.5 (spec/09 §9.1); new workspaces use `wsp`. */
  team: "team",
  workspace: "wsp",
  project: "prj",
  worker: "wkr",
  task: "tsk",
  run: "run",
  session: "ses",
  decision: "dec",
  memory: "mem",
  artifact: "art",
  harness: "hrn",
  promotion: "prm",
  agentSource: "src",
  event: "evt",
  message: "msg",
  token: "tok",
  environment: "env",
  runner: "rnr",
  theme: "thm",
  lease: "lse",
  collabDoc: "doc",
  record: "rec",
  request: "req",
  // M2.5 (spec/09 §7.1)
  llmEndpoint: "llm",
  moduleInstallation: "mdi",
  moduleAttachment: "mda",
  workspaceInterface: "wif",
  workspaceTemplate: "wtp",
  dispatch: "dsp",
} as const;

export type IdKind = keyof typeof ID_PREFIX;
type Prefix<K extends IdKind> = (typeof ID_PREFIX)[K];
export type Id<K extends IdKind> = K extends "workspace" | "team" ? `wsp_${string}` | `team_${string}` : `${Prefix<K>}_${string}`;

export type OrgId = Id<"org">;
export type UserId = Id<"user">;
export type WorkspaceId = Id<"workspace">;
/** @deprecated Teams became workspaces in M2.5 (W1-A). */
export type TeamId = WorkspaceId;
export type ProjectId = Id<"project">;
export type WorkerId = Id<"worker">;
export type TaskId = Id<"task">;
export type EventId = Id<"event">;
export type TokenId = Id<"token">;
export type RequestId = Id<"request">;

const ULID_RE = "[0-9A-HJKMNP-TV-Z]{26}";

/** Prefixes accepted for a kind: workspace ids keep the legacy `team_` prefix (spec/09 §9.1). */
function prefixPattern(kind: IdKind): string {
  if (kind === "workspace" || kind === "team") return "(?:wsp|team)";
  return ID_PREFIX[kind];
}

export function newId<K extends IdKind>(kind: K, now?: number): Id<K> {
  return `${ID_PREFIX[kind]}_${ulid(now)}` as Id<K>;
}

export function isId<K extends IdKind>(kind: K, value: unknown): value is Id<K> {
  return typeof value === "string" && new RegExp(`^${prefixPattern(kind)}_${ULID_RE}$`).test(value);
}

/** zod schema for an ID of the given kind. */
export function idSchema<K extends IdKind>(kind: K) {
  return z
    .string()
    .regex(new RegExp(`^${prefixPattern(kind)}_${ULID_RE}$`), `expected ${ID_PREFIX[kind]}_<ULID>`)
    .transform((s) => s as Id<K>);
}
