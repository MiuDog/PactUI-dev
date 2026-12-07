/**
 * The one place that decides which PactClient the app uses.
 * - VITE_PACTUI_MOCK=1, or @pactui/sdk without createPactClient yet → in-browser mock.
 * - otherwise → createPactClient({ baseUrl: VITE_PACTUI_API ?? "", getToken }).
 * Everything else imports `client` and codes against the PactClient interface only.
 */
import * as sdk from "@pactui/sdk";
import type { PactClient, PactClientOptions } from "@pactui/sdk";
import { createMockClient } from "./mockClient";
import { getToken } from "./session";

type Factory = (opts: PactClientOptions) => PactClient;

function readMockParams() {
  if (typeof window === "undefined") return {};
  const q = new URLSearchParams(window.location.search);
  return {
    fresh: q.has("mockFresh"),
    failLists: q.has("mockFail"),
    simulate: !q.has("mockQuiet"),
    latency: q.has("mockLatency") ? Number(q.get("mockLatency")) : undefined,
  };
}

// Looked up at runtime so the bundler doesn't flag the export as missing while the SDK has no factory yet.
const factory = Reflect.get(sdk, "createPactClient") as Factory | undefined;

export const usingMock: boolean = import.meta.env.VITE_PACTUI_MOCK === "1" || typeof factory !== "function";

function create(): PactClient {
  if (usingMock) return createMockClient({ getToken, ...readMockParams() });
  return factory!({ baseUrl: import.meta.env.VITE_PACTUI_API ?? "", getToken });
}

export const client: PactClient = create();
