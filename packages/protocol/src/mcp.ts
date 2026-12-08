/** PactUI MCP server (spec/04 §3): Streamable HTTP at /mcp. */
export const MCP_PATH = "/mcp";

/** Tool effect (D-0019): `external` calls are held for a human decision before running. */
export type ToolEffect = "read" | "write" | "external";

/** Tools implemented in M2. Memory, artifacts, records, leases and handoff arrive with M4. */
export const MCP_TOOLS = {
  pactui_get_context: { effect: "read" },
  pactui_list_tasks: { effect: "read" },
  pactui_get_task: { effect: "read" },
  pactui_create_task: { effect: "write" },
  pactui_update_task: { effect: "write" },
  pactui_request_decision: { effect: "write" },
  pactui_get_decision: { effect: "read" },
  pactui_post_message: { effect: "write" },
} as const satisfies Record<string, { effect: ToolEffect }>;
export type McpToolName = keyof typeof MCP_TOOLS;
