# 5. 記憶與沉澱

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.memory`、`client.promotions`、`client.assets` |
| 伺服器模組 | `memory` |
| 也可經由 | MCP `pactui_search_memory`、`pactui_write_memory`；Harness `ctx.memory`、`ctx.promotion` |
| 不變式 | 記憶永遠帶來源；Project 記憶只經沉澱（人工審核）進入 Team；Team 資產版本不可變 |

## 型別

```ts
type MemoryKind = "decision" | "convention" | "fact" | "summary" | "lesson" | "skill" | "sop";

interface MemoryItem extends Versioned {
  id: MemoryId; scope: ScopeRef; namespace: "shared" | `worker:${WorkerId}`;
  kind: MemoryKind; title: string; body: string /* Markdown ≤32KB */; tags: string[];
  source: { actor: Actor; runId?: RunId; eventId?: EventId; url?: string };
  confidence: "proposed" | "accepted";
  expiresAt?: string; supersedes?: MemoryId; supersededBy?: MemoryId;
}

interface MemorySearchQuery {
  q: string; kind?: MemoryKind[]; tags?: string[]; namespace?: string;
  includeTeam?: boolean /* 預設 true */; includeExpired?: boolean; limit?: number /* 預設 10，上限 50 */;
}
interface MemoryHit { item: MemoryItem; score: number; scopeLevel: "project" | "team" }

type AssetKind = "harness" | "worker_template" | "memory" | "sop";
interface TeamAsset extends Versioned {
  id: string; teamId: TeamId; kind: AssetKind; name: string;
  versions: { version: number; contentRef: string; publishedAt: string; promotedFrom?: { projectId: ProjectId; promotionId: PromotionId } }[];
}

interface Promotion extends Versioned {
  id: PromotionId; fromProjectId: ProjectId;
  candidate: { kind: "memory" | "harness_config" | "worker"; refId: string };
  redactedContent: unknown;
  redactionReport: { rule: "abs_path" | "project_name" | "person_name" | "secret_pattern" | "custom"; matches: string[]; confirmed: boolean }[];
  evidence?: string; targetAssetId?: string;
  status: "proposed" | "approved" | "rejected" | "merged";
  review?: { by: UserId; at: string; comment?: string };
}
```

## 方法

| 方法 | REST | 事件 | 錯誤 |
|------|------|------|------|
| `memory.write(scope, { kind, title, body, tags?, namespace?, expiresAt? })` | `POST /teams/{T}/memory`、`/projects/{P}/memory` | `memory.written` | `forbidden`（非 owner 直接寫 Team） |
| `memory.search(projectId, query)` → `MemoryHit[]` | `GET /projects/{P}/memory/search` | — | |
| `memory.get(id)`、`update(id, patch, opts)` | `GET|PATCH /memory/{id}` | `memory.updated` | |
| `memory.accept(id)`／`expire(id)` | `POST /memory/{id}/accept|expire` | `memory.accepted`／`memory.expired` | |
| `memory.supersede(id, newItem)` | `POST /memory/{id}/supersede` | `memory.written`＋`memory.superseded` | |
| `promotions.propose(projectId, { candidate, targetAssetId?, evidence? })` → `Promotion`（含預覽） | `POST /projects/{P}/promotions` | `promotion.proposed` | |
| `promotions.list(teamId, { status? })` | `GET /teams/{T}/promotions` | — | |
| `promotions.edit(id, { redactedContent?, confirmRules? })` | `PATCH /promotions/{id}` | `promotion.updated` | |
| `promotions.approve(id, { comment? })` | `POST /promotions/{id}/approve` | `promotion.approved`、`promotion.merged`、`asset.version_published`（Team scope） | `redaction_unconfirmed`、`forbidden` |
| `promotions.reject(id, { comment })` | `POST /promotions/{id}/reject` | `promotion.rejected` | |
| `assets.list(teamId, { kind? })`、`get(id)`、`version(id, v)` | `GET …` | — | |

## 實作要點

- **檢索**：MVP 用 SQLite FTS5（`team` 模式的 PostgreSQL 用 `tsvector`）；排序 = 文字相關度 × (accepted ? 1.5 : 1) × 新鮮度衰減。Embedding 是可選欄位，介面保留 `searchMode: "text" | "hybrid"`。
- **scope 過濾在 SQL 層**：查詢條件固定為 `scope IN (當前 Project, 所屬 Team)`，由 `ScopeGuard` 產生，不接受客戶端傳 scope 清單。
- **Worker 記憶**：預設只在該 Worker 的 Run 中檢索 `worker:<id>`；其他人需明確指定 namespace。
- **憑證掃描**：`memory.write` 前跑祕密樣式偵測（API key、私鑰、JWT 等），命中則遮蔽並寫 `memory.secret_redacted` 警告事件。
- **去識別（沉澱）**：規則依序執行：絕對路徑（依 Project workspace 前綴與常見樣式）、Project 名稱、Org 外人名（可設定清單）、祕密樣式、自訂正規表示式。含 `secret_pattern` 命中的規則必須 `confirmed: true` 才能 approve。
- **merge 的交易邊界**：`promotion.approved`（Project scope）與 `asset.version_published`、`promotion.merged`（Team scope）跨兩個 scope；以「先寫 Team 事件、再寫 Project 事件」並以 promotionId 冪等，失敗可重試，不需要分散式交易。
- `promotion.merged` payload 只含 `fromProjectId` 與 promotionId，不含原文。
- 必測：跨 Project 檢索永遠為空；過期與被取代的條目不出現在預設查詢；沉澱後 Team 端讀不到 Project 原文。
