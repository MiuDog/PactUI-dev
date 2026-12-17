import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { MCP_TOOLS, TaskStatus, newId, type McpToolName, type Task, type ToolEffect } from "@pactui/protocol";
import type { FastifyBaseLogger } from "fastify";
import { z } from "zod";
import { actorOf, isRunPrincipal, requireProjectFor, requireTaskFor, type Caller } from "../core/access.js";
import type { AgentServices } from "../core/agent-services.js";
import type { Services } from "../core/services.js";
import { buildCoreView, type CoreServices } from "../core/core-services.js";
import type { DispatchServices } from "../core/dispatch-services.js";
import type { ModuleServices } from "../modules/module-services.js";
import { pack, scaffold } from "@pactui/runner/module-kit";
import { AppError, notFound } from "../errors.js";

export interface McpDeps {
  services: Services;
  agents: AgentServices;
  coreServices: CoreServices;
  modules: ModuleServices;
  dispatches: DispatchServices;
  log: FastifyBaseLogger;
  version: string;
}

const ok = (data: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const fail = (message: string): CallToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

const projectIdArg = z.string().optional().describe("Project id (prj_…). Required with a personal token; run tokens are bound to their project.");

/**
 * The PactUI MCP tools of M2 (spec/04 §3.1), bound to one authenticated caller.
 * Each tool declares its effect (D-0019) in `_meta.effect` and the readOnlyHint annotation.
 * Write tools go through the services, so their events carry the caller's actor
 * (kind agent + runId for run tokens, F-21 AC-3).
 */
export async function buildMcpServer(caller: Caller, deps: McpDeps): Promise<McpServer> {
  const server = new McpServer({ name: "pactui", version: deps.version }, { capabilities: { logging: {}, tools: { listChanged: true } } });
  const store = deps.services.core.storage.projections;
  const runId = isRunPrincipal(caller) ? caller.runId : null;

  const projectFor = (projectId: string | undefined): string => {
    if (isRunPrincipal(caller)) {
      if (projectId && projectId !== caller.projectId) throw notFound("project");
      return caller.projectId;
    }
    if (!projectId) throw new AppError("invalid_request", "projectId is required with a personal token");
    return projectId;
  };

  const tool = <S extends z.ZodRawShape>(
    name: McpToolName | string,
    description: string,
    shape: S,
    handler: (args: z.infer<z.ZodObject<S>>) => Promise<unknown>,
    effectOverride?: ToolEffect,
  ) => {
    const effect = effectOverride ?? (MCP_TOOLS[name as McpToolName].effect as ToolEffect);
    server.registerTool(
      name,
      {
        description,
        inputSchema: shape,
        annotations: { readOnlyHint: effect === "read", openWorldHint: effect === "external" },
        _meta: { effect },
      },
      (async (args: z.infer<z.ZodObject<S>>) => {
        try {
          const result = await handler(args);
          if (effect === "read") deps.log.info({ tool: name, runId, actor: actorOf(caller) }, "mcp read tool");
          return ok(result);
        } catch (err) {
          if (err instanceof AppError) return fail(`${err.code}: ${err.message}`);
          if (err instanceof z.ZodError) return fail(`invalid_request: ${err.issues.map((i) => i.message).join("; ")}`);
          deps.log.error({ err, tool: name }, "mcp tool failed");
          return fail("internal: tool failed");
        }
      }) as never,
    );
  };

  tool("pactui_get_context", "Project goal, the current task (with acceptance criteria) and the run. Call this at the start of a session.", { projectId: projectIdArg, taskId: z.string().optional() }, async (a) => {
    const projectId = projectFor(a.projectId);
    const { project } = await requireProjectFor(store, caller, projectId, "read");
    const run = runId ? await store.getRun(runId) : null;
    const taskId = a.taskId ?? run?.taskId ?? null;
    let task: Task | null = null;
    if (taskId) task = (await requireTaskFor(store, caller, taskId, "read")).task;
    const workspace = (await store.getWorkspace(project.workspaceId))!;
    const worker = run?.workerId ? await store.getWorker(run.workerId) : null;
    return {
      workspace: { id: workspace.id, name: workspace.name },
      core: await buildCoreView(store, deps.agents, workspace.id),
      project: { id: project.id, name: project.name, goal: project.goal, status: project.status, workdir: project.workdir },
      modules: project.modules,
      workdir: project.workdir,
      task,
      run: run ? { id: run.id, title: run.title, origin: run.origin, harness: run.harness } : null,
      worker: worker ? { id: worker.id, name: worker.name, isDefault: worker.isDefault } : null,
      responsibility: worker?.responsibility || null,
      memories: [],
    };
  });

  tool(
    "pactui_list_tasks",
    "List tasks of the project.",
    {
      projectId: projectIdArg,
      status: z.array(TaskStatus).optional(),
      assignee: z.string().optional().describe('assignee id, or "none"'),
      limit: z.number().int().min(1).max(200).optional(),
    },
    async (a) => {
      const projectId = projectFor(a.projectId);
      await requireProjectFor(store, caller, projectId, "read");
      const page = await store.listTasks(projectId, { status: a.status, assignee: a.assignee }, { limit: a.limit ?? 50 });
      return page.items;
    },
  );

  tool("pactui_get_task", "Get one task with its acceptance criteria.", { taskId: z.string() }, async (a) => {
    return (await requireTaskFor(store, caller, a.taskId, "read")).task;
  });

  tool(
    "pactui_create_task",
    "Create a task (e.g. a subtask when breaking work down).",
    {
      projectId: projectIdArg,
      title: z.string().min(1).max(200),
      description: z.string().optional(),
      parentId: z.string().optional(),
      acceptanceCriteria: z.array(z.string().min(1)).optional(),
    },
    async (a) => {
      const projectId = projectFor(a.projectId);
      return deps.services.createTask(caller, projectId, {
        title: a.title,
        description: a.description ?? "",
        parentId: (a.parentId ?? null) as never,
        acceptanceCriteria: (a.acceptanceCriteria ?? []).map((text) => ({ text })),
      });
    },
  );

  tool(
    "pactui_update_task",
    "Update a task: change its status (same transition rules as the API: todo→in_progress→in_review→done), add a note, or mark an acceptance criterion met.",
    {
      taskId: z.string(),
      status: TaskStatus.optional(),
      note: z.string().optional(),
      criterionMet: z.string().optional().describe("acceptance criterion id, e.g. ac1"),
      blockedBy: z
        .array(z.object({ kind: z.enum(["task", "decision"]), id: z.string() }))
        .optional()
        .describe("replace what the task waits on; a blocked task resumes when all are resolved"),
    },
    async (a) => {
      const { task } = await requireTaskFor(store, caller, a.taskId, "write_task");
      if (a.criterionMet) {
        if (!task.acceptanceCriteria.some((c) => c.id === a.criterionMet)) throw new AppError("validation_failed", `unknown criterion ${a.criterionMet}`);
        await deps.services.core.execute(actorOf(caller), (ctx) =>
          ctx.emit({ kind: "project", id: task.projectId }, "task.criterion_met", { taskId: task.id, criterionId: a.criterionMet! }, { correlationId: task.id }),
        );
      }
      if (a.blockedBy) await deps.services.updateTask(caller, task.id, { blockedBy: a.blockedBy });
      if (a.status && a.status !== task.status) {
        await deps.services.transitionTask(caller, task.id, { to: a.status, ...(a.note ? { reason: a.note } : {}) });
      }
      if (a.note) await postMessage(caller, deps, task.projectId, { kind: "task", id: task.id }, a.note, runId);
      return (await store.getTask(task.id))!;
    },
  );

  tool(
    "pactui_request_decision",
    "Ask a human to decide (non-blocking). Returns {decisionId}; poll with pactui_get_decision.",
    {
      projectId: projectIdArg,
      question: z.string().min(1),
      kind: z.enum(["choice", "approval", "input"]),
      options: z.array(z.object({ id: z.string().optional(), label: z.string(), description: z.string().optional() })).optional(),
      taskId: z.string().optional(),
      timeoutSeconds: z.number().int().positive().optional().describe("expire the decision after this many seconds (default: never)"),
    },
    async (a) => {
      const projectId = projectFor(a.projectId);
      const d = await deps.agents.requestDecision(caller, projectId, {
        question: a.question,
        kind: a.kind,
        ...(a.options ? { options: a.options } : {}),
        ...(a.taskId ? { taskId: a.taskId } : {}),
        ...(a.timeoutSeconds ? { timeoutSeconds: a.timeoutSeconds } : {}),
      });
      return { decisionId: d.id };
    },
  );

  tool("pactui_get_decision", "Get a decision and its resolution.", { decisionId: z.string() }, async (a) => deps.agents.getDecision(caller, a.decisionId));

  tool(
    "pactui_post_message",
    "Post a message in the project or a task discussion.",
    {
      projectId: projectIdArg,
      channel: z.object({ kind: z.enum(["project", "task"]), id: z.string() }).optional(),
      content: z.string().min(1),
    },
    async (a) => {
      const projectId = projectFor(a.projectId);
      let channel = a.channel;
      if (!channel) {
        const run = runId ? await store.getRun(runId) : null;
        channel = run?.taskId ? { kind: "task", id: run.taskId } : { kind: "project", id: projectId };
      }
      return postMessage(caller, deps, projectId, channel, a.content, runId);
    },
  );

  /* ----- workers, dispatches, records (spec/09 §8.5) ----- */

  const workspaceOfProject = async (projectId: string) => {
    const { project } = await requireProjectFor(store, caller, projectId, "read");
    return project.workspaceId;
  };

  tool("pactui_list_workers", "List the workspace's workers (the core executors) with their status and queue length.", { projectId: projectIdArg }, async (a) => {
    const projectId = projectFor(a.projectId);
    const workspaceId = await workspaceOfProject(projectId);
    const workers = await store.listWorkers(workspaceId, { projectId });
    return Promise.all(
      workers
        .filter((w) => w.status !== "retired")
        .map(async (w) => ({ id: w.id, name: w.name, responsibility: w.responsibility, isDefault: w.isDefault, status: w.status, queued: (await store.listQueue(w.id)).length })),
    );
  });

  tool(
    "pactui_dispatch",
    "Hand work to a worker: it joins that worker's queue (the default executor when workerId is omitted) and starts as a new run when its turn comes.",
    {
      projectId: projectIdArg,
      prompt: z.string().min(1),
      workerId: z.string().optional(),
      taskId: z.string().optional(),
      notBefore: z.string().optional().describe("ISO 8601 UTC; do not start before this time"),
    },
    async (a) => {
      const projectId = projectFor(a.projectId);
      const workspaceId = await workspaceOfProject(projectId);
      return deps.dispatches.createDispatch(caller, workspaceId, {
        projectId: projectId as never,
        input: [{ type: "text", text: a.prompt }],
        ...(a.workerId ? { workerId: a.workerId as never } : {}),
        ...(a.taskId ? { taskId: a.taskId as never } : {}),
        ...(a.notBefore ? { notBefore: a.notBefore } : {}),
      });
    },
  );

  tool("pactui_get_dispatch", "Get a dispatch: status, queue position and its run.", { dispatchId: z.string() }, async (a) => deps.dispatches.getDispatch(caller, a.dispatchId));

  tool(
    "pactui_list_records",
    "List records of a module collection in this project (the module must be attached).",
    { projectId: projectIdArg, collectionId: z.string().describe("<moduleId>:<name>, e.g. pactui.sop:task_state"), sinceSeq: z.number().int().optional() },
    async (a) => {
      const projectId = projectFor(a.projectId);
      const moduleId = a.collectionId.split(":")[0]!;
      const att = await store.getAttachment(projectId, moduleId);
      if (att?.status !== "attached") throw new AppError("module_not_attached", "the module is not attached to this project");
      return (await deps.modules.records(caller, a.collectionId, { scopeId: projectId, sinceSeq: a.sinceSeq }, { limit: 200 })).items;
    },
  );

  /* ----- module development (spec/09 §6.3, D-0025 §2) ----- */

  const filesArg = z.record(z.string(), z.string()).describe('package files by path; must include "pactui.module.json"');

  tool("pactui_module_scaffold", "Skeleton files of a new module (manifest with one collection and one action).", { id: z.string(), name: z.string() }, async (a) => {
    const author = { kind: "agent" as const, name: actorOf(caller).id, ...(runId ? { runId: runId as never } : {}) };
    return { files: scaffold(a.id, a.name, author) };
  });

  tool("pactui_module_check", "Validate a module: manifest schema, declared reads (sensitive fields are refused), unique names.", { files: filesArg }, async (a) => {
    const r = pack(a.files);
    return { ok: r.issues.length === 0 && !!r.manifest, issues: r.issues, capabilities: r.manifest?.capabilities ?? [], reads: r.manifest?.reads ?? [] };
  });

  tool("pactui_module_pack", "Check and pack a module into <id>-<version>.zip; returns the SHA-256 and the package as base64.", { files: filesArg }, async (a) => {
    const r = pack(a.files);
    if (!r.bytes) return { ok: false, issues: r.issues };
    return { ok: true, filename: r.filename, sha256: r.sha256, size: r.size, packageBase64: r.bytes.toString("base64") };
  });

  tool(
    "pactui_module_publish",
    "Publish a packed module to the org catalogue. Opens an approval decision; the module is listed only after a person approves.",
    { projectId: projectIdArg, packageBase64: z.string().min(1) },
    async (a) => deps.modules.requestAgentPublish(caller, projectFor(a.projectId), Buffer.from(a.packageBase64, "base64")),
  );

  /* ----- actions of attached modules (spec/09 §6.6): `<moduleId>.<action>` ----- */

  const toolProject = isRunPrincipal(caller) ? caller.projectId : null;
  if (toolProject) {
    for (const { actionId, action } of await deps.modules.agentActions(toolProject)) {
      server.registerTool(
        actionId,
        {
          description: action.description ?? actionId,
          inputSchema: shapeOf(action.inputSchema),
          annotations: { readOnlyHint: action.effect === "read", openWorldHint: action.effect === "external" },
          _meta: { effect: action.effect === "write_internal" ? "write" : action.effect, inputSchema: action.inputSchema },
        },
        (async (args: Record<string, unknown>) => {
          try {
            return ok(await deps.modules.invoke(caller, actionId, { kind: "project", id: toolProject }, args, "agent"));
          } catch (err) {
            if (err instanceof AppError) return fail(`${err.code}: ${err.message}`);
            deps.log.error({ err, tool: actionId }, "mcp module action failed");
            return fail("internal: tool failed");
          }
        }) as never,
      );
    }
  }

  /* ----- resources (spec/04 §3.2) ----- */

  server.registerResource(
    "project-goal",
    new ResourceTemplate("pactui://project/{projectId}/goal", { list: undefined }),
    { description: "Project goal (Markdown)", mimeType: "text/markdown" },
    async (uri, vars) => {
      const { project } = await requireProjectFor(store, caller, String(vars.projectId), "read");
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: project.goal }] };
    },
  );
  server.registerResource(
    "task",
    new ResourceTemplate("pactui://task/{taskId}", { list: undefined }),
    { description: "One task (JSON)", mimeType: "application/json" },
    async (uri, vars) => {
      const { task } = await requireTaskFor(store, caller, String(vars.taskId), "read");
      return { contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(task, null, 2) }] };
    },
  );

  return server;
}

/** Top-level properties of a JSON schema as a zod raw shape (values are validated by the action itself). */
function shapeOf(schema: Record<string, unknown>): z.ZodRawShape {
  const props = (schema.properties as Record<string, { description?: string }> | undefined) ?? {};
  const required = new Set((schema.required as string[] | undefined) ?? []);
  const shape: Record<string, z.ZodType> = {};
  for (const [k, v] of Object.entries(props)) {
    const base = z.any().describe(v.description ?? JSON.stringify(v));
    shape[k] = required.has(k) ? base : base.optional();
  }
  return shape;
}

async function postMessage(
  caller: Caller,
  deps: McpDeps,
  projectId: string,
  channel: { kind: "project" | "task"; id: string },
  text: string,
  runId: string | null,
) {
  const store = deps.services.core.storage.projections;
  const { project } = await requireProjectFor(store, caller, projectId, "write_task");
  if (project.status === "archived") throw new AppError("project_archived", "project is archived");
  if (channel.kind === "task") {
    const t = await store.getTask(channel.id);
    if (!t || t.projectId !== project.id) throw notFound("task");
  } else if (channel.id !== project.id) {
    throw notFound("project");
  }
  const messageId = newId("message");
  await deps.services.core.execute(actorOf(caller), (ctx) =>
    ctx.emit({ kind: "project", id: project.id }, "message.posted", {
      messageId,
      runId: runId as never,
      sessionId: null,
      channel,
      role: isRunPrincipal(caller) ? "agent" : "user",
      kind: "message",
      content: [{ type: "text", text }],
    }),
  );
  return { id: messageId, channel, content: [{ type: "text", text }] };
}
