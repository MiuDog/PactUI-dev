/**
 * M2 part of the in-browser mock: runs that stream and ask for permission, decisions, agent sources,
 * Host Runner pairing and execution environments. State is the projection of the mock's own events,
 * folded with the same pure functions the app uses (agentCache.ts).
 */
import {
  AGENT_SOURCE_TEMPLATES,
  canTransition,
  newId,
  RUN_TERMINAL,
  type Actor,
  type AgentSourceAvailability,
  type AgentSourceWithStatus,
  type Decision,
  type DecisionOption,
  type Diff,
  type EventPayload,
  type EventType,
  type ExecutionEnvironment,
  type PactEvent,
  type PlanEntry,
  type Project,
  type Run,
  type Runner,
  type Scope,
  type Task,
  type TaskStatus,
  type Transcript,
  type TranscriptEntry,
  type Workdir,
  type Workspace,
} from "@pactui/protocol";
import type { PactApiError, PactClient } from "@pactui/sdk";
import {
  applyAgentSourceEvent,
  applyDecisionEvent,
  applyEnvironmentEvent,
  applyRunEvent,
  applyRunnerEvent,
  applyTranscriptEvent,
  textOf,
  type Chunk,
} from "../../data/agentCache";
import { SEED_USERS, SEED_WORKERS, sid, TEAM_ID } from "./seed";

export type RunnerSeed = "online" | "offline" | "none";

export interface AgentMockOptions {
  /** Multiplier for the scripted agent's pauses (0 = as fast as possible; default 1). */
  agentSpeed?: number;
  /** Ms until a runner shows up after a pairing code is created (default 5000). */
  pairingDelayMs?: number;
  /** Seeded Host Runner state (default online). */
  runners?: RunnerSeed;
}

export interface AgentMockCtx {
  wait(): Promise<void>;
  err(status: number, code: string, message: string, details?: Record<string, unknown>): PactApiError;
  clone<T>(x: T): T;
  nowIso(): string;
  emitEvent<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>, actor: Actor): PactEvent;
  emitChunk(projectId: string, chunk: Chunk): void;
  userActor(): Actor;
  findProject(id: string): Project;
  tasks: Task[];
  projects: Project[];
  seq: Map<string, number>;
  /** Seed demo data (false for a fresh setup). */
  seeded: boolean;
}

type AgentApi = Pick<PactClient, "runs" | "decisions" | "agentSources" | "runners" | "environments"> & {
  bindWorkdir: PactClient["projects"]["bindWorkdir"];
};

const PERMISSION_OPTIONS: DecisionOption[] = [
  { id: "allow_once", label: "允許一次", permissionKind: "allow_once" },
  { id: "allow_always", label: "總是允許", permissionKind: "allow_always" },
  { id: "reject_once", label: "拒絕", permissionKind: "reject_once" },
  { id: "reject_always", label: "總是拒絕", permissionKind: "reject_always" },
];

const CHECKOUT_OLD = `import { useState } from "react";

export function CheckoutForm({ submit }: Props) {
  const [step, setStep] = useState(1);
  return (
    <form onSubmit={submit}>
      {step === 1 && <AddressFields />}
      {step === 2 && <ShippingFields />}
      {step === 3 && <PaymentFields />}
      <Button type="submit" onClick={() => setStep(step + 1)}>下一步</Button>
    </form>
  );
}`;

const CHECKOUT_NEW = `import { useCheckoutValidation } from "./useCheckoutValidation";

export function CheckoutForm({ submit }: Props) {
  const { errors, validate } = useCheckoutValidation();
  return (
    <form onSubmit={(e) => validate(e) && submit(e)} noValidate>
      <AddressFields errors={errors.address} />
      <ShippingFields errors={errors.shipping} />
      <PaymentFields errors={errors.payment} />
      <Button type="submit">確認付款</Button>
    </form>
  );
}`;

const COUPON_OLD = `export function validateCoupon(coupon: Coupon, cart: Cart) {
  if (!coupon) throw new CouponError("not_found");
  if (coupon.expired) throw new CouponError("expired");
  if (cart.total < coupon.minimum) throw new CouponError("below_minimum");
  return applyDiscount(cart, coupon);
}`;

const COUPON_NEW = `export function validateCoupon(coupon: Coupon, cart: Cart) {
  if (!coupon) throw new CouponError("not_found");
  if (coupon.expired) throw new CouponError("expired");
  if (coupon.currency !== cart.currency) {
    throw new CouponError("currency_mismatch");
  }
  if (cart.total < coupon.minimum) throw new CouponError("below_minimum");
  return applyDiscount(cart, coupon);
}`;

const RUNNER_ID = sid("rnr", 1);
const ENV_LOCAL = sid("env", 1);
const ENV_SSH = sid("env", 2);
const SRC_CLAUDE = sid("src", 1);
const SRC_CODEX = sid("src", 2);
const SRC_MOCK = sid("src", 3);

export function createAgentMock(ctx: AgentMockCtx, options: AgentMockOptions = {}): AgentApi {
  const speed = options.agentSpeed ?? 1;
  const runnerSeed: RunnerSeed = ctx.seeded ? (options.runners ?? "online") : "none";

  let runs: Run[] = [];
  let decisions: Decision[] = [];
  const transcripts = new Map<string, Transcript>();
  let runners: Runner[] = [];
  let envs: ExecutionEnvironment[] = [];
  let sources: AgentSourceWithStatus[] = [];
  /** Real env values of agent sources (reads mask them). */
  const secrets = new Map<string, Record<string, string>>();
  /** Scripted runs waiting on a decision: decisionId → continue(optionId | null = cancelled). */
  const waiters = new Map<string, (optionId: string | null) => void>();
  const cancelled = new Set<string>();
  const allowedTools = new Set<string>();
  const pairingCodes = new Map<string, { teamId: string; expiresAt: number; used: boolean }>();

  /* ---------- event plumbing ---------- */

  function record<T extends EventType>(scope: Scope, type: T, payload: EventPayload<T>, actor: Actor): PactEvent {
    const e = ctx.emitEvent(scope, type, payload, actor);
    runs = applyRunEvent(runs, e);
    decisions = applyDecisionEvent(decisions, e);
    runners = applyRunnerEvent(runners, e);
    envs = applyEnvironmentEvent(envs, e);
    sources = applyAgentSourceEvent(sources, e);
    const runId = (e.payload as { runId?: string | null }).runId;
    if (runId) {
      const t = transcripts.get(runId);
      if (t) transcripts.set(runId, applyTranscriptEvent(t, e));
    }
    return e;
  }

  const pscope = (projectId: string): Scope => ({ kind: "project", id: projectId as `prj_${string}` });
  const tscope = (teamId: string): Scope => ({ kind: "workspace", id: teamId as `wsp_${string}` });
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.round(ms * speed)));
  const system: Actor = { kind: "system", id: "pactui" };

  function findRun(id: string): Run {
    const r = runs.find((x) => x.id === id);
    if (!r) throw ctx.err(404, "not_found", "找不到 Run");
    return r;
  }

  function findDecision(id: string): Decision {
    const d = decisions.find((x) => x.id === id);
    if (!d) throw ctx.err(404, "not_found", "找不到待決事項");
    return d;
  }

  const sourceName = (id: string | null) => sources.find((s) => s.source.id === id)?.source.name ?? "agent";

  /* ---------- availability ---------- */

  function liveEnvs(teamId: string) {
    return envs.filter((e) => e.workspaceId === teamId && runners.find((r) => r.id === e.runnerId)?.status !== "revoked");
  }

  function availability(s: AgentSourceWithStatus["source"]): AgentSourceAvailability[] {
    const list = liveEnvs(s.workspaceId);
    if (!list.length) return [{ sourceId: s.id, environmentId: null, status: "unknown", reason: "no_runner" }];
    return list.map((env) => {
      const runner = runners.find((r) => r.id === env.runnerId);
      if (!runner || runner.status !== "online") return { sourceId: s.id, environmentId: env.id, status: "unavailable" as const, reason: "runner_offline" };
      if (env.status !== "available") return { sourceId: s.id, environmentId: env.id, status: "unavailable" as const, reason: "environment_unavailable" };
      if (s.kind === "ollama") {
        const ok = env.capabilities.ollama?.online && env.capabilities.ollama.models.includes(s.config.model);
        return { sourceId: s.id, environmentId: env.id, status: ok ? ("available" as const) : ("unavailable" as const), reason: ok ? null : "model_not_found" };
      }
      const ok = env.capabilities.agentCommands[s.config.command] === true;
      return { sourceId: s.id, environmentId: env.id, status: ok ? ("available" as const) : ("unavailable" as const), reason: ok ? null : "command_not_found" };
    });
  }

  const withStatus = (s: AgentSourceWithStatus): AgentSourceWithStatus => ({ source: s.source, availability: availability(s.source) });

  /* ---------- tasks touched by runs ---------- */

  function moveTask(taskId: string | null, to: TaskStatus, actor: Actor, reason: string) {
    if (!taskId) return;
    const t = ctx.tasks.find((x) => x.id === taskId);
    if (!t || t.status === to) return;
    const path: TaskStatus[] = canTransition(t.status, to) ? [to] : canTransition(t.status, "in_progress") && canTransition("in_progress", to) ? ["in_progress", to] : [];
    for (const step of path) {
      const from = t.status;
      t.status = step;
      t.updatedAt = ctx.nowIso();
      t.version = record(pscope(t.projectId), "task.status_changed", { taskId: t.id, from, to: step, ...(step === to ? { reason } : {}) }, actor).seq;
    }
  }

  /* ---------- the scripted agent ---------- */

  const agentActor = (run: Run): Actor => ({ kind: "agent", id: run.agentSourceId ?? "agent", runId: run.id });

  async function stream(run: Run, sessionId: string, kind: "message" | "thought", text: string) {
    const parts = text.match(/[\s\S]{1,5}/g) ?? [text];
    for (const part of parts) {
      if (cancelled.has(run.id)) return;
      ctx.emitChunk(run.projectId, { runId: run.id, sessionId, kind, text: part });
      await sleep(70);
    }
    if (cancelled.has(run.id)) return;
    record(pscope(run.projectId), "message.posted", { messageId: newId("message"), runId: run.id, sessionId: sessionId as `ses_${string}`, channel: { kind: "session", id: sessionId }, role: "agent", kind, content: [{ type: "text", text }] }, agentActor(run));
  }

  function plan(run: Run, sessionId: string, statuses: PlanEntry["status"][], steps: string[]) {
    record(pscope(run.projectId), "plan.updated", { runId: run.id, sessionId: sessionId as `ses_${string}`, entries: steps.map((content, i) => ({ content, priority: i === 0 ? "high" : "medium", status: statuses[i] ?? "pending" })) }, agentActor(run));
  }

  function setStatus(run: Run, to: Run["status"]) {
    const cur = findRun(run.id);
    if (cur.status === to || RUN_TERMINAL.includes(cur.status)) return;
    record(pscope(run.projectId), "run.status_changed", { runId: run.id, from: cur.status, to }, system);
  }

  interface Script {
    file: string;
    oldText: string | null;
    newText: string;
    command: string;
    steps: string[];
  }

  function scriptFor(run: Run): Script {
    const task = run.taskId ? ctx.tasks.find((t) => t.id === run.taskId) : undefined;
    const checkout = /結帳|checkout|表單/i.test(`${run.title} ${task?.title ?? ""}`);
    return checkout
      ? { file: "src/checkout/CheckoutForm.tsx", oldText: CHECKOUT_OLD, newText: CHECKOUT_NEW, command: "npm install zod", steps: ["讀取現有的結帳表單", "合併成單頁並就地顯示錯誤", "執行測試"] }
      : { file: "src/coupon/coupon.service.ts", oldText: COUPON_OLD, newText: COUPON_NEW, command: "npm test -- coupon", steps: ["讀取現有驗證邏輯", "加入幣別檢查", "執行測試"] };
  }

  /** From creation to the permission request. */
  async function runScript(runId: string, prompt: string) {
    let run = findRun(runId);
    const scope = pscope(run.projectId);
    const s = scriptFor(run);
    await sleep(500);
    if (cancelled.has(runId)) return;
    record(scope, "run.started", { runId: run.id }, system);
    const sessionId = newId("session");
    record(scope, "session.opened", { runId: run.id, sessionId, role: null, agentSourceId: run.agentSourceId, externalSessionId: null }, system);
    run = findRun(runId);
    await sleep(400);
    await stream(run, sessionId, "thought", `使用者要我：「${prompt.slice(0, 40)}${prompt.length > 40 ? "…" : ""}」。先讀 ${s.file}，確認目前的寫法，再決定怎麼改，最後跑測試確認。`);
    if (cancelled.has(runId)) return;
    plan(run, sessionId, ["in_progress", "pending", "pending"], s.steps);
    const readId = `call_${newId("message").slice(-8)}`;
    record(scope, "tool_call.started", { runId: run.id, sessionId, toolCallId: readId, title: `讀取 ${s.file}`, kind: "read", status: "in_progress", rawInput: { path: s.file }, locations: [{ path: s.file }], diffs: [] }, agentActor(run));
    await sleep(700);
    if (cancelled.has(runId)) return;
    record(scope, "tool_call.completed", { runId: run.id, sessionId, toolCallId: readId, status: "completed", rawOutput: `${(s.oldText ?? "").split("\n").length} 行` }, agentActor(run));
    await stream(run, sessionId, "message", `我看過 \`${s.file}\` 了。接下來要先執行 \`${s.command}\`，再修改實作。`);
    if (cancelled.has(runId)) return;
    plan(run, sessionId, ["completed", "in_progress", "pending"], s.steps);
    await askPermission(runId, sessionId, s);
  }

  async function askPermission(runId: string, sessionId: string, s: Script) {
    const run = findRun(runId);
    const scope = pscope(run.projectId);
    const callId = `call_${newId("message").slice(-8)}`;
    const toolKey = `execute:${s.command}`;
    record(scope, "tool_call.started", { runId: run.id, sessionId: sessionId as `ses_${string}`, toolCallId: callId, title: s.command, kind: "execute", status: "pending", rawInput: { command: s.command, cwd: ctx.findProject(run.projectId).workdir?.rootPath ?? "." }, locations: [], diffs: [] }, agentActor(run));
    let optionId: string | null = "allow_once";
    if (!allowedTools.has(`${run.projectId}|${toolKey}`)) {
      const decisionId = newId("decision");
      record(
        scope,
        "decision.requested",
        {
          decisionId,
          runId: run.id,
          taskId: run.taskId,
          kind: "permission",
          question: `${sourceName(run.agentSourceId)} 要執行 ${s.command}`,
          context: { toolCallId: callId, title: s.command, kind: "execute", rawInput: { command: s.command }, locations: [], toolKey },
          options: PERMISSION_OPTIONS,
          expiresAt: null,
        },
        agentActor(run),
      );
      setStatus(run, "waiting_decision");
      optionId = await new Promise<string | null>((resolve) => waiters.set(decisionId, resolve));
      waiters.delete(decisionId);
    }
    if (optionId === null || cancelled.has(runId)) return;
    await continueAfterPermission(runId, sessionId, callId, optionId, s);
  }

  async function continueAfterPermission(runId: string, sessionId: string, callId: string, optionId: string, s: Script) {
    let run = findRun(runId);
    const scope = pscope(run.projectId);
    const sid2 = sessionId as `ses_${string}`;
    setStatus(run, "running");
    const allowed = optionId.startsWith("allow");
    if (allowed) {
      record(scope, "tool_call.updated", { runId: run.id, sessionId: sid2, toolCallId: callId, status: "in_progress" }, agentActor(run));
      await sleep(900);
      if (cancelled.has(runId)) return;
      record(scope, "tool_call.completed", { runId: run.id, sessionId: sid2, toolCallId: callId, status: "completed", rawOutput: s.command.startsWith("npm install") ? "added 1 package, audited 412 packages in 2s\nfound 0 vulnerabilities" : "Tests: 12 passed, 12 total" }, agentActor(run));
    } else {
      record(scope, "tool_call.completed", { runId: run.id, sessionId: sid2, toolCallId: callId, status: "failed", rawOutput: "使用者拒絕了這個指令" }, agentActor(run));
      await stream(run, sessionId, "message", "了解，不執行這個指令，我改用現有的工具完成。");
      if (cancelled.has(runId)) return;
    }
    const editId = `call_${newId("message").slice(-8)}`;
    const diff: Diff = { path: s.file, oldText: s.oldText, newText: s.newText };
    record(scope, "tool_call.started", { runId: run.id, sessionId: sid2, toolCallId: editId, title: `編輯 ${s.file}`, kind: "edit", status: "in_progress", rawInput: { path: s.file }, locations: [{ path: s.file }], diffs: [diff] }, agentActor(run));
    await sleep(800);
    if (cancelled.has(runId)) return;
    record(scope, "tool_call.completed", { runId: run.id, sessionId: sid2, toolCallId: editId, status: "completed" }, agentActor(run));
    plan(run, sessionId, ["completed", "completed", "completed"], s.steps);
    run = findRun(runId);
    moveTask(run.taskId, "in_review", agentActor(run), "Run 完成，請審查");
    await stream(run, sessionId, "message", `完成了。我修改了 \`${s.file}\`${allowed ? `，並執行了 \`${s.command}\`` : ""}。${run.taskId ? "任務已移到「審查中」，請檢查 diff。" : "請檢查 diff。"}`);
    if (cancelled.has(runId)) return;
    finish(runId, 18_400, 2_150);
  }

  function finish(runId: string, inputTokens: number, outputTokens: number) {
    const run = findRun(runId);
    if (RUN_TERMINAL.includes(run.status)) return;
    for (const sId of run.sessions) record(pscope(run.projectId), "session.closed", { runId: run.id, sessionId: sId as `ses_${string}` }, system);
    const durationMs = Date.now() - new Date(run.createdAt).getTime();
    record(pscope(run.projectId), "run.completed", { runId: run.id, stopReason: "end_turn", usage: { inputTokens: run.usage.inputTokens + inputTokens, outputTokens: run.usage.outputTokens + outputTokens, durationMs, costUsd: Number(((run.usage.inputTokens + inputTokens) * 3e-6 + (run.usage.outputTokens + outputTokens) * 15e-6).toFixed(3)) } }, system);
  }

  async function followUp(runId: string, text: string) {
    let run = findRun(runId);
    const sessionId = run.sessions.at(-1) ?? newId("session");
    if (!run.sessions.length) record(pscope(run.projectId), "session.opened", { runId: run.id, sessionId: sessionId as `ses_${string}`, role: null, agentSourceId: run.agentSourceId, externalSessionId: null }, system);
    await sleep(600);
    run = findRun(runId);
    await stream(run, sessionId, "message", `收到：「${text.slice(0, 30)}${text.length > 30 ? "…" : ""}」。我會照這個方向調整，改好再回報。`);
    if (cancelled.has(runId)) return;
    if (findRun(runId).status === "running") finish(runId, 2_400, 380);
  }

  /* ---------- seed ---------- */

  function seed() {
    const now = Date.now();
    const ago = (ms: number) => new Date(now - ms).toISOString();
    const min = 60_000;
    const me: Actor = { kind: "user", id: SEED_USERS[0]!.id };
    ctx.seq.set(`team:${TEAM_ID}`, Math.max(ctx.seq.get(`team:${TEAM_ID}`) ?? 0, 30));

    if (runnerSeed !== "none") {
      runners = [
        { id: RUNNER_ID, workspaceId: TEAM_ID, kind: "host", name: "chiayu-desktop", os: "windows", arch: "x64", runnerVersion: "0.2.0", status: runnerSeed === "online" ? "online" : "offline", ephemeral: false, lastSeenAt: ago(runnerSeed === "online" ? 0 : 50 * min), createdAt: ago(9 * 86_400_000), updatedAt: ago(2 * min), version: 6 },
      ];
      envs = [
        {
          id: ENV_LOCAL,
          workspaceId: TEAM_ID,
          name: "chiayu-desktop",
          kind: "local",
          runnerId: RUNNER_ID,
          envKey: "local",
          config: {},
          allowedRoots: ["D:\\Projects", "C:\\Users\\chiayu\\code"],
          capabilities: { agentCommands: { "claude-agent-acp": true, "codex-acp": false, "pactui-mock-agent": true }, os: "windows", arch: "x64", gpu: null, ollama: { online: true, models: ["qwen3-coder:30b"] } },
          status: "available",
          createdAt: ago(9 * 86_400_000),
          updatedAt: ago(2 * min),
          version: 7,
        },
        {
          id: ENV_SSH,
          workspaceId: TEAM_ID,
          name: "lab-gpu-01",
          kind: "ssh",
          runnerId: RUNNER_ID,
          envKey: "ssh:lab-gpu-01",
          config: { host: "lab-gpu-01" },
          allowedRoots: ["/home/chiayu/work"],
          capabilities: { agentCommands: { "claude-agent-acp": true, "codex-acp": true, "pactui-mock-agent": false }, os: "linux", arch: "x64", gpu: "RTX 4090 24GB", ollama: null },
          status: "available",
          createdAt: ago(8 * 86_400_000),
          updatedAt: ago(2 * min),
          version: 8,
        },
      ];
    }
    const src = (id: `src_${string}`, i: number, env: Record<string, string> = {}): AgentSourceWithStatus => {
      const tpl = AGENT_SOURCE_TEMPLATES[i]!;
      secrets.set(id, env);
      return {
        source: { id, workspaceId: TEAM_ID, kind: "acp", name: tpl.name, config: { command: tpl.config.command, args: [], env: Object.fromEntries(Object.keys(env).map((k) => [k, "***"])), registryId: tpl.registryId }, createdAt: ago(9 * 86_400_000), updatedAt: ago(9 * 86_400_000), version: 9 + i },
        availability: [],
      };
    };
    sources = [src(SRC_CLAUDE, 0, { ANTHROPIC_API_KEY: "secret:anthropic" }), src(SRC_CODEX, 1, { OPENAI_API_KEY: "secret:openai" }), src(SRC_MOCK, 2)];

    const p1 = ctx.projects.find((p) => p.id === sid("prj", 1));
    if (p1 && runnerSeed !== "none") p1.workdir = { environmentId: ENV_LOCAL, rootPath: "D:\\Projects\\acme-shop", mode: "worktree", branch: "feat/checkout", isolation: "project" };

    const P1 = sid("prj", 1);
    const P2 = sid("prj", 2);
    const P3 = sid("prj", 3);
    const FE = SEED_WORKERS[0]!;
    const PM = SEED_WORKERS[2]!;
    const REVIEW = SEED_WORKERS[3]!;
    const focus = { id: "builtin.focus", version: 1 };
    const mkRun = (n: number, projectId: `prj_${string}`, r: Partial<Run> & Pick<Run, "title" | "status">, minutesAgo: number): Run => ({
      id: sid("run", n),
      projectId,
      workerId: null,
      taskId: null,
      harness: focus,
      agentSourceId: SRC_CLAUDE,
      environmentId: ENV_LOCAL,
      origin: "web",
      externalName: null,
      sessions: [sid("ses", n)],
      usage: { inputTokens: 0, outputTokens: 0, durationMs: 0 },
      stopReason: null,
      createdBy: me,
      createdAt: ago(minutesAgo * min),
      updatedAt: ago(Math.max(0, minutesAgo - 2) * min),
      version: n + 2,
      ...r,
    });

    const r1 = mkRun(1, P1, { title: "單頁結帳表單：錯誤訊息就地顯示", status: "waiting_decision", taskId: sid("tsk", 4), usage: { inputTokens: 12_800, outputTokens: 1_420, durationMs: 0 } }, 12);
    const r2 = mkRun(2, P1, { title: "整理結帳頁埋點規格", status: "completed", taskId: sid("tsk", 8), agentSourceId: SRC_MOCK, stopReason: "end_turn", usage: { inputTokens: 9_200, outputTokens: 1_050, costUsd: 0.044, durationMs: 4 * min } }, 26 * 60);
    const r3 = mkRun(3, P1, { title: "Claude Code · 終端機", status: "running", origin: "external_session", externalName: "Claude Code · 終端機", agentSourceId: null, harness: null, environmentId: null, createdBy: { kind: "external_session", id: "Claude Code · 終端機" } }, 5);
    const r4 = mkRun(4, P1, { title: "串接金流 sandbox", status: "failed", taskId: sid("tsk", 1), stopReason: "runner_offline", agentSourceId: SRC_CODEX, environmentId: ENV_SSH, usage: { inputTokens: 3_100, outputTokens: 240, durationMs: 90_000 } }, 3 * 60);
    const r5 = mkRun(5, P2, { title: "v2 路由與版本協商", status: "running", taskId: sid("tsk", 10) }, 8);
    runs = [r1, r3, r5, r4, r2];

    const at = (m: number) => ago(m * min);
    const S1 = sid("ses", 1);
    const agent1: Actor = { kind: "agent", id: SRC_CLAUDE, runId: r1.id };
    const steps1 = ["讀取現有的結帳表單", "合併成單頁並就地顯示錯誤", "執行測試"];
    const t1: TranscriptEntry[] = [
      { kind: "status", id: "seed-st-1", sessionId: null, status: "running", stopReason: null, at: at(12) },
      { kind: "message", id: "seed-m-1", sessionId: S1, role: "user", author: me, content: [{ type: "text", text: "把結帳的三個步驟合併成單頁，錯誤訊息要在欄位旁就地顯示，不要跳頁。驗收條件在任務 #14。" }], at: at(12) },
      { kind: "thought", id: "seed-th-1", sessionId: S1, text: "先讀 CheckoutForm.tsx，看 step 狀態怎麼切換。合併後需要一個集中驗證的 hook，錯誤依欄位分組傳下去。", at: at(11) },
      { kind: "plan", id: `plan:${S1}`, sessionId: S1, entries: steps1.map((content, i) => ({ content, priority: i ? "medium" : "high", status: i === 0 ? "completed" : i === 1 ? "in_progress" : "pending" })), at: at(11) },
      { kind: "tool_call", id: "call_seed_read", sessionId: S1, toolCallId: "call_seed_read", title: "讀取 src/checkout/CheckoutForm.tsx", toolKind: "read", status: "completed", rawInput: { path: "src/checkout/CheckoutForm.tsx" }, rawOutput: "14 行", locations: [{ path: "src/checkout/CheckoutForm.tsx" }], diffs: [], at: at(11) },
      { kind: "message", id: "seed-m-2", sessionId: S1, role: "agent", author: agent1, content: [{ type: "text", text: "目前是用 `step` 狀態切換三個區塊。我會改成一次顯示全部欄位，並用 `useCheckoutValidation()` 集中驗證。" }], at: at(10) },
      { kind: "tool_call", id: "call_seed_edit", sessionId: S1, toolCallId: "call_seed_edit", title: "編輯 src/checkout/CheckoutForm.tsx", toolKind: "edit", status: "completed", rawInput: { path: "src/checkout/CheckoutForm.tsx" }, locations: [{ path: "src/checkout/CheckoutForm.tsx" }], diffs: [{ path: "src/checkout/CheckoutForm.tsx", oldText: CHECKOUT_OLD, newText: CHECKOUT_NEW }], at: at(9) },
      { kind: "message", id: "seed-m-3", sessionId: S1, role: "agent", author: agent1, content: [{ type: "text", text: "表單已合併。驗證需要 `zod`，我要先安裝它。" }], at: at(8) },
      { kind: "tool_call", id: "call_seed_exec", sessionId: S1, toolCallId: "call_seed_exec", title: "npm install zod", toolKind: "execute", status: "pending", rawInput: { command: "npm install zod", cwd: "D:\\Projects\\acme-shop" }, locations: [], diffs: [], at: at(8) },
      { kind: "status", id: "seed-st-2", sessionId: null, status: "waiting_decision", stopReason: null, at: at(8) },
    ];
    transcripts.set(r1.id, { runId: r1.id, entries: t1 });

    const agent2: Actor = { kind: "agent", id: SRC_MOCK, runId: r2.id };
    transcripts.set(r2.id, {
      runId: r2.id,
      entries: [
        { kind: "message", id: "seed-m-21", sessionId: sid("ses", 2), role: "user", author: me, content: [{ type: "text", text: "整理結帳頁需要的埋點事件，寫成表格放進 docs/analytics.md。" }], at: at(26 * 60) },
        { kind: "tool_call", id: "call_seed_21", sessionId: sid("ses", 2), toolCallId: "call_seed_21", title: "編輯 docs/analytics.md", toolKind: "edit", status: "completed", locations: [{ path: "docs/analytics.md" }], diffs: [{ path: "docs/analytics.md", oldText: null, newText: "| 事件 | 時機 |\n|------|------|\n| checkout_view | 進入結帳頁 |\n| checkout_submit | 送出付款 |\n| checkout_error | 欄位驗證失敗 |" }], at: at(26 * 60 - 2) },
        { kind: "message", id: "seed-m-22", sessionId: sid("ses", 2), role: "agent", author: agent2, content: [{ type: "text", text: "已整理三個事件，見 `docs/analytics.md`。" }], at: at(26 * 60 - 3) },
        { kind: "status", id: "seed-st-21", sessionId: null, status: "completed", stopReason: "end_turn", at: at(26 * 60 - 4) },
      ],
    });
    const ext: Actor = { kind: "external_session", id: "Claude Code · 終端機" };
    transcripts.set(r3.id, {
      runId: r3.id,
      entries: [
        { kind: "message", id: "seed-m-31", sessionId: sid("ses", 3), role: "agent", author: ext, content: [{ type: "text", text: "正在本機終端機修 e2e：付款失敗時重試按鈕沒有出現。" }], at: at(5) },
        { kind: "tool_call", id: "call_seed_31", sessionId: sid("ses", 3), toolCallId: "call_seed_31", title: "pactui_get_context", toolKind: "fetch", status: "completed", rawInput: { projectId: P1 }, rawOutput: "goal、3 個進行中任務、2 筆記憶", locations: [], diffs: [], at: at(4) },
        { kind: "tool_call", id: "call_seed_32", sessionId: sid("ses", 3), toolCallId: "call_seed_32", title: "讀取 e2e/checkout.spec.ts", toolKind: "read", status: "in_progress", locations: [{ path: "e2e/checkout.spec.ts", line: 88 }], diffs: [], at: at(3) },
      ],
    });
    transcripts.set(r4.id, {
      runId: r4.id,
      entries: [
        { kind: "message", id: "seed-m-41", sessionId: sid("ses", 4), role: "user", author: me, content: [{ type: "text", text: "用 Stripe test mode 串接，建立 PaymentIntent。" }], at: at(180) },
        { kind: "status", id: "seed-st-41", sessionId: null, status: "failed", stopReason: "runner_offline", at: at(178) },
      ],
    });
    transcripts.set(r5.id, { runId: r5.id, entries: [{ kind: "message", id: "seed-m-51", sessionId: sid("ses", 5), role: "user", author: me, content: [{ type: "text", text: "實作 v2 路由，用 Accept header 協商版本。" }], at: at(8) }] });

    const meta = (minutesAgo: number, version: number) => ({ createdAt: at(minutesAgo), updatedAt: at(minutesAgo), version });
    decisions = [
      {
        id: sid("dec", 101),
        projectId: P1,
        runId: r1.id,
        taskId: r1.taskId,
        kind: "permission",
        question: "Claude Agent 要執行 npm install zod",
        context: { toolCallId: "call_seed_exec", title: "npm install zod", kind: "execute", rawInput: { command: "npm install zod", cwd: "D:\\Projects\\acme-shop" }, locations: [], toolKey: "execute:npm install zod" },
        options: PERMISSION_OPTIONS,
        status: "open",
        resolution: null,
        expiresAt: null,
        requestedBy: agent1,
        ...meta(8, 14),
      },
      {
        id: sid("dec", 6),
        projectId: P1,
        runId: null,
        taskId: sid("tsk", 6),
        kind: "choice",
        question: "免運門檻要用 NT$800 還是 NT$1000？財務還沒回覆，運費規則先卡在這裡。",
        context: {},
        options: [
          { id: "800", label: "NT$800", description: "轉換率較好，毛利少約 2%" },
          { id: "1000", label: "NT$1000", description: "與現行門市一致" },
        ],
        status: "open",
        resolution: null,
        expiresAt: null,
        requestedBy: { kind: "worker", id: PM.id },
        ...meta(3 * 60, 15),
      },
      {
        id: sid("dec", 102),
        projectId: P3,
        runId: null,
        taskId: sid("tsk", 14),
        kind: "approval",
        question: "評估資料集（1,200 筆）可以合併進 main 嗎？",
        context: { summary: "新增 data/eval/queries.jsonl 與標註指南" },
        options: [
          { id: "approve", label: "核准" },
          { id: "changes", label: "要求修改" },
        ],
        status: "open",
        resolution: null,
        expiresAt: null,
        requestedBy: { kind: "worker", id: REVIEW.id },
        ...meta(50, 16),
      },
      {
        id: sid("dec", 103),
        projectId: P1,
        runId: r2.id,
        taskId: r2.taskId,
        kind: "permission",
        question: "模擬 agent 要寫入 docs/analytics.md",
        context: { title: "編輯 docs/analytics.md", kind: "edit", locations: [{ path: "docs/analytics.md" }] },
        options: PERMISSION_OPTIONS,
        status: "resolved",
        resolution: { optionId: "allow_once", text: null, by: me, at: at(26 * 60 - 1) },
        expiresAt: null,
        requestedBy: agent2,
        ...meta(26 * 60 - 1, 13),
      },
    ];
    void FE;
  }

  if (ctx.seeded) seed();

  /** Seeded runs have no script running: continue them when their decision is answered. */
  function resumeSeeded(d: Decision, optionId: string | null) {
    if (optionId === null) return;
    if (d.id === sid("dec", 101) && d.runId) {
      const run = findRun(d.runId);
      void continueAfterPermission(run.id, run.sessions[0]!, "call_seed_exec", optionId, { file: "src/checkout/CheckoutForm.tsx", oldText: null, newText: "export function useCheckoutValidation() {\n  const [errors, setErrors] = useState<Errors>({});\n  const validate = (e: FormEvent) => {\n    const r = schema.safeParse(read(e));\n    setErrors(r.success ? {} : group(r.error));\n    return r.success;\n  };\n  return { errors, validate };\n}", command: "npm install zod", steps: ["讀取現有的結帳表單", "合併成單頁並就地顯示錯誤", "執行測試"] }).catch(() => {});
      return;
    }
    // A question tied to a blocked task: answering unblocks it.
    if (d.taskId) {
      const t = ctx.tasks.find((x) => x.id === d.taskId);
      if (t?.status === "blocked") {
        moveTask(t.id, "in_progress", { kind: "worker", id: SEED_WORKERS[2]!.id }, `已決定：${d.options.find((o) => o.id === optionId)?.label ?? optionId}`);
        t.blockedBy = t.blockedBy.filter((b) => b.id !== d.id);
      }
    }
  }

  /* ---------- runner pairing ---------- */

  function pairRunner(teamId: string) {
    const n = runners.length + 1;
    const runnerId = newId("runner");
    const scope = tscope(teamId);
    record(scope, "runner.paired", { runnerId, kind: "host", name: n === 1 ? "chiayu-desktop" : `chiayu-laptop-${n}`, ephemeral: false }, system);
    record(scope, "runner.connected", { runnerId, version: "0.2.0", os: "windows", arch: "x64" }, system);
    const environmentId = newId("environment");
    record(scope, "environment.created", { environmentId, runnerId, kind: "local", envKey: "local", name: n === 1 ? "chiayu-desktop" : `chiayu-laptop-${n}`, allowedRoots: ["D:\\Projects"], config: {} }, system);
    setTimeout(() => {
      record(scope, "environment.checked", { environmentId, status: "available", allowedRoots: ["D:\\Projects"], capabilities: { agentCommands: { "claude-agent-acp": true, "codex-acp": false, "pactui-mock-agent": true }, os: "windows", arch: "x64", gpu: null, ollama: null }, reason: null }, system);
    }, 800);
  }

  /* ---------- API ---------- */

  const allRunsOf = (projectId: string) => runs.filter((r) => r.projectId === projectId);

  return {
    runs: {
      async list(projectId, query = {}) {
        await ctx.wait();
        ctx.userActor();
        ctx.findProject(projectId);
        let items = allRunsOf(projectId);
        if (query.status?.length) items = items.filter((r) => query.status!.includes(r.status));
        if (query.taskId) items = items.filter((r) => r.taskId === query.taskId);
        items = [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const start = query.cursor ? Number(query.cursor) : 0;
        const limit = query.limit ?? 50;
        return ctx.clone({ items: items.slice(start, start + limit), nextCursor: start + limit < items.length ? String(start + limit) : null });
      },

      async create(projectId, req) {
        await ctx.wait();
        const actor = ctx.userActor();
        const project = ctx.findProject(projectId);
        if (project.status === "archived") throw ctx.err(422, "project_archived", "已封存的 Project 不能建立 Run");
        const prompt = textOf(req.input ?? []).trim();
        if (!prompt) throw ctx.err(422, "validation_failed", "請輸入要交代的事", { field: "input" });
        const src = sources.find((s) => s.source.id === req.agentSourceId);
        if (!src) throw ctx.err(404, "not_found", "找不到 agent 來源");
        const avail = availability(src.source);
        const preferred = req.environmentId ?? project.workdir?.environmentId;
        const pick = avail.find((a) => a.environmentId === preferred && a.status === "available") ?? avail.find((a) => a.status === "available");
        if (!pick) {
          if (avail.every((a) => a.reason === "runner_offline" || a.reason === "no_runner")) throw ctx.err(503, "runner_offline", "沒有在線的 Host Runner");
          throw ctx.err(503, "agent_unavailable", `${src.source.name} 在可用的執行環境中找不到`);
        }
        if (req.taskId && !ctx.tasks.some((t) => t.id === req.taskId && t.projectId === projectId)) throw ctx.err(404, "not_found", "找不到任務");
        const runId = newId("run");
        const title = req.title?.trim() || (prompt.length > 40 ? `${prompt.slice(0, 40)}…` : prompt);
        const scope = pscope(projectId);
        transcripts.set(runId, { runId, entries: [] });
        record(scope, "run.created", { runId, title, workerId: req.workerId ?? null, taskId: (req.taskId ?? null) as Run["taskId"], harness: req.harness ?? null, agentSourceId: src.source.id, environmentId: pick.environmentId, origin: "web", externalName: null }, actor);
        record(scope, "message.posted", { messageId: newId("message"), runId, sessionId: null, channel: { kind: "session", id: runId }, role: "user", kind: "message", content: req.input }, actor);
        if (req.taskId) moveTask(req.taskId, "in_progress", actor, "交給 agent");
        void runScript(runId, prompt).catch(() => {});
        return ctx.clone(findRun(runId));
      },

      async get(runId) {
        await ctx.wait();
        ctx.userActor();
        return ctx.clone(findRun(runId));
      },

      async postMessage(runId, req) {
        await ctx.wait();
        const actor = ctx.userActor();
        const run = findRun(runId);
        if (run.origin === "external_session") throw ctx.err(422, "validation_failed", "外部 session 是唯讀鏡像，請在原本的工具裡回覆");
        if (run.status === "failed" || run.status === "cancelled") throw ctx.err(422, "invalid_transition", "這個 Run 已結束，請建立新的 Run");
        record(pscope(run.projectId), "message.posted", { messageId: newId("message"), runId: run.id, sessionId: (run.sessions.at(-1) ?? null) as `ses_${string}` | null, channel: { kind: "session", id: run.sessions.at(-1) ?? runId }, role: "user", kind: "message", content: req.content }, actor);
        if (run.status === "completed") {
          cancelled.delete(runId);
          record(pscope(run.projectId), "run.status_changed", { runId: run.id, from: "completed", to: "running" }, system);
        }
        if (findRun(runId).status === "running") void followUp(runId, textOf(req.content)).catch(() => {});
        return ctx.clone(findRun(runId));
      },

      async cancel(runId) {
        await ctx.wait();
        const actor = ctx.userActor();
        const run = findRun(runId);
        if (RUN_TERMINAL.includes(run.status)) return ctx.clone(run);
        cancelled.add(runId);
        const scope = pscope(run.projectId);
        for (const d of decisions.filter((x) => x.runId === runId && x.status === "open")) {
          record(scope, "decision.cancelled", { decisionId: d.id, reason: "run_cancelled" }, actor);
          waiters.get(d.id)?.(null);
        }
        const t = transcripts.get(runId);
        for (const e of t?.entries ?? [])
          if (e.kind === "tool_call" && (e.status === "pending" || e.status === "in_progress") && e.sessionId)
            record(scope, "tool_call.completed", { runId: run.id, sessionId: e.sessionId as `ses_${string}`, toolCallId: e.toolCallId, status: "failed", rawOutput: "已取消" }, system);
        record(scope, "run.cancelled", { runId: run.id, usage: run.usage }, actor);
        return ctx.clone(findRun(runId));
      },

      async transcript(runId) {
        await ctx.wait();
        ctx.userActor();
        findRun(runId);
        return ctx.clone(transcripts.get(runId) ?? { runId: runId as Run["id"], entries: [] });
      },

      async createSessionToken(projectId, req) {
        await ctx.wait();
        ctx.userActor();
        ctx.findProject(projectId);
        const runId = newId("run");
        const actor: Actor = { kind: "external_session", id: req.name };
        transcripts.set(runId, { runId, entries: [] });
        record(pscope(projectId), "run.created", { runId, title: req.name, workerId: null, taskId: null, harness: null, agentSourceId: null, environmentId: null, origin: "external_session", externalName: req.name }, actor);
        return { token: `pst_mock_${runId.slice(-10)}`, runId };
      },
    },

    decisions: {
      async list(projectId, query = {}) {
        await ctx.wait();
        ctx.userActor();
        ctx.findProject(projectId);
        let items = decisions.filter((d) => d.projectId === projectId);
        if (query.status?.length) items = items.filter((d) => query.status!.includes(d.status));
        items = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return ctx.clone({ items, nextCursor: null });
      },
      async get(decisionId) {
        await ctx.wait();
        ctx.userActor();
        return ctx.clone(findDecision(decisionId));
      },
      async resolve(decisionId, req) {
        await ctx.wait();
        const actor = ctx.userActor();
        const d = findDecision(decisionId);
        if (d.status !== "open") throw ctx.err(409, "conflict", "這個待決事項已經處理過了", { status: d.status, decision: ctx.clone(d) });
        if (req.optionId && !d.options.some((o) => o.id === req.optionId)) throw ctx.err(422, "validation_failed", "沒有這個選項", { field: "optionId" });
        if (!req.optionId && !req.text?.trim()) throw ctx.err(422, "validation_failed", "請選一個選項或輸入回覆");
        const scope = pscope(d.projectId);
        record(scope, "decision.resolved", { decisionId: d.id, optionId: req.optionId ?? null, text: req.text ?? null }, actor);
        const optionId = req.optionId ?? "allow_once";
        if (d.kind === "permission" && optionId === "allow_always" && typeof d.context.toolKey === "string") {
          allowedTools.add(`${d.projectId}|${d.context.toolKey}`);
          record(scope, "project.tool_allowed", { toolKey: d.context.toolKey, workerId: null }, actor);
        }
        const waiter = waiters.get(d.id);
        if (waiter) waiter(optionId);
        else resumeSeeded(d, optionId);
        return ctx.clone(findDecision(decisionId));
      },
    },

    agentSources: {
      async list(teamId) {
        await ctx.wait();
        ctx.userActor();
        return ctx.clone({ items: sources.filter((s) => s.source.workspaceId === teamId).map(withStatus) });
      },
      async create(teamId, req) {
        await ctx.wait();
        const actor = ctx.userActor();
        if (!req.name?.trim()) throw ctx.err(422, "validation_failed", "請輸入名稱", { field: "name" });
        const sourceId = newId("agentSource");
        if (req.kind === "acp") {
          if (!req.config.command?.trim()) throw ctx.err(422, "validation_failed", "請輸入指令", { field: "command" });
          const env = req.config.env ?? {};
          secrets.set(sourceId, env);
          const config = { command: req.config.command.trim(), args: req.config.args ?? [], env: Object.fromEntries(Object.keys(env).map((k) => [k, "***"])), ...(req.config.registryId ? { registryId: req.config.registryId } : {}) };
          record(tscope(teamId), "agent_source.created", { sourceId, kind: "acp", name: req.name.trim(), config }, actor);
        } else {
          record(tscope(teamId), "agent_source.created", { sourceId, kind: "ollama", name: req.name.trim(), config: { ...req.config, options: req.config.options ?? {} } }, actor);
        }
        return ctx.clone(sources.find((s) => s.source.id === sourceId)!.source);
      },
      async remove(sourceId) {
        await ctx.wait();
        const actor = ctx.userActor();
        const s = sources.find((x) => x.source.id === sourceId);
        if (!s) throw ctx.err(404, "not_found", "找不到 agent 來源");
        record(tscope(s.source.workspaceId), "agent_source.removed", { sourceId: s.source.id }, actor);
        secrets.delete(sourceId);
      },
      async check(sourceId) {
        await ctx.wait();
        ctx.userActor();
        const s = sources.find((x) => x.source.id === sourceId);
        if (!s) throw ctx.err(404, "not_found", "找不到 agent 來源");
        return ctx.clone(withStatus(s));
      },
    },

    runners: {
      async createPairingCode(teamId) {
        await ctx.wait();
        ctx.userActor();
        const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        const pick = () => alphabet[Math.floor(Math.random() * alphabet.length)];
        const code = `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`;
        const expiresAt = Date.now() + 10 * 60_000;
        pairingCodes.set(code, { teamId, expiresAt, used: false });
        // The person runs the command on their machine; the runner shows up a few seconds later.
        setTimeout(() => {
          const c = pairingCodes.get(code);
          if (!c || c.used || Date.now() > c.expiresAt) return;
          c.used = true;
          pairRunner(teamId);
        }, options.pairingDelayMs ?? 5_000);
        return { code, expiresAt: new Date(expiresAt).toISOString() };
      },
      async list(teamId) {
        await ctx.wait();
        ctx.userActor();
        return ctx.clone({ items: runners.filter((r) => r.workspaceId === teamId) });
      },
      async revoke(runnerId) {
        await ctx.wait();
        const actor = ctx.userActor();
        const r = runners.find((x) => x.id === runnerId);
        if (!r) throw ctx.err(404, "not_found", "找不到 Runner");
        if (r.status === "revoked") return ctx.clone(r);
        const scope = tscope(r.workspaceId);
        record(scope, "runner.revoked", { runnerId: r.id }, actor);
        for (const env of envs.filter((e) => e.runnerId === r.id))
          record(scope, "environment.checked", { environmentId: env.id, status: "unavailable", capabilities: env.capabilities, reason: "runner_revoked" }, system);
        return ctx.clone(runners.find((x) => x.id === runnerId)!);
      },
    },

    environments: {
      async list(teamId) {
        await ctx.wait();
        ctx.userActor();
        return ctx.clone({ items: envs.filter((e) => e.workspaceId === teamId) });
      },
      async get(environmentId) {
        await ctx.wait();
        ctx.userActor();
        const e = envs.find((x) => x.id === environmentId);
        if (!e) throw ctx.err(404, "not_found", "找不到執行環境");
        return ctx.clone(e);
      },
      async check(environmentId) {
        await ctx.wait();
        ctx.userActor();
        const e = envs.find((x) => x.id === environmentId);
        if (!e) throw ctx.err(404, "not_found", "找不到執行環境");
        const runner = runners.find((r) => r.id === e.runnerId);
        const online = runner?.status === "online";
        record(tscope(e.workspaceId), "environment.checked", { environmentId: e.id, status: online ? "available" : "unavailable", capabilities: e.capabilities, reason: online ? null : "runner_offline" }, system);
        return ctx.clone(envs.find((x) => x.id === environmentId)!);
      },
    },

    async bindWorkdir(projectId, workspace: Workdir) {
      await ctx.wait();
      const actor = ctx.userActor();
      const p = ctx.findProject(projectId);
      if (p.status === "archived") throw ctx.err(422, "project_archived", "已封存的 Project 不能修改");
      const env = envs.find((e) => e.id === workspace.environmentId);
      if (!env) throw ctx.err(404, "not_found", "找不到執行環境");
      const norm = (s: string) => s.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
      const root = norm(workspace.rootPath);
      if (!root || root.split("/").includes("..") || !env.allowedRoots.some((r) => root === norm(r) || root.startsWith(`${norm(r)}/`)))
        throw ctx.err(422, "validation_failed", `路徑不在 ${env.name} 允許的根目錄內`, { field: "rootPath", allowedRoots: env.allowedRoots });
      const ws: Workdir = { ...workspace, isolation: workspace.isolation ?? "project" };
      p.workdir = ws;
      p.updatedAt = ctx.nowIso();
      p.version = record(pscope(p.id), "project.workdir_bound", { workdir: ws }, actor).seq;
      return ctx.clone(p);
    },
  };
}
