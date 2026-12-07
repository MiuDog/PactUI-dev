# 7. 事件與即時

## 邊界

| 項目 | 內容 |
|------|------|
| 命名空間 | `client.events`、`client.realtime` |
| 伺服器模組 | `eventstore` |
| 傳輸 | REST（查詢、匯出）＋WebSocket `/ws`（訂閱） |
| 權限 | 依 scope 讀取權；viewer 可讀 |

## 型別

```ts
interface EventQuery { afterSeq?: number; types?: string[] /* 支援 "task.*" */; limit?: number /* ≤1000 */ }

interface Subscription {
  readonly id: string;
  [Symbol.asyncIterator](): AsyncIterator<RealtimeItem>;
  close(): void;
}

type RealtimeItem =
  | { op: "event"; event: PactEvent }
  | { op: "chunk"; runId: RunId; sessionId: SessionId; kind: "message" | "thought"; text: string }
  | { op: "resync_required"; reason: string };

interface ExportJob { id: string; status: "running" | "done" | "failed"; downloadUrl?: string }
```

## 方法

| 方法 | 傳輸 | 說明 | 錯誤 |
|------|------|------|------|
| `events.list(scope, query)` → `Page<PactEvent>` | `GET /scopes/{kind}/{id}/events` | 原始事件 | `not_found` |
| `events.export(scope)` → `ExportJob` | `POST /scopes/{kind}/{id}/export` | JSONL，背景工作 | |
| `events.exportStatus(jobId)` | `GET /exports/{id}` | | |
| `realtime.subscribe(scope, { afterSeq?, types? })` → `Subscription` | WS `subscribe` | 先補送 `afterSeq` 之後的事件，再推即時事件 | `forbidden` |
| `realtime.onConnectionChange(cb)` | — | `connecting` / `open` / `closed` | |

WebSocket 訊息格式見 [spec/03 §3](../spec/03-api.md#3-websocket-即時訂閱)。SDK 自動處理：斷線重連（指數退避 1–30 秒）、以最後收到的 `seq` 續傳、`resync_required` 時丟出讓呼叫端重新取投影。

```ts
const sub = client.realtime.subscribe({ kind: "project", id: projectId }, { types: ["task.*", "decision.*"] });
for await (const item of sub) {
  if (item.op === "event" && item.event.type === "decision.requested") notify(item.event);
}
```

## 實作要點

- **寫入路徑**：`append(scope, events[], expectedSeq)` 在單一交易中寫事件＋更新同步投影＋寫 outbox；交易提交後由 outbox 推送給訂閱者，確保「推送的一定已持久化」。
- **投影分兩類**：同步投影（Task、Run 狀態等強一致讀取）在同一交易更新；非同步投影（搜尋索引、統計）由背景訂閱者更新，可延遲。
- **seq 指派**：SQLite 以 `BEGIN IMMEDIATE` 序列化每個寫入；PostgreSQL 以 scope 列鎖（`SELECT … FOR UPDATE`）指派。
- **訂閱權限**：訂閱時檢查一次，之後監聽 `team.member_removed` 等事件，失權時主動關閉訂閱。
- **重建**：`rebuildProjections(scope?)` 依序重放事件；投影 reducer 必須是純函式、與時間無關（時間一律取事件的 `occurredAt`）。
- **upcaster**：`(type, schemaVersion) → 轉換函式` 的註冊表；讀取舊事件時套用，原始資料不改。
- 必測：並發寫入的 seq 連續性；斷線續傳無遺漏無重複；投影重建雜湊一致。
