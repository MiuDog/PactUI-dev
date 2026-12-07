# 6. 執行資源：Agent 來源、Harness 套件、Runner、執行環境

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.agentSources`、`client.harnesses`、`client.runners`、`client.environments` |
| 伺服器模組 | `resources`（狀態）、`runner-hub`（Runner 連線） |
| 權限 | 讀取：Team 成員；新增 agent 來源與 harness：owner、member；Runner 與環境：Org admin 或 Team owner |

## 型別

```ts
type AgentSource =
  | { id: AgentSourceId; teamId: TeamId; kind: "acp"; name: string;
      config: { command: string; args: string[]; env: Record<string, string | { secretRef: string }>; registryId?: string } }
  | { id: AgentSourceId; teamId: TeamId; kind: "ollama"; name: string;
      config: { baseUrl?: string; environmentId?: EnvironmentId; model: string; options?: { num_ctx?: number; temperature?: number } } };

interface AgentSourceStatus { available: boolean; reason?: "runner_offline" | "command_not_found" | "model_missing" | "model_no_tools" | "auth_required"; checkedAt: string }

interface HarnessPackage { id: HarnessId; version: number; manifest: HarnessManifest; teamId: TeamId; publishedAt: string; publishedBy: UserId }
// HarnessManifest 見 harness.md §2

interface Runner extends Versioned {
  id: RunnerId; orgId: OrgId; kind: "host" | "remote"; name: string;
  os: string; arch: string; version: string; status: "online" | "offline" | "revoked"; ephemeral: boolean; lastSeenAt: string;
}

interface ExecutionEnvironment extends Versioned {
  id: EnvironmentId; orgId: OrgId; teamIds: TeamId[] /* 可用的 Team */; name: string;
  kind: "local" | "ssh" | "runner"; runnerId: RunnerId;
  config: { hostAlias?: string };                 // ssh 只存 alias
  allowedRoots: string[];
  capabilities: { os?: string; agents: { command: string; version?: string }[]; gpu?: { name: string; memoryMb: number }[]; ollama?: { url: string; models: string[] } };
  status: "available" | "unavailable" | "checking"; statusReason?: string;
}
```

## 方法

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `agentSources.create(teamId, source)` | `POST /teams/{T}/agent-sources` | `agent_source.created` | `validation_failed` |
| `agentSources.list(teamId)` → `(AgentSource & { status })[]` | `GET …` | — | |
| `agentSources.check(id, { environmentId? })` | `POST /agent-sources/{id}/check` | `agent_source.checked` | |
| `agentSources.update(id, patch)`／`remove(id)` | `PATCH|DELETE …` | `agent_source.updated|removed` | `validation_failed`（仍被 Worker 綁定） |
| `harnesses.upload(teamId, zip)` | `POST /teams/{T}/harnesses` | `harness.version_published` | `validation_failed`（manifest）、`conflict`（版本已存在） |
| `harnesses.list(teamId)`、`get(id, version)` | `GET …` | — | |
| `runners.createPairingCode(teamOrOrg, { kind })` → `{ code, expiresAt }` | `POST /teams/{T}/runners/pairing-codes` | — | |
| `runners.list()`、`get(id)` | `GET /runners` | — | |
| `runners.revoke(id)` | `POST /runners/{id}/revoke` | `runner.revoked` | |
| `environments.create({ name, kind, runnerId, config, teamIds })` | `POST /environments` | `environment.created` | `validation_failed`（ssh alias 不在 Runner 回報清單） |
| `environments.list({ teamId? })`、`get(id)` | `GET …` | — | |
| `environments.check(id)` | `POST /environments/{id}/check` | `environment.checked` | `runner_offline` |
| `environments.remove(id)` | `DELETE /environments/{id}` | `environment.removed` | `validation_failed`（仍有 Project 綁定） |

## 實作要點

- **`local` 環境自動建立**：Host Runner 第一次 `hello` 時建立；`ssh` 環境只能從 Runner `hello` 回報的 alias 清單中選，伺服器不能新增設定檔外的主機。
- **可用性快取**：`AgentSourceStatus` 與環境 `capabilities` 快取 60 秒；`check` 強制刷新。Runner 離線時所有依附它的環境立即 `unavailable`。
- **Harness 上傳驗證**：zip 大小上限 10 MB；解壓防路徑穿越；manifest 以 JSON Schema 驗證；`entry` 檔必須存在；`specVersion` 不支援直接拒絕。
- **祕密**：agent 來源 `env` 中的祕密以 `{ secretRef }` 存；`list` 回傳時遮蔽。實際值只在 `agent.spawn` 時由伺服器解密並送給 Runner，Runner 不落地保存。
- **Ollama 位址解析**：`environmentId` 優先（經 Runner `port.forward`），否則 `baseUrl`，再否則 `http://host.docker.internal:11434`。
- 必測：設定檔外的 ssh alias 被拒；Runner 撤銷後環境立即不可用；harness zip 路徑穿越被拒。
