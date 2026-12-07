# ④ Harness API（`@pactui/harness`）

## 邊界

| 項目 | 內容 |
|------|------|
| 呼叫者 | Harness 程式（第一方、第三方、研究者） |
| 執行處 | 伺服器 `harness-engine` 的沙盒（Node.js `worker_threads`＋受限全域；無檔案系統、無網路） |
| 權限 | manifest `permissions` 宣告；超出即拒絕 |
| 兩種形式 | `proxy`（包裝外部 ACP agent）、`loop`（自建迴圈，驅動 Ollama 等）——共用本 API |
| 規格 | 行為規格見 [spec/05](../spec/05-harness-spec.md)；本文件為確切簽章 |

## 1. 套件結構

```
my-harness.zip
├── pactui-harness.json     # manifest
├── index.js                # entry（ESM，單檔打包，不可 import 外部模組）
└── prompts/
    └── dev.md
```

## 2. Manifest

```ts
interface HarnessManifest {
  id: HarnessId;                    // 反向網域或 "builtin.*"
  name: string;
  version: number;                  // 整數，發布後不可變
  specVersion: 1;
  form: "proxy" | "loop" | "any";
  scopeLevel: "worker" | "project" | "team";
  entry: string;
  roles: { name: string; description: string; agentSource: "inherit" | AgentSourceId; environment: "inherit" | EnvironmentId; systemPrompt?: string }[];
  permissions: {
    memory?: { read: ("project" | "team" | "worker")[]; write: ("project" | "worker")[] };
    tasks?: { read: boolean; write: boolean };
    decisions?: boolean;
    spawnRoles?: boolean;           // 允許 handoff 與多 session
    promotionPropose?: boolean;
    evaluation?: boolean;
    tools?: string[];             // ctx.tools.run 可用的工具 id（D-0016）
    notify?: boolean;             // ctx.notify（M7.5）
  };
  // ↓ 模組分層與契約綁定（D-0015）
  layer?: "context" | "flow" | "loop";            // 預設 "loop"
  provides?: { collections?: CollectionSpec[]; recordTypes?: string[]; contracts?: string[] };
  requires?: { contracts?: string[] };
  reads?: string[];                               // 可讀取的其他模組集合或契約
  interfaces?: { web?: InterfaceFit; acp?: InterfaceFit; mcp?: InterfaceFit; required?: string[] };
  actions?: ActionSpec[];
  config?: { schema: JSONSchema };
  evaluation?: { id: string; description: string; kind: "command"; command: string; timeoutSec?: number }[];
}

type InterfaceFit = "full" | "enhanced" | "degraded" | "unsupported";
interface CollectionSpec { name: string; contract?: string; schema: JSONSchema; states?: string[]; scope: "project" | "team" | "run" }
interface ActionSpec { id: string; inputSchema: JSONSchema; exposeTo: ("ui" | "agent" | "api")[]; effect?: "internal" | "external"; roles?: string[] }
```

## 3. 定義 harness

```ts
import { defineHarness } from "@pactui/harness";

export default defineHarness({
  async onRunStart(ctx) {
    const s = await ctx.openSession("dev");
    await ctx.prompt(s, await ctx.buildPrompt("dev", ctx.run.input));
  },
  onTurnEnd(ctx, sessionId, result) {
    return result.stopReason === "end_turn" ? { action: "complete", summary: result.lastMessageText } : { action: "prompt", sessionId, content: [{ type: "text", text: "請繼續" }] };
  },
});
```

## 4. Hook 簽章

```ts
interface HarnessDefinition {
  onRunStart(ctx: RunContext): Promise<void>;
  buildPrompt?(ctx: RunContext, role: string, input: ContentBlock[]): Promise<ContentBlock[]>;
  onAgentUpdate?(ctx: RunContext, sessionId: SessionId, update: AcpSessionUpdate): AcpSessionUpdate | null;
  onPermissionRequest?(ctx: RunContext, sessionId: SessionId, req: PermissionRequest): Promise<PermissionVerdict>;
  onTurnEnd?(ctx: RunContext, sessionId: SessionId, result: TurnResult): Promise<NextAction> | NextAction;
  onDecisionResolved?(ctx: RunContext, decision: Decision): Promise<NextAction> | NextAction;
  onRunEnd?(ctx: RunContext, summary: RunSummary): Promise<void>;
  // ↓ 模組（D-0015）
  onAction?(ctx: ModuleContext, actionId: string, input: unknown, caller: Actor): Promise<unknown>;
  onRecordsChange?(ctx: ModuleContext, changes: RecordChange[]): Promise<NextAction | void>;
  onBuildContext?(ctx: RunContext, budget: { maxTokens: number }): Promise<{ segments: ContentBlock[]; tokens: number }>;   // 上下文層
  loop?: { step(ctx: RunContext, state: LoopState): Promise<LoopStepResult> };   // 僅 loop 形式
}

type PermissionVerdict = "allow_once" | "allow_always" | "reject" | "ask_human";

interface TurnResult { stopReason: "end_turn" | "max_tokens" | "max_turn_requests" | "refusal" | "cancelled"; lastMessageText: string; usage: Usage }

type NextAction =
  | { action: "prompt"; sessionId: SessionId; content: ContentBlock[] }
  | { action: "handoff"; role: string; content: ContentBlock[] }
  | { action: "wait_decision"; decisionId: DecisionId }
  | { action: "wait_user" }                                  // 編輯器情境：等使用者下一個 prompt
  | { action: "complete"; summary?: string }
  | { action: "fail"; reason: string };

interface LoopState {
  messages: ChatMessage[];          // 目前對話（已含 Engine 的上下文管理結果）
  tools: ToolSpec[];
  contextBudget: { maxTokens: number; usedTokens: number };
}
interface LoopStepResult { messages: ChatMessage[]; tools?: ToolSpec[]; modelOptions?: Record<string, unknown> }
```

| Hook | 逾時 | 失敗時 |
|------|------|--------|
| `onRunStart`、`onTurnEnd`、`onDecisionResolved`、`onRunEnd` | 10 秒 | Run `failed`，`harness.hook_failed` |
| `buildPrompt`、`onPermissionRequest` | 10 秒 | 同上 |
| `onAgentUpdate` | 50 毫秒（每則） | 原樣通過並記錄警告 |
| `loop.step` | 120 秒 | Run `failed` |

## 5. RunContext

```ts
interface RunContext {
  readonly run: { id: RunId; projectId: ProjectId; taskId?: TaskId; workerId?: WorkerId; input: ContentBlock[]; config: Record<string, unknown>; origin: Run["origin"] };
  readonly project: { id: ProjectId; goal: string };
  readonly worker?: { id: WorkerId; name: string; responsibility: string };

  openSession(role: string, opts?: { agentSourceId?: AgentSourceId; environmentId?: EnvironmentId }): Promise<SessionId>;
  prompt(sessionId: SessionId, content: ContentBlock[]): Promise<void>;     // 非阻塞，結果經 onTurnEnd
  cancel(sessionId: SessionId): Promise<void>;
  buildPrompt(role: string, input: ContentBlock[]): Promise<ContentBlock[]>; // 預設組裝（可在自訂 buildPrompt 中呼叫）

  memory: { search(q: MemorySearchQuery): Promise<MemoryHit[]>; write(item: Omit<MemoryItem, "id" | "source" | "confidence" | keyof Versioned | "scope">): Promise<MemoryItem> };
  tasks: { list(f?: object): Promise<Task[]>; get(id: TaskId): Promise<Task>; create(t: object): Promise<Task>; update(id: TaskId, u: object): Promise<Task> };
  decisions: { request(spec: { kind: DecisionKind; question: string; options?: string[] }): Promise<DecisionId> };
  workers: { handoff(workerId: WorkerId, taskId: TaskId, note: string): Promise<{ runId?: RunId; queued: boolean }> };
  promotion: { propose(candidate: Promotion["candidate"], evidence?: string): Promise<PromotionId> };
  evaluate(evaluationId: string): Promise<{ passed: boolean; output: string; durationMs: number }>;
  emit(type: string, payload: unknown): Promise<void>;      // type 自動加前綴 x.<harnessId>.
  log(level: "debug" | "info" | "warn" | "error", msg: string, data?: unknown): void;
  collections: { register(spec: CollectionSpec): Promise<void> };                                   // D-0015
  records: {
    list(f: { collectionId: string; type?: string; state?: string }): Promise<Record[]>;
    since(collectionId: string, seq: number): Promise<{ records: Record[]; seq: number }>;
    create/update/setState/archive: (...args: unknown[]) => Promise<Record>;                         // 只能寫本模組擁有的集合
  };
  leases: { acquire(target: { kind: string; id: string }): Promise<Lease>; release(id: string): Promise<void> };
  tools: { run(toolId: string, args: unknown, opts?: { environmentId?: EnvironmentId }): Promise<{ output: unknown; durationMs: number } | { pendingDecisionId: DecisionId }> };   // D-0016；external 先等人核准（D-0019）
  notify(n: { level: "info" | "digest" | "important" | "urgent"; title: string; body: string; dedupeKey?: string }): Promise<void>;   // M7.5
  state: { get<T>(key: string): Promise<T | undefined>; set(key: string, value: unknown): Promise<void> };   // Run 內持久狀態（寫成事件）
}
```

## 實作要點

- **沙盒**：每個 Run 一個 `worker_thread`；只注入 `@pactui/harness` 執行時與 `ctx`；移除 `process`、`require`、`fetch`、`setInterval`（提供受控的 `ctx.sleep`）。記憶體上限 256 MB。第一方 harness 走同一個沙盒，確保邊界是真的。
- **不開放網路**（[D-0023](../decisions/0023-harness-no-network.md)）：外部資料一律經 `ctx.tools.run`。**對外動作必經人**（[D-0019](../decisions/0019-external-effects.md)）：`onPermissionRequest` 對 `effect: external` 回 `allow_*` 時，核心改為 `ask_human` 並記錄警告；模組動作的 `effect: external` 同樣適用。
- **權限檢查**在 `ctx` 方法入口，依 manifest 判斷；拒絕時丟 `PactError("forbidden")` 並寫 `harness.hook_failed`。
- **事件歸屬**：ctx 方法產生的事件 actor 為 `{ kind: "harness", id, runId }`；agent 經 MCP 產生的事件 actor 為 `agent`。
- **proxy 形式**：Engine 是 ACP client；`openSession` → Runner `agent.spawn` → `initialize` → `session/new`（注入 PactUI MCP 與 Run token）。`onAgentUpdate` 在轉成事件與轉送編輯器**之前**執行。
- **loop 形式**：Engine 呼叫 `loop.step`（未定義則用預設實作：固定區＋記憶區＋對話區），送 Ollama `/api/chat`，執行工具（檔案與終端機經 Runner，PactUI 工具程序內直接呼叫），重複直到模型不再呼叫工具 → `onTurnEnd`。
- **上下文壓縮**：預設在使用量 > 80% 時把最舊的對話段落摘要；摘要也寫成事件，可重播。
- **模組與共享狀態**（[D-0015](../decisions/0015-harness-modules-and-contracts.md)）：Project 預設不裝任何模組；沒有迴圈層模組時由核心直通。Project 層模組（例如 `builtin.whiteboard`、`builtin.bounty`）安裝後在 Project 內常駐一個沙盒實例，處理 `onAction` 與 `onRecordsChange`；Run 層模組照舊每個 Run 一個。`onBuildContext` 依 `layer` 排序（context → flow → loop），總和受 Run 的上下文預算限制。動作的 `exposeTo: agent` 會成為 MCP 工具 `<moduleId>__<action>`。
- **`ctx.state`**：寫成 `x.<harnessId>.state_set` 事件，讓研究者能重播 harness 的決策過程。
- 必測：沙盒逃逸（`require('fs')`、`globalThis.process`、`import()`）全部失敗；未宣告權限被拒；同一 `form: any` harness 在 proxy 與 loop 都能跑完測試任務。
