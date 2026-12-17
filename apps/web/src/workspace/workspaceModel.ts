/**
 * Prototype of the 「工作空間」 scope (docs/sop/03-workspace-structure.md). Everything here is demo data
 * kept in the browser: the server still knows only Team → Project. One workspace is bound to the
 * signed-in team's server data; the others are independent local environments.
 */

export type LlmProvider = "none" | "anthropic" | "openai" | "ollama" | "custom";
export type AgentSource = "claude-agent" | "codex-cli" | "ollama-local" | "mock-agent";
export type Runtime = "none" | "local" | "remote-runner";

/** Core capabilities live in the workspace's settings; every work interface may read them. */
export interface CoreCapabilities {
  llm: {
    provider: LlmProvider;
    model: string;
    baseUrl: string;
    /** Name of the secret (e.g. an environment variable on the runner). The key itself is never kept in the browser. */
    keyRef: string;
  };
  agents: AgentSource[];
  runtime: Runtime;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  /** true: this workspace shows the signed-in team's projects, tasks, runs and decisions from the server. */
  boundToServer: boolean;
  /** Work interfaces on the rail, in rail order (builtin contribution ids). */
  interfaces: string[];
  core: CoreCapabilities;
  /** Demo SOP tasks this workspace starts with (ids from features/sop/sopModel.ts). */
  sopTaskIds: string[];
}

export interface WorkspaceState {
  currentId: string;
  workspaces: Workspace[];
}

export const LLM_PROVIDERS: LlmProvider[] = ["none", "anthropic", "openai", "ollama", "custom"];
export const AGENT_SOURCES: AgentSource[] = ["claude-agent", "codex-cli", "ollama-local", "mock-agent"];
export const RUNTIMES: Runtime[] = ["none", "local", "remote-runner"];

export const EMPTY_CORE: CoreCapabilities = {
  llm: { provider: "none", model: "", baseUrl: "", keyRef: "" },
  agents: [],
  runtime: "none",
};

/** Ids of interfaces that read the server (Team → Project data); usable only in the bound workspace. */
export const SERVER_INTERFACES = new Set(["pactui.overview", "pactui.board", "pactui.runs", "pactui.decisions"]);

export function seedWorkspaces(): WorkspaceState {
  return {
    currentId: "ws-dev",
    workspaces: [
      {
        id: "ws-dev",
        name: "個人開發",
        description: "自己的專案；接到伺服器上目前團隊的專案、任務、Run 與待決。",
        boundToServer: true,
        interfaces: ["pactui.overview", "pactui.sop", "pactui.board", "pactui.chat", "pactui.runs", "pactui.decisions", "pactui.workers", "pactui.memory"],
        core: {
          llm: { provider: "anthropic", model: "demo-large", baseUrl: "", keyRef: "ANTHROPIC_API_KEY" },
          agents: ["claude-agent", "codex-cli"],
          runtime: "local",
        },
        sopTaskIds: ["t1", "t2", "t3"],
      },
      {
        id: "ws-client",
        name: "接案：社區志工系統",
        description: "替客戶界定範圍與報價；只用本機示範資料。",
        boundToServer: false,
        interfaces: ["pactui.sop", "pactui.chat"],
        core: {
          llm: { provider: "openai", model: "demo-fast", baseUrl: "", keyRef: "CLIENT_OPENAI_KEY" },
          agents: ["codex-cli"],
          runtime: "remote-runner",
        },
        sopTaskIds: ["t4"],
      },
      {
        id: "ws-ops",
        name: "例行營運",
        description: "每週信件分診與摘要；模型跑在本機。",
        boundToServer: false,
        interfaces: ["pactui.sop", "pactui.memory"],
        core: {
          llm: { provider: "ollama", model: "llama3.1:8b", baseUrl: "http://localhost:11434", keyRef: "" },
          agents: ["ollama-local"],
          runtime: "local",
        },
        sopTaskIds: ["t5"],
      },
    ],
  };
}

export function current(state: WorkspaceState): Workspace {
  return state.workspaces.find((w) => w.id === state.currentId) ?? state.workspaces[0]!;
}

function patch(state: WorkspaceState, id: string, fn: (w: Workspace) => Workspace): WorkspaceState {
  return { ...state, workspaces: state.workspaces.map((w) => (w.id === id ? fn(w) : w)) };
}

export function switchTo(state: WorkspaceState, id: string): WorkspaceState {
  return state.workspaces.some((w) => w.id === id) ? { ...state, currentId: id } : state;
}

/** A new workspace starts empty: only the SOP interface, no core capabilities, no server data. */
export function createWorkspace(state: WorkspaceState, name: string, id = `ws-${Date.now().toString(36)}`): WorkspaceState {
  const ws: Workspace = { id, name: name.trim(), description: "", boundToServer: false, interfaces: ["pactui.sop"], core: structuredClone(EMPTY_CORE), sopTaskIds: [] };
  return { currentId: id, workspaces: [...state.workspaces, ws] };
}

/** Server-backed interfaces can only be added to the bound workspace. */
export function canAdd(ws: Workspace, interfaceId: string): boolean {
  return ws.boundToServer || !SERVER_INTERFACES.has(interfaceId);
}

export function addInterface(state: WorkspaceState, wsId: string, interfaceId: string): WorkspaceState {
  return patch(state, wsId, (w) => (w.interfaces.includes(interfaceId) || !canAdd(w, interfaceId) ? w : { ...w, interfaces: [...w.interfaces, interfaceId] }));
}

export function removeInterface(state: WorkspaceState, wsId: string, interfaceId: string): WorkspaceState {
  return patch(state, wsId, (w) => ({ ...w, interfaces: w.interfaces.filter((i) => i !== interfaceId) }));
}

export function moveInterface(state: WorkspaceState, wsId: string, interfaceId: string, delta: -1 | 1): WorkspaceState {
  return patch(state, wsId, (w) => {
    const i = w.interfaces.indexOf(interfaceId);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= w.interfaces.length) return w;
    const next = [...w.interfaces];
    [next[i], next[j]] = [next[j]!, next[i]!];
    return { ...w, interfaces: next };
  });
}

export function updateCore(state: WorkspaceState, wsId: string, core: CoreCapabilities): WorkspaceState {
  return patch(state, wsId, (w) => ({ ...w, core }));
}

export function isValidState(x: unknown): x is WorkspaceState {
  if (!x || typeof x !== "object") return false;
  const s = x as WorkspaceState;
  return typeof s.currentId === "string" && Array.isArray(s.workspaces) && s.workspaces.length > 0 && s.workspaces.every((w) => typeof w.id === "string" && Array.isArray(w.interfaces) && !!w.core?.llm);
}
