import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import "../i18n";
import { Providers } from "../app/Providers";
import { buildRoutes } from "../app/routes";
import { client } from "../data/client";
import { makeQueryClient } from "../data/queries";
import { SEED_USERS } from "../data/seed";
import { setToken } from "../data/session";
import { resetWorkspaces } from "./workspaceStore";

// The whole app on the in-browser mock server, without simulated activity.
vi.mock("../data/client", async () => {
  const { createMockClient } = await import("../data/mockClient");
  const { getToken } = await import("../data/session");
  return { usingMock: true, client: createMockClient({ latency: 0, simulate: false, getToken }) };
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

describe("workspace as the top-level scope", () => {
  beforeAll(async () => {
    const res = await client.login({ email: SEED_USERS[0]!.email, password: SEED_USERS[0]!.password });
    setToken(res.token);
  });
  beforeEach(() => resetWorkspaces());

  it("switches workspace from the top-left and shows only that workspace's rail and data", async () => {
    const user = userEvent.setup();
    const router = renderApp("/sop");
    expect(await screen.findByRole("heading", { name: "讀書時段統計頁" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "看板" }).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /目前的工作空間：個人開發/ }));
    await user.click(await screen.findByRole("menuitem", { name: "例行營運" }));

    expect(await screen.findByRole("heading", { name: "每週信件分診與摘要" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sop");
    await waitFor(() => expect(screen.getByRole("button", { name: /目前的工作空間：例行營運/ })).toBeInTheDocument());
    expect(screen.queryAllByRole("link", { name: "看板" })).toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "記憶" }).length).toBeGreaterThan(0);
  });

  it("asks to add an interface the workspace doesn't have, and adds it", async () => {
    const user = userEvent.setup();
    resetWorkspaces({ ...(await import("./workspaceModel")).seedWorkspaces(), currentId: "ws-ops" });
    renderApp("/chat");
    expect(await screen.findByText("「例行營運」沒有加入「對話」")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "加入「對話」" }));
    await waitFor(() => expect(screen.queryByText("「例行營運」沒有加入「對話」")).not.toBeInTheDocument());
  });

  it("sends home to the first interface when the workspace has no overview", async () => {
    resetWorkspaces({ ...(await import("./workspaceModel")).seedWorkspaces(), currentId: "ws-client" });
    const router = renderApp("/");
    await waitFor(() => expect(router.state.location.pathname).toBe("/sop"));
  });
});
