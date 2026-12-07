# 1. 身分與驗證

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.auth`、`client.orgs` |
| 呼叫者 | Web UI、CLI、SDK 使用者 |
| 伺服器模組 | `identity` |
| 權限 | 登入不需 token；Org 管理需 Org `owner`／`admin`；稽核讀取另允許 `auditor`（[spec/07 §2.1](../spec/07-nfr-security.md#21-org-層)） |

## 型別

```ts
interface User extends Versioned { id: UserId; email: string; displayName: string; orgId: OrgId }

interface Org extends Versioned {
  id: OrgId; name: string;
  edition: "personal" | "team";
  members: { userId: UserId; role: "owner" | "admin" | "auditor" | "member" }[];
  settings: { defaultThemeId?: ThemeId; allowedPlugins: PluginId[]; remoteRunners: { enabled: boolean; publicUrl?: string } };
}

interface AccessToken { id: string; name: string; scopes: TokenScope[]; expiresAt: string; lastUsedAt?: string }
type TokenScope = "read" | "write" | `project:${ProjectId}` | "runner";

type AuthProviderConfig =
  | { kind: "local" }
  | { kind: "oidc"; issuer: string; clientId: string; clientSecretRef: string; allowedDomains?: string[] }
  | { kind: "ldap"; url: string; bindDnRef: string; baseDn: string };
```

## 方法

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `auth.setup({ email, password, displayName, orgName? })` | `POST /setup` | `org.created`、`user.created` | `conflict`（已設定過） |
| `auth.login({ email, password })` → `{ token, user }` | `POST /auth/login` | — | `unauthenticated` |
| `auth.loginWithOidc(provider)` → 導向 URL | `GET /auth/oidc/{provider}/start` | — | `invalid_request` |
| `auth.me()` → `User & { teams }` | `GET /me` | — | |
| `auth.createToken({ name, scopes, expiresAt })` → `{ token, info }` | `POST /tokens` | `token.created` | `validation_failed`（超過 1 年） |
| `auth.listTokens()` | `GET /tokens` | — | |
| `auth.revokeToken(id)` | `DELETE /tokens/{id}` | `token.revoked` | |
| `auth.createSessionToken(projectId, { name, expiresAt? })` → `{ token, runId }` | `POST /projects/{P}/session-tokens` | `token.created`、`run.created`（`origin: external_session`） | `validation_failed`（超過 30 天）、`forbidden` |
| `orgs.get()` | `GET /org` | — | |
| `orgs.update(patch)` | `PATCH /org` | `org.updated` | `forbidden` |
| `orgs.addMember({ email, role })` | `POST /org/members` | `org.member_added` | |
| `orgs.setAuthProviders(configs)` | `PUT /org/auth-providers` | `org.auth_providers_changed` | `validation_failed` |
| `orgs.upgradeToTeam()` | `POST /org/upgrade` | `org.edition_changed` | `invalid_transition`（已是 team） |
| `orgs.audit({ userId?, teamId?, types?, from?, to? })` → `Page<PactEvent>` | `GET /org/audit` | — | `forbidden`（非 owner／admin／auditor） |

`createToken` 的明文 token **只回傳一次**。

## 實作要點

- 密碼 Argon2id；token 以隨機 32 bytes 產生，資料庫只存 SHA-256；比對用常數時間。
- `solo` profile：`setup` 自動建立預設 Org，`orgs.*` 在 UI 隱藏但 API 仍存在。
- OIDC 回呼時以 email 對應既有使用者；`allowedDomains` 不符拒絕。新使用者自動加入 Org 為 `member`。
- Session token 滑動 7 天；個人 token 不滑動。
- Run token 與 Runner token 不經這裡建立（分別由 `execution` 與 `resources` 模組發行），但驗證邏輯共用 `identity` 的 token 驗證器。
- 必測：最後一位 Org admin 不可降級；撤銷後下一請求 401；`setup` 只能執行一次（並發兩次只有一個成功）。
