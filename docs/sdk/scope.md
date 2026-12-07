# 2. Scope：Team 與 Project

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.teams`、`client.projects` |
| 伺服器模組 | `scope` |
| 權限 | 見 [spec/07 權限矩陣](../spec/07-nfr-security.md#2-權限矩陣) |
| 核心不變式 | Project 之間沒有橫向通道；Team → Project 只有繼承（讀），Project → Team 只有沉澱（經審核） |

## 型別

```ts
type TeamRole = "owner" | "maintainer" | "member" | "viewer";
type ProjectRole = "lead" | "contributor" | "viewer";

interface Team extends Versioned {
  id: TeamId; orgId: OrgId; name: string;
  members: { userId: UserId; role: TeamRole; supervisor?: { mode: "observe" | "manage"; expiresAt?: string } }[];
  settings: { defaultHarness?: { id: HarnessId; version: number }; defaultAgentSourceId?: AgentSourceId; memoryRetentionDays?: number };
}

interface Workspace { environmentId: EnvironmentId; rootPath: string; mode: "directory" | "worktree"; branch?: string }

interface Project extends Versioned {
  id: ProjectId; teamId: TeamId; name: string; goal: string /* Markdown */;
  status: "active" | "archived";
  workspace?: Workspace;
  inherited: { assetId: string; version: number }[];
  overrides: Record<string, unknown>;
  toolPolicy: ToolPolicy;
  credentialMap: { name: string; secretRef: string }[];
  members?: { userId: UserId; role: ProjectRole }[];
}

interface ToolPolicy {
  autoAllow: { toolKind: string; pathGlob?: string }[];   // 例如 { toolKind: "read" }
  alwaysAsk: { toolKind: string }[];
  mcpServers: { name: string; url: string }[];            // 額外允許傳給 agent 的 MCP server
}
```

## 方法

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `teams.create({ name })` | `POST /teams` | `team.created`、`team.member_added` | |
| `teams.list()`、`teams.get(id)` | `GET /teams[/{T}]` | — | `not_found` |
| `teams.update(id, patch, opts)` | `PATCH /teams/{T}` | `team.renamed`／`team.settings_changed` | `conflict` |
| `teams.addMember(id, { userId, role })` | `POST /teams/{T}/members` | `team.member_added` | |
| `teams.setMemberRole(id, userId, role)` | `PATCH /teams/{T}/members/{u}` | `team.member_role_changed` | `validation_failed`（最後一位 owner） |
| `teams.removeMember(id, userId)` | `DELETE …` | `team.member_removed` | 同上 |
| `teams.supervise(id, { mode, expiresAt? })`／`teams.leaveSupervision(id)` | `POST|DELETE /teams/{T}/supervise` | `team.supervisor_joined`／`team.supervisor_left` | `forbidden`（非 Org admin／auditor；auditor 只能 observe） |
| `projects.create(teamId, { name, goal, workspace?, inherit? })` | `POST /teams/{T}/projects` | `project.created`（＋`project.asset_inherited`×n、`project.workspace_bound`） | `validation_failed`（路徑不在 allowedRoots） |
| `projects.list(teamId, { status? })` | `GET /teams/{T}/projects` | — | |
| `projects.get(id)` | `GET /projects/{P}` | — | |
| `projects.update(id, patch, opts)` | `PATCH /projects/{P}` | `project.updated` | `project_archived` |
| `projects.archive(id)`／`reopen(id)` | `POST /projects/{P}/archive|reopen` | `project.archived`／`project.reopened` | `invalid_transition` |
| `projects.bindWorkspace(id, ws)` | `PUT /projects/{P}/workspace` | `project.workspace_bound` | `environment_unavailable`、`validation_failed` |
| `projects.inherit(id, { assetId, version })` | `POST /projects/{P}/inherit` | `project.asset_inherited` | |
| `projects.upgrade(id, { assetId, toVersion })` | `POST /projects/{P}/upgrade` | `project.asset_upgraded` | `validation_failed`（降版） |
| `projects.setMembers(id, members)` | `PUT /projects/{P}/members` | `project.member_set` | `forbidden` |
| `projects.setToolPolicy(id, policy)` | `PUT /projects/{P}/tool-policy` | `project.updated` | `forbidden`（非 owner） |

## 實作要點

- **隔離檢查集中在一處**：所有讀取都經 `ScopeGuard.assertReadable(actor, scope)`；Run token 的 actor 只可讀自己的 Project 與所屬 Team（唯讀）。禁止在個別查詢中自行拼 scope 條件。
- `bindWorkspace` 流程：驗證 `rootPath` 在環境 `allowedRoots` 內 → 送 Runner `workspace.prepare` → 成功才寫事件；Runner 失敗不寫事件（避免投影與實況不一致）。
- `worktree` 模式的分支名稱預設 `pactui/<projectId 後 8 碼>`；Project 封存時**不**刪除 worktree（使用者資料）。
- 繼承只記錄版本參照，不複製內容；讀取時以 `(assetId, version)` 解析，因此 Team 資產版本必須不可變。
- 封存的 Project：所有寫入在應用服務層拒絕，包含閘道與 MCP 的寫入。
- **有效權限計算**集中在 `PermissionResolver`：Org 角色 ∪ Team 角色（含 supervisor）∩ Project 角色；結果以 `(userId, scope)` 快取，任何角色事件使快取失效（[spec/07 §2.3](../spec/07-nfr-security.md#23-規則)）。
- supervisor 的寫入在應用服務層自動加上 `actor.via = "supervisor"`。
- 必測：兩個 Project 同 repo 不同 worktree 的檔案隔離；以 Project A 的 Run token 枚舉 B 的所有端點皆為 404。
