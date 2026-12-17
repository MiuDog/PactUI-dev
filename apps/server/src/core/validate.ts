import type { Workdir } from "@pactui/protocol";
import { AppError } from "../errors.js";
import type { ProjectionStore } from "../storage/types.js";
import { isWithinAny, normalizeAbsolute } from "../util/paths.js";

/**
 * F-05 AC-1: a project's workdir must name an environment of the same workspace and a root inside the
 * environment's allowedRoots. Returns the workdir with its rootPath normalised.
 */
export async function validateWorkdir(store: ProjectionStore, workspaceId: string, wd: Workdir): Promise<Workdir> {
  const env = await store.getEnvironment(wd.environmentId);
  if (!env || env.workspaceId !== workspaceId) throw new AppError("validation_failed", "environment not found in this workspace", { field: "environmentId" });
  const root = normalizeAbsolute(wd.rootPath);
  if (!root) throw new AppError("validation_failed", "rootPath must be absolute", { field: "rootPath" });
  if (!isWithinAny(root, env.allowedRoots)) throw new AppError("validation_failed", "rootPath is outside the environment's allowed roots", { field: "rootPath" });
  return { ...wd, rootPath: root };
}
