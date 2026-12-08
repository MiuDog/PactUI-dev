/** Strings the engine puts into prompts and transcripts (Traditional Chinese by default, AGENTS.md). */
export const STRINGS = {
  focusIntro: (project: string) => `你正在 PactUI 專案「${project}」中工作。`,
  goalHeading: "專案目標：",
  taskHeading: (n: number, title: string) => `目前任務 #${n}：${title}`,
  criteriaHeading: "驗收條件：",
  focusMcpHint:
    "可使用 MCP server「pactui」的工具讀取上下文與更新任務；完成後以 pactui_update_task 將任務標記為 done（或 in_review 待審）。",
  passthroughPreamble: (project: string, goal: string) => {
    const g = goal.trim().replace(/\s+/g, " ");
    const short = g.length > 200 ? `${g.slice(0, 200)}…` : g;
    return `[PactUI] 專案「${project}」${short ? `，目標：${short}` : ""}。可用 MCP server「pactui」（pactui_get_context 等工具）。\n---`;
  },
  autoReviewReason: "agent 回合結束，未標記完成",
  pathRefused: (path: string, op: string) => `已拒絕 agent ${op} workspace 以外的路徑：${path}`,
  writeTitle: (path: string) => `寫入 ${path}`,
  approve: "核准",
  sendBack: "退回",
  agentExited: (code: number | null, tail: string) => `agent 程序已結束（exit ${code ?? "?"}）${tail ? `：${tail}` : ""}`,
} as const;
