/**
 * The one place that decides which PactClient the app uses: the real server
 * (createPactClient({ baseUrl: VITE_PACTUI_API ?? "", getToken })). Tests swap this module for a fake
 * from src/test/fake; the product build has no mock (spec/09 V-10).
 */
import { createPactClient } from "@pactui/sdk";
import type { PactClient } from "@pactui/sdk";
import { getToken } from "./session";

export const client: PactClient = createPactClient({ baseUrl: import.meta.env.VITE_PACTUI_API ?? "", getToken });
