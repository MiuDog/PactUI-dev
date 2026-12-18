import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import { Providers } from "../app/Providers";
import { buildRoutes } from "../app/routes";
import { client } from "../data/client";
import { makeQueryClient } from "../data/queries";
import { SEED_USERS, TEAM_ID } from "../test/fake/seed";
import { setToken } from "../data/session";
import { setCurrentWorkspaceId } from "./workspaceStore";

// The whole app on the test fake (src/test/fake), without simulated activity.
vi.mock("../data/client", async () => {
  const { createMockClient } = await import("../test/fake/mockClient");
  const { getToken } = await import("../data/session");
  return { client: createMockClient({ latency: 0, simulate: false, getToken }) };
});

function renderApp(path: string) {
  const router = createMemoryRouter(buildRoutes(), { initialEntries: [path] });
  render(
    <Providers queryClient={makeQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}

describe("workspace as the top-level scope (server-backed)", () => {
  let opsId = "";
  beforeAll(async () => {
    const res = await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password });
    setToken(res.token);
    opsId = (await client.workspaces.create({ name: "例行營運" })).id;
  });
  beforeEach(() => setCurrentWorkspaceId(TEAM_ID));

  it("switches workspace from the top-left and shows only that workspace's rail", async () => {
    const user = userEvent.setup();
    const router = renderApp("/sop");
    await waitFor(() => expect(screen.getAllByRole("link", { name: "看板" }).length).toBeGreaterThan(0));

    await user.click(screen.getByRole("button", { name: /目前的工作空間：Acme 產品組/ }));
    await user.click(await screen.findByRole("menuitem", { name: "例行營運" }));

    await waitFor(() => expect(screen.getByRole("button", { name: /目前的工作空間：例行營運/ })).toBeInTheDocument());
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    await waitFor(() => expect(screen.queryAllByRole("link", { name: "看板" })).toHaveLength(0));
    expect(localStorage.getItem("pactui.workspace.current")).toBe(opsId);
  });

  it("asks to add an interface the workspace doesn't have, and adds it on the server", async () => {
    const user = userEvent.setup();
    setCurrentWorkspaceId(opsId);
    renderApp("/chat");
    expect(await screen.findByText("「例行營運」沒有加入「對話」")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "加入「對話」" }));
    await waitFor(() => expect(screen.queryByText("「例行營運」沒有加入「對話」")).not.toBeInTheDocument());
    expect((await client.interfaces.list(opsId)).items.map((i) => i.moduleId)).toContain("pactui.chat");
  });

  it("opens home on the agent conversation in a workspace with nothing in it", async () => {
    setCurrentWorkspaceId(opsId);
    const router = renderApp("/");
    expect(await screen.findByText("「例行營運」準備好了")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/");
    expect(screen.getByRole("button", { name: /找一個模組來用/ })).toBeInTheDocument();
  });
});
