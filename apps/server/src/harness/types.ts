import type { SessionUpdate, ToolCallUpdate as AcpToolCallUpdate, PermissionOption as AcpPermissionOption } from "@agentclientprotocol/sdk";
import type { ContentBlock, Decision, Project, Run, Task, Usage } from "@pactui/protocol";

/**
 * Harness hook interface (spec/05 §3). Built-in harnesses implement it in-process; uploadable
 * harness packages (F-14 upload + worker_threads sandbox) will be adapted to the same interface.
 * Every hook is optional; the engine applies the spec defaults when a hook is missing.
 */
export interface Harness {
  /** null = passthrough (no loop-layer module installed, D-0015). */
  readonly ref: { id: string; version: number } | null;
  onRunStart?(ctx: HarnessContext): Promise<void> | void;
  /** Assemble the prompt for a turn. `first` is true for the session's first prompt. */
  buildPrompt?(role: string | null, input: ContentBlock[], ctx: HarnessContext, turn: { first: boolean }): Promise<ContentBlock[]> | ContentBlock[];
  /** Modify or drop (null) an ACP session/update before it becomes events. */
  onAgentUpdate?(sessionId: string, update: SessionUpdate, ctx: HarnessContext): SessionUpdate | null;
  onPermissionRequest?(sessionId: string, req: PermissionRequest, ctx: HarnessContext): Promise<PermissionVerdict> | PermissionVerdict;
  onTurnEnd?(sessionId: string, result: TurnResult, ctx: HarnessContext): Promise<TurnEndAction> | TurnEndAction;
  onDecisionResolved?(decision: Decision, ctx: HarnessContext): Promise<TurnEndAction | void> | TurnEndAction | void;
  /** Spec default writes a summary memory; memory arrives with M4, so M2 harnesses do nothing here. */
  onRunEnd?(summary: { status: Run["status"]; stopReason: string | null; usage: Usage }, ctx: HarnessContext): Promise<void> | void;
}

export interface PermissionRequest {
  /** Key used by the project tool allow-list (F-09 AC-4). */
  toolKey: string;
  toolCall: AcpToolCallUpdate;
  options: AcpPermissionOption[];
}

/** `ask_human` creates a Decision. `effect: external` requests are always asked (D-0019). */
export type PermissionVerdict = "allow_once" | "allow_always" | "reject" | "ask_human";

export interface TurnResult {
  stopReason: string;
  /** Text of the agent's last message in this turn. */
  lastMessage: string;
}

export type TurnEndAction =
  | { action: "prompt"; content: ContentBlock[] }
  | { action: "complete"; summary?: string }
  /** PactUI extension for interactive use (F-15 AC-2): keep the run open for the next user message. */
  | { action: "wait_input" }
  | { action: "wait_decision"; decisionId: string };

/** What a harness can read and do (subset of the Harness API, spec/05 §4, available in M2). */
export interface HarnessContext {
  readonly run: Run;
  readonly project: Project;
  /** Fresh read of the run's task (null when the run has none). */
  task(): Promise<Task | null>;
  readonly tasks: {
    get(taskId: string): Promise<Task | null>;
    /** State-machine transition as the harness actor; invalid transitions throw. */
    transition(taskId: string, to: Task["status"], reason?: string): Promise<Task>;
  };
  log(level: "debug" | "info" | "warn" | "error", msg: string): void;
}
