# Server SPI（`@pactui/server-spi`）

伺服器內部的可替換介面，用來支援三種部署模式（[D-0011](../decisions/0011-deployment-profiles.md)）。不對外網路暴露，但屬於正式擴充點。

## 1. Auth Provider

```ts
interface AuthProvider {
  kind: string;                                    // "local" | "oidc" | "ldap" | 自訂
  configure(config: unknown): Promise<void>;
  startLogin?(req: LoginStart): Promise<{ redirectUrl: string }>;      // 導向式（OIDC）
  completeLogin(req: LoginCallback | { email: string; password: string }): Promise<{ externalId: string; email: string; displayName: string }>;
}
```

- 內建：`local`（P0）、`oidc`（P1）、`ldap`（P2）。
- 帳號對應規則（email → User）在 `identity` 模組，不在 provider 內。

## 2. Storage

```ts
interface EventStore {
  append(scope: ScopeRef, events: NewEvent[], expectedSeq: number | "any"): Promise<PactEvent[]>;
  read(scope: ScopeRef, afterSeq: number, limit: number, types?: string[]): Promise<PactEvent[]>;
  readAll(afterGlobalPosition: bigint, limit: number): AsyncIterable<PactEvent>;   // 投影重建
  transaction<T>(fn: (tx: StoreTx) => Promise<T>): Promise<T>;                     // 事件＋同步投影＋outbox
}

interface BlobStore {
  put(content: ReadableStream, meta: { mimeType: string }): Promise<{ ref: string; sha256: string; size: number }>;
  get(ref: string): Promise<ReadableStream>;
  delete(ref: string): Promise<void>;
}

interface SearchIndex {
  upsert(doc: { id: string; scope: ScopeRef; namespace: string; text: string; fields: Record<string, unknown> }): Promise<void>;
  query(q: { text: string; scopes: ScopeRef[]; namespace?: string; filters?: Record<string, unknown>; limit: number }): Promise<{ id: string; score: number }[]>;
}
```

| 實作 | `solo` | `team` | `hosted` |
|------|--------|--------|----------|
| EventStore | SQLite | SQLite／PostgreSQL | PostgreSQL |
| BlobStore | 本機 volume | volume／S3 | S3 |
| SearchIndex | SQLite FTS5 | FTS5／PostgreSQL tsvector | PostgreSQL 或外部搜尋 |

## 實作要點

- 所有模組只依賴介面；依 `PACTUI_PROFILE` 與設定在啟動時組裝。
- 兩種 EventStore 實作共用一套合約測試（同一組測試跑兩次）。
- `SearchIndex.query` 的 `scopes` 由 `ScopeGuard` 產生，實作不得放寬。
