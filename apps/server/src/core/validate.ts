import type { Workspace } from "@pactui/protocol";
import { AppError } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import { isWithinAny, normalizeAbsolute } from "../util/paths.js";

/**
 * F-05 AC-1: a project's workspace must name an environment of the same team and a root inside the
 * environment's allowedRoots (422 otherwise). Returns the workspace with a normalised root.
 */
export async function validateWorkspace(store: ProjectionStore, teamId: string, ws: Workspace): Promise<Workspace> {
  const env = await store.getEnvironment(ws.environmentId);
  if (!env || env.teamId !== teamId) throw new AppError("validation_failed", "environment not found in this team", { field: "environmentId" });
  const root = normalizeAbsolute(ws.rootPath);
  if (!root) throw new AppError("validation_failed", "rootPath must be absolute", { field: "rootPath" });
  if (!isWithinAny(root, env.allowedRoots)) {
    throw new AppError("validation_failed", "rootPath is outside the environment's allowed roots", { field: "rootPath", allowedRoots: env.allowedRoots });
  }
  return { ...ws, rootPath: root };
}
