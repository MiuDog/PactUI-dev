import {
  AdminCreateUserRequest,
  AdminResetPasswordRequest,
  AdminUpdateUserRequest,
  UpdateAdminSettingsRequest,
  type Actor,
  type AdminOverview,
  type AdminSettings,
  type AdminUser,
  type AdminWorkspace,
  type Org,
  type User,
} from "@pactui/protocol";
import type { z } from "zod";
import { hashPassword } from "../auth/auth.js";
import type { ServerConfig } from "../config.js";
import { AppError, forbidden, notFound } from "../errors.js";
import type { Core } from "./core.js";
import type { Services } from "./services.js";

/** Reads the server controls out of org settings, with their defaults. */
export function adminSettingsOf(org: Org): AdminSettings {
  return {
    registrationOpen: org.settings.registrationOpen !== false,
    registrationCreatesWorkspace: org.settings.registrationCreatesWorkspace !== false,
  };
}

/** Only the root account may use the admin console; everyone else gets 403. */
export function requireRoot(user: User): void {
  if (user.orgRole !== "root") throw forbidden("admin console is for the root account only");
}

/**
 * Admin console (root only): every account in the org, workspaces at a glance, and server controls.
 * Every change is an org-scope event; password hashes stay in credentials.
 */
export class AdminServices {
  private readonly startedAt = new Date().toISOString();

  constructor(
    private readonly core: Core,
    private readonly svc: Services,
    private readonly config: Pick<ServerConfig, "version" | "profile">,
  ) {}

  private get store() {
    return this.core.storage.projections;
  }

  private async org(root: User): Promise<Org> {
    const org = await this.store.getOrg(root.orgId);
    if (!org) throw notFound("org");
    return org;
  }

  private async view(user: User): Promise<AdminUser> {
    const [workspaces, sessions] = await Promise.all([
      this.store.listWorkspacesForUser(user.id, { limit: 200 }),
      this.core.storage.auth.listTokens(user.id, "session"),
    ]);
    const now = Date.now();
    const live = sessions.filter((t) => !t.revokedAt && (!t.expiresAt || Date.parse(t.expiresAt) > now));
    const lastSeenAt = sessions.map((t) => t.lastUsedAt).filter((v): v is string => !!v).sort().at(-1) ?? null;
    return { ...user, status: user.status ?? "active", workspaceCount: workspaces.items.length, activeSessions: live.length, lastSeenAt };
  }

  private async target(root: User, userId: string): Promise<User> {
    const user = await this.store.getUser(userId);
    if (!user || user.orgId !== root.orgId) throw notFound("user");
    return user;
  }

  async overview(root: User): Promise<AdminOverview> {
    requireRoot(root);
    const org = await this.org(root);
    const users = await this.store.listUsers(org.id);
    const workspaces = (await this.store.listAllWorkspaces()).filter((w) => w.orgId === org.id);
    let projects = 0;
    for (const w of workspaces) projects += (await this.store.listProjects(w.id, { limit: 200 })).items.length;
    const disabled = users.filter((u) => u.status === "disabled").length;
    return {
      org,
      server: { version: this.config.version, profile: this.config.profile, startedAt: this.startedAt },
      counts: { users: users.length, activeUsers: users.length - disabled, disabledUsers: disabled, workspaces: workspaces.length, projects },
      settings: adminSettingsOf(org),
    };
  }

  async listUsers(root: User): Promise<AdminUser[]> {
    requireRoot(root);
    const users = await this.store.listUsers(root.orgId);
    return Promise.all(users.map((u) => this.view(u)));
  }

  async createUser(root: User, input: AdminCreateUserRequest): Promise<AdminUser> {
    requireRoot(root);
    const req = AdminCreateUserRequest.parse(input);
    const user = await this.svc.registerUser(root, { email: req.email, displayName: req.displayName, password: req.password, orgRole: req.orgRole });
    if (req.createWorkspace) await this.svc.createWorkspace(user, { name: `${user.displayName} 的工作空間` });
    return this.view(user);
  }

  async updateUser(root: User, userId: string, input: z.input<typeof AdminUpdateUserRequest>): Promise<AdminUser> {
    requireRoot(root);
    const req = AdminUpdateUserRequest.parse(input);
    const user = await this.target(root, userId);
    if (user.orgRole === "root" && (req.orgRole !== undefined || req.status === "disabled")) {
      throw forbidden("the root account's role and status cannot be changed here");
    }
    const actor: Actor = { kind: "user", id: root.id };
    const scope = { kind: "org", id: root.orgId } as const;
    const { result } = await this.core.execute(actor, async (ctx) => {
      if (req.displayName !== undefined && req.displayName !== user.displayName) {
        await ctx.emit(scope, "user.profile_changed", { userId: user.id, displayName: req.displayName });
      }
      if (req.orgRole !== undefined && req.orgRole !== user.orgRole) {
        if (user.orgRole === "owner" && req.orgRole !== "owner") {
          const owners = (await ctx.tx.projections.listUsers(root.orgId)).filter((u) => u.orgRole === "owner" && u.status !== "disabled");
          if (owners.length <= 1) throw new AppError("validation_failed", "the org needs at least one active owner", { field: "orgRole" });
        }
        await ctx.emit(scope, "user.role_changed", { userId: user.id, from: user.orgRole, to: req.orgRole });
      }
      const current = user.status ?? "active";
      if (req.status !== undefined && req.status !== current) {
        if (req.status === "disabled") {
          if (user.orgRole === "owner") {
            const owners = (await ctx.tx.projections.listUsers(root.orgId)).filter((u) => u.orgRole === "owner" && u.status !== "disabled");
            if (owners.length <= 1) throw new AppError("validation_failed", "the last active owner cannot be disabled", { field: "status" });
          }
          await ctx.emit(scope, "user.disabled", { userId: user.id });
          await ctx.tx.auth.revokeUserTokens(user.id, new Date().toISOString());
        } else {
          await ctx.emit(scope, "user.enabled", { userId: user.id });
        }
      }
      return ctx.tx.projections.getUser(user.id);
    });
    return this.view(result ?? user);
  }

  async resetPassword(root: User, userId: string, input: z.input<typeof AdminResetPasswordRequest>): Promise<AdminUser> {
    requireRoot(root);
    const req = AdminResetPasswordRequest.parse(input);
    const user = await this.target(root, userId);
    const hash = await hashPassword(req.password);
    const { result } = await this.core.execute({ kind: "user", id: root.id }, async (ctx) => {
      await ctx.tx.auth.setPasswordHash(user.id, hash);
      await ctx.emit({ kind: "org", id: root.orgId }, "user.password_reset", { userId: user.id });
      // Everyone signed in with the old password is signed out (root keeps the session it is using).
      if (user.id !== root.id) await ctx.tx.auth.revokeUserTokens(user.id, new Date().toISOString());
      return ctx.tx.projections.getUser(user.id);
    });
    return this.view(result ?? user);
  }

  async revokeSessions(root: User, userId: string): Promise<AdminUser> {
    requireRoot(root);
    const user = await this.target(root, userId);
    if (user.id === root.id) throw new AppError("validation_failed", "use sign out for your own session");
    await this.core.storage.transaction((tx) => tx.auth.revokeUserTokens(user.id, new Date().toISOString()));
    return this.view(user);
  }

  async listWorkspaces(root: User): Promise<AdminWorkspace[]> {
    requireRoot(root);
    const users = new Map((await this.store.listUsers(root.orgId)).map((u) => [u.id, u]));
    const workspaces = (await this.store.listAllWorkspaces()).filter((w) => w.orgId === root.orgId);
    return Promise.all(
      workspaces.map(async (w) => ({
        id: w.id,
        name: w.name,
        status: w.status,
        memberCount: w.members.length,
        projectCount: (await this.store.listProjects(w.id, { limit: 200 })).items.length,
        owners: w.members
          .filter((m) => m.role === "owner")
          .map((m) => users.get(m.userId))
          .filter((u): u is User => !!u)
          .map((u) => ({ id: u.id, displayName: u.displayName, email: u.email })),
        createdAt: w.createdAt,
      })),
    );
  }

  async getSettings(root: User): Promise<AdminSettings> {
    requireRoot(root);
    return adminSettingsOf(await this.org(root));
  }

  async updateSettings(root: User, input: z.input<typeof UpdateAdminSettingsRequest>): Promise<AdminSettings> {
    requireRoot(root);
    const patch = UpdateAdminSettingsRequest.parse(input);
    const org = await this.org(root);
    const changed = Object.fromEntries(Object.entries(patch).filter(([k, v]) => v !== undefined && adminSettingsOf(org)[k as keyof AdminSettings] !== v));
    if (Object.keys(changed).length === 0) return adminSettingsOf(org);
    await this.core.execute({ kind: "user", id: root.id }, (ctx) => ctx.emit({ kind: "org", id: org.id }, "org.settings_changed", { settings: changed }));
    return adminSettingsOf(await this.org(root));
  }
}

