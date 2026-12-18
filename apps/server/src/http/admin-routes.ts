import type { FastifyInstance } from "fastify";
import { AdminCreateUserRequest, AdminResetPasswordRequest, AdminUpdateUserRequest, UpdateAdminSettingsRequest } from "@pactui/protocol";
import type { AdminServices } from "../core/admin-services.js";
import { parseInput, requireUser } from "./util.js";

/** Admin console REST routes (root only), mirroring the admin* entries of ENDPOINTS in @pactui/protocol. */
export function registerAdminRoutes(app: FastifyInstance, admin: AdminServices) {
  app.get("/admin/overview", async (req) => admin.overview(requireUser(req)));

  app.get("/admin/users", async (req) => ({ items: await admin.listUsers(requireUser(req)) }));

  app.post("/admin/users", async (req, reply) => {
    const user = await admin.createUser(requireUser(req), parseInput(AdminCreateUserRequest, req.body));
    return reply.code(201).send(user);
  });

  app.patch<{ Params: { userId: string } }>("/admin/users/:userId", async (req) =>
    admin.updateUser(requireUser(req), req.params.userId, parseInput(AdminUpdateUserRequest, req.body)),
  );

  app.post<{ Params: { userId: string } }>("/admin/users/:userId/password", async (req) =>
    admin.resetPassword(requireUser(req), req.params.userId, parseInput(AdminResetPasswordRequest, req.body)),
  );

  app.post<{ Params: { userId: string } }>("/admin/users/:userId/revoke-sessions", async (req) => admin.revokeSessions(requireUser(req), req.params.userId));

  app.get("/admin/workspaces", async (req) => ({ items: await admin.listWorkspaces(requireUser(req)) }));

  app.get("/admin/settings", async (req) => admin.getSettings(requireUser(req)));

  app.patch("/admin/settings", async (req) => admin.updateSettings(requireUser(req), parseInput(UpdateAdminSettingsRequest, req.body)));
}
