/**
 * First-party features as built-in modules (spec/09 §6.7). They are published to the org catalogue
 * by the server itself (origin "builtin"), installed into every workspace, attached to no project.
 * A new workspace's rail starts with 流程 only.
 */
import type { FieldRead, ModuleManifestInput } from "@pactui/protocol";

const author = { kind: "user" as const, name: "PactUI" };

const taskFields = ["id", "number", "title", "status", "assignee", "parentId", "labels", "rank", "blockedBy", "subtasks", "acceptanceCriteria"];
const reads = {
  tasks: { source: "task", scope: "project", fields: taskFields },
  decisions: { source: "decision", scope: "project", fields: ["id", "taskId", "runId", "kind", "question", "options", "status", "resolution", "expiresAt"] },
  runs: { source: "run", scope: "project", fields: ["id", "taskId", "workerId", "title", "status", "origin", "agentSourceId", "usage", "createdAt"] },
  core: { source: "core", scope: "workspace", fields: ["llm", "agents", "runtime", "workers", "missing"] },
  workers: { source: "worker", scope: "workspace", fields: ["id", "name", "responsibility", "isDefault", "status", "binding"] },
  dispatches: { source: "dispatch", scope: "project", fields: ["id", "workerId", "taskId", "status", "runId", "notBefore", "origin", "queuedAt", "error"] },
  projects: { source: "project", scope: "workspace", fields: ["id", "name", "goal", "status", "modules"] },
} satisfies Record<string, FieldRead>;

type UiExtra = { badge?: "none" | "count" | "dot"; mobile?: { priority: "high" | "normal" | "low" } };
const ui = (id: string, label: string, needsProject: boolean, extra: UiExtra = {}) => ({
  id: "main",
  label,
  icon: "",
  stage: { view: id },
  needsProject,
  ...extra,
});

export const SOP_TASK_STATE_SCHEMA = {
  type: "object",
  required: ["taskId", "type", "step"],
  properties: {
    taskId: { type: "string", pattern: "^tsk_" },
    type: { enum: ["A", "B", "C", "D", "E", "F", "G"] },
    step: { type: "integer", minimum: 1, maximum: 8 },
    exampleRef: { type: ["integer", "null"] },
  },
};

export const BUILTIN_MODULES: ModuleManifestInput[] = [
  {
    specVersion: 2, id: "pactui.overview", version: 1, name: "總覽", author,
    interfaces: [ui("overview", "總覽", false, { mobile: { priority: "high" } })],
    reads: [reads.projects, reads.core],
  },
  {
    specVersion: 2, id: "pactui.sop", version: 1, name: "流程", author,
    description: "依統一 SOP 推進任務：分類、逐步前進、驗收。",
    requiresCore: ["agents", "runtime"],
    interfaces: [ui("sop", "流程", true, { badge: "count", mobile: { priority: "high" } })],
    collections: [{ name: "task_state", scope: "project", contract: "sop.task_state@1", schema: SOP_TASK_STATE_SCHEMA, uniqueBy: "taskId" }],
    actions: [
      {
        name: "classify",
        description: "設定任務類型（A 至 G）；第一次分類時建立流程狀態，步驟為 1。",
        exposeTo: ["ui", "agent", "api"],
        effect: "write_internal",
        inputSchema: {
          type: "object",
          required: ["taskId", "type"],
          properties: { taskId: { type: "string" }, type: { enum: ["A", "B", "C", "D", "E", "F", "G"] }, exampleRef: { type: ["integer", "null"] } },
        },
      },
      {
        name: "advance",
        description: "前進或退回一步（只能差一步）。",
        exposeTo: ["ui", "agent", "api"],
        effect: "write_internal",
        inputSchema: {
          type: "object",
          required: ["taskId"],
          properties: { taskId: { type: "string" }, to: { type: "integer", minimum: 1, maximum: 8 }, direction: { enum: ["forward", "back"] } },
        },
      },
      {
        name: "reset",
        description: "清除任務的流程狀態。",
        exposeTo: ["ui", "api"],
        effect: "write_internal",
        inputSchema: { type: "object", required: ["taskId"], properties: { taskId: { type: "string" } } },
      },
    ],
    reads: [reads.tasks, reads.decisions, reads.core, reads.dispatches],
    capabilities: ["task:write", "action:invoke", "dispatch:create", "subscribe:project"],
  },
  {
    specVersion: 2, id: "pactui.board", version: 1, name: "看板", author,
    interfaces: [ui("board", "看板", true, { mobile: { priority: "high" } })],
    reads: [reads.tasks],
    capabilities: ["task:write", "subscribe:project"],
  },
  {
    specVersion: 2, id: "pactui.chat", version: 1, name: "對話", author,
    requiresCore: ["agents"],
    interfaces: [ui("chat", "對話", true)],
    reads: [reads.runs, reads.core],
    capabilities: ["run:control", "message:read", "message:write"],
  },
  {
    specVersion: 2, id: "pactui.runs", version: 1, name: "Run", author,
    requiresCore: ["agents", "runtime"],
    interfaces: [ui("runs", "Run", true)],
    reads: [reads.runs, reads.dispatches],
    capabilities: ["run:control", "subscribe:project"],
  },
  {
    specVersion: 2, id: "pactui.decisions", version: 1, name: "待決", author,
    interfaces: [ui("decisions", "待決", false, { badge: "count", mobile: { priority: "high" } })],
    reads: [{ ...reads.decisions, scope: "workspace" }],
    capabilities: ["decision:answer"],
  },
  {
    specVersion: 2, id: "pactui.workers", version: 1, name: "worker團隊", author,
    description: "多位 Worker 的管理畫面與指派選單（W12-A）；Worker 本身是核心能力。",
    requiresCore: ["agents", "workers"],
    interfaces: [ui("workers", "worker團隊", false)],
    reads: [reads.workers, reads.core, { ...reads.dispatches, scope: "workspace" }],
    capabilities: ["worker:manage", "dispatch:create", "dispatch:cancel"],
  },
  {
    specVersion: 2, id: "pactui.memory", version: 1, name: "記憶", author,
    interfaces: [ui("memory", "記憶", true)],
    capabilities: ["memory:read", "memory:write"],
  },
];

/** Rail of a new workspace (§6.7). */
export const DEFAULT_RAIL: { moduleId: string; interfaceId: string }[] = [{ moduleId: "pactui.sop", interfaceId: "main" }];
