/**
 * The one place that decides which PactClient the app uses.
 * - VITE_PACTUI_MOCK=1 (`pnpm --filter @pactui/web dev:mock`) → in-browser mock.
 * - otherwise → createPactClient({ baseUrl: VITE_PACTUI_API ?? "", getToken }).
 * Everything else imports `client` and codes against the PactClient interface only.
 */
import { createPactClient } from "@pactui/sdk";
import type { PactClient } from "@pactui/sdk";
import { createMockClient } from "./mockClient";
import { getToken } from "./session";

function readMockParams() {
  if (typeof window === "undefined") return {};
  const q = new URLSearchParams(window.location.search);
  return {
    fresh: q.has("mockFresh"),
    failLists: q.has("mockFail"),
    simulate: !q.has("mockQuiet"),
    latency: q.has("mockLatency") ? Number(q.get("mockLatency")) : undefined,
    runners: q.has("mockNoRunner") ? ("none" as const) : q.has("mockRunnerOffline") ? ("offline" as const) : undefined,
    agentSpeed: q.has("mockAgentSpeed") ? Number(q.get("mockAgentSpeed")) : undefined,
  };
}

export const usingMock: boolean = import.meta.env.VITE_PACTUI_MOCK === "1";

function create(): PactClient {
  if (usingMock) return createMockClient({ getToken, ...readMockParams() });
  return createPactClient({ baseUrl: import.meta.env.VITE_PACTUI_API ?? "", getToken });
}

export const client: PactClient = create();
